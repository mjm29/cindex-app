import { NextResponse } from "next/server";
import { TMDB_GENRE_NAMES } from "@/lib/interest-tracker";
import { getLocalTestUser } from "@/lib/local-test-auth";
import { readLocalWatchlist } from "@/lib/local-watchlist-store";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { TmdbMovie } from "@/lib/tmdb";

const TMDB_BASE_URL = "https://api.themoviedb.org/3";

export interface RecommendedMovie extends TmdbMovie {
  reason: string;
  matchScore: number;
}

interface RequestSeedMovie {
  id: number;
  title: string;
  score: number;
}

interface RequestGenreScore {
  id: number;
  name?: string;
  score: number;
}

async function tmdbGet<T>(
  path: string,
  params: Record<string, string | number | boolean> = {},
): Promise<T | null> {
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  const apiKey = process.env.TMDB_API_KEY;
  if (!token && !apiKey) return null;

  const url = new URL(`${TMDB_BASE_URL}${path}`);
  url.searchParams.set("language", "en-US");
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, String(v));
  }
  if (!token && apiKey) {
    url.searchParams.set("api_key", apiKey);
  }

  const headers: HeadersInit = token
    ? { Authorization: `Bearer ${token}`, Accept: "application/json" }
    : { Accept: "application/json" };

  try {
    const res = await fetch(url.toString(), {
      headers,
      next: { revalidate: 1800 },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const localUser = user ? null : await getLocalTestUser();
  if (!user && !localUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const clientGenreScores: RequestGenreScore[] = Array.isArray(body?.genreScores)
    ? body.genreScores
    : [];
  const clientSeedMovies: RequestSeedMovie[] = Array.isArray(body?.seedMovies)
    ? body.seedMovies
    : [];

  // Fetch user's current watchlist & profile favorite_genres
  const watchlistIds = new Set<number>();
  const seedMap = new Map<
    number,
    { id: number; title: string; score: number; fromWatchlist: boolean }
  >();

  if (user) {
    const [{ data: watchlistRows }, { data: profile }] = await Promise.all([
      supabase
        .from("watchlists")
        .select("movie_id, movie_title")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("profiles")
        .select("favorite_genres")
        .eq("id", user.id)
        .maybeSingle(),
    ]);

    for (const row of watchlistRows ?? []) {
      if (typeof row.movie_id === "number" && row.movie_id > 0) {
        watchlistIds.add(row.movie_id);
        if (row.movie_id < 900000000) {
          seedMap.set(row.movie_id, {
            id: row.movie_id,
            title: row.movie_title,
            score: 8,
            fromWatchlist: true,
          });
        }
      }
    }

    const favGenres: number[] = Array.isArray(profile?.favorite_genres)
      ? profile.favorite_genres
      : [];
    for (const gid of favGenres) {
      if (Number.isInteger(gid)) {
        clientGenreScores.push({
          id: gid,
          name: TMDB_GENRE_NAMES[gid],
          score: 3,
        });
      }
    }
  } else {
    const localRows = await readLocalWatchlist();
    for (const row of localRows) {
      watchlistIds.add(row.movie_id);
      if (row.movie_id < 900000000) {
        seedMap.set(row.movie_id, {
          id: row.movie_id,
          title: row.movie_title,
          score: 8,
          fromWatchlist: true,
        });
      }
    }
  }

  // Merge client-tracked seed movies
  for (const seed of clientSeedMovies) {
    if (
      typeof seed?.id === "number" &&
      seed.id > 0 &&
      seed.id < 900000000
    ) {
      const prev = seedMap.get(seed.id);
      seedMap.set(seed.id, {
        id: seed.id,
        title: seed.title || prev?.title || "a movie you explored",
        score: (prev?.score ?? 0) + (Number(seed.score) || 1),
        fromWatchlist: prev?.fromWatchlist ?? false,
      });
    }
  }

  // Merge genre affinity scores
  const genreScoreMap = new Map<number, { id: number; name: string; score: number }>();
  for (const g of clientGenreScores) {
    if (typeof g?.id === "number" && g.id > 0) {
      const prev = genreScoreMap.get(g.id);
      genreScoreMap.set(g.id, {
        id: g.id,
        name: g.name || prev?.name || TMDB_GENRE_NAMES[g.id] || `Genre ${g.id}`,
        score: (prev?.score ?? 0) + (Number(g.score) || 1),
      });
    }
  }

  const topGenres = Array.from(genreScoreMap.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  const topSeeds = Array.from(seedMap.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const hasPersonalSignals = topSeeds.length > 0 || topGenres.length > 0;

  // Fetch TMDB recommendations in parallel
  const candidateMap = new Map<
    number,
    { movie: TmdbMovie; score: number; reasons: string[] }
  >();

  const seedFetches = topSeeds.map(async (seed) => {
    const data = await tmdbGet<{ results?: TmdbMovie[] }>(
      `/movie/${seed.id}/recommendations`,
      { page: 1 },
    );
    return { seed, results: data?.results ?? [] };
  });

  const genreFetch =
    topGenres.length > 0
      ? tmdbGet<{ results?: TmdbMovie[] }>("/discover/movie", {
          with_genres: topGenres.map((g) => g.id).join("|"),
          sort_by: "popularity.desc",
          "vote_count.gte": 150,
          include_adult: false,
          page: 1,
        })
      : Promise.resolve(null);

  const fallbackFetch = !hasPersonalSignals
    ? tmdbGet<{ results?: TmdbMovie[] }>("/trending/movie/week")
    : Promise.resolve(null);

  const [seedResponses, genreResponse, fallbackResponse] = await Promise.all([
    Promise.all(seedFetches),
    genreFetch,
    fallbackFetch,
  ]);

  // Score candidates from seed movies
  for (const { seed, results } of seedResponses) {
    for (const movie of results.slice(0, 12)) {
      if (!movie.poster_path || watchlistIds.has(movie.id)) continue;
      const existing = candidateMap.get(movie.id);
      const reason = seed.fromWatchlist
        ? `Because you saved ${seed.title}`
        : `Because you viewed ${seed.title}`;
      const boost = seed.fromWatchlist ? 6 : 4;

      if (existing) {
        existing.score += boost;
        if (!existing.reasons.includes(reason)) {
          existing.reasons.unshift(reason);
        }
      } else {
        candidateMap.set(movie.id, {
          movie,
          score: boost + (movie.vote_average ?? 0) * 0.4,
          reasons: [reason],
        });
      }
    }
  }

  // Score candidates from top genres
  for (const movie of genreResponse?.results ?? []) {
    if (!movie.poster_path || watchlistIds.has(movie.id)) continue;
    const matchedGenreNames = (movie.genre_ids ?? [])
      .filter((gid) => genreScoreMap.has(gid))
      .map((gid) => genreScoreMap.get(gid)!.name);

    const genreAffinityBoost = (movie.genre_ids ?? []).reduce((sum, gid) => {
      const affinity = genreScoreMap.get(gid);
      return sum + (affinity ? Math.min(affinity.score, 10) * 0.5 : 0);
    }, 0);

    const reason =
      matchedGenreNames.length > 0
        ? `Matches ${matchedGenreNames.slice(0, 2).join(" · ")}`
        : "Based on your genre taste";

    const existing = candidateMap.get(movie.id);
    if (existing) {
      existing.score += genreAffinityBoost;
      if (!existing.reasons.includes(reason)) {
        existing.reasons.push(reason);
      }
    } else {
      candidateMap.set(movie.id, {
        movie,
        score: genreAffinityBoost + (movie.vote_average ?? 0) * 0.4,
        reasons: [reason],
      });
    }
  }

  // Fallback trending picks if user has no signals yet
  for (const movie of fallbackResponse?.results ?? []) {
    if (!movie.poster_path || watchlistIds.has(movie.id)) continue;
    if (!candidateMap.has(movie.id)) {
      candidateMap.set(movie.id, {
        movie,
        score: movie.vote_average ?? 0,
        reasons: ["Trending this week"],
      });
    }
  }

  const recommendations: RecommendedMovie[] = Array.from(candidateMap.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 15)
    .map(({ movie, score, reasons }) => ({
      ...movie,
      reason: reasons[0] ?? "Recommended for you",
      matchScore: Number(score.toFixed(1)),
    }));

  return NextResponse.json(
    {
      recommendations,
      topGenres,
      hasPersonalSignals,
      seedMovies: topSeeds.map((s) => ({
        id: s.id,
        title: s.title,
        fromWatchlist: s.fromWatchlist,
      })),
    },
    { status: 200 },
  );
}
