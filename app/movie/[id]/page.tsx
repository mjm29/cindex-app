import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, Clock, Film, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { WatchlistButton } from "@/components/WatchlistButton";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getTmdbImageUrl } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

interface TmdbVideo {
  id: string;
  key: string;
  name: string;
  site: string;
  type: string;
  official?: boolean;
}

interface TmdbCastMember {
  id: number;
  name: string;
  character?: string;
}

interface TmdbCrewMember {
  id: number;
  name: string;
  job?: string;
}

interface TmdbMovieDetail {
  id: number;
  title: string;
  tagline?: string | null;
  overview?: string | null;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string | null;
  runtime?: number | null;
  vote_average?: number | null;
  vote_count?: number | null;
  genres?: { id: number; name: string }[];
  videos?: { results?: TmdbVideo[] };
  credits?: {
    cast?: TmdbCastMember[];
    crew?: TmdbCrewMember[];
  };
}

function pickYouTubeTrailer(videos: TmdbVideo[] = []): TmdbVideo | null {
  const youtubeVideos = videos.filter(
    (v) => v.site === "YouTube" && Boolean(v.key),
  );
  if (youtubeVideos.length === 0) return null;

  return (
    youtubeVideos.find((v) => v.type === "Trailer" && v.official) ??
    youtubeVideos.find((v) => v.type === "Trailer") ??
    youtubeVideos.find((v) => v.type === "Teaser") ??
    youtubeVideos[0]
  );
}

async function fetchMovieDetail(id: string): Promise<TmdbMovieDetail | null> {
  if (!/^\d+$/.test(id)) return null;

  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  const apiKey = process.env.TMDB_API_KEY;
  const url = new URL(`https://api.themoviedb.org/3/movie/${id}`);
  url.searchParams.set("append_to_response", "videos,credits");
  url.searchParams.set("language", "en-US");

  if (!token && apiKey) {
    url.searchParams.set("api_key", apiKey);
  }

  const headers: HeadersInit = token
    ? { Authorization: `Bearer ${token}`, accept: "application/json" }
    : { accept: "application/json" };

  const res = await fetch(url.toString(), {
    headers,
    next: { revalidate: 3600 },
  });

  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Failed to fetch movie details (${res.status})`);
  }

  return (await res.json()) as TmdbMovieDetail;
}

export default async function MovieDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const movie = await fetchMovieDetail(id);

  if (!movie) {
    notFound();
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let initialSaved = false;
  if (user) {
    const { data: existingItem } = await supabase
      .from("watchlists")
      .select("id")
      .eq("user_id", user.id)
      .eq("movie_id", movie.id)
      .maybeSingle();

    initialSaved = Boolean(existingItem);
  }

  const trailer = pickYouTubeTrailer(movie.videos?.results);
  const backdropUrl = getTmdbImageUrl(movie.backdrop_path ?? null, "original");
  const posterUrl = getTmdbImageUrl(movie.poster_path ?? null, "w500");

  const directors = (movie.credits?.crew ?? [])
    .filter((person) => person.job === "Director")
    .map((person) => person.name);
  const topCast = (movie.credits?.cast ?? []).slice(0, 5);
  const year = movie.release_date?.slice(0, 4) || "TBA";
  const rating =
    typeof movie.vote_average === "number" && movie.vote_average > 0
      ? movie.vote_average.toFixed(1)
      : "NR";

  return (
    <main className="min-h-screen bg-neutral-950 text-white">
      {/* Top Hero Banner */}
      <section className="relative overflow-hidden border-b border-white/10">
        {backdropUrl && (
          <img
            src={backdropUrl}
            alt={movie.title}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/70 to-neutral-950/60" />

        <div className="relative z-10 mx-auto max-w-6xl px-4 pt-24 pb-10 sm:px-6">
          <Link
            href="/browse"
            className="mb-6 inline-flex items-center gap-1.5 text-sm text-neutral-300 transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Browse
          </Link>

          <div className="grid gap-8 md:grid-cols-[220px_1fr] md:items-end">
            {posterUrl && (
              <img
                src={posterUrl}
                alt={movie.title}
                className="w-44 rounded-2xl border border-white/10 shadow-2xl md:w-full"
              />
            )}

            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {(movie.genres ?? []).map((genre) => (
                  <Badge
                    key={genre.id}
                    variant="secondary"
                    className="rounded-full border border-white/15 bg-white/10 text-xs text-neutral-200"
                  >
                    {genre.name}
                  </Badge>
                ))}
              </div>

              <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
                {movie.title}
              </h1>

              {movie.tagline && (
                <p className="text-sm italic text-neutral-300">
                  “{movie.tagline}”
                </p>
              )}

              <div className="flex flex-wrap items-center gap-4 text-sm text-neutral-300">
                <span className="inline-flex items-center gap-1 font-semibold text-amber-400">
                  <Star className="h-4 w-4 fill-amber-400" />
                  {rating}
                  {typeof movie.vote_count === "number" &&
                    movie.vote_count > 0 && (
                      <span className="text-xs font-normal text-neutral-400">
                        ({movie.vote_count.toLocaleString()} votes)
                      </span>
                    )}
                </span>

                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-neutral-400" />
                  {year}
                </span>

                {typeof movie.runtime === "number" && movie.runtime > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-neutral-400" />
                    {movie.runtime} min
                  </span>
                )}
              </div>

              <div className="pt-2">
                <WatchlistButton
                  movieId={movie.id}
                  title={movie.title}
                  posterPath={movie.poster_path ?? null}
                  voteAverage={movie.vote_average ?? null}
                  releaseDate={movie.release_date ?? null}
                  initialSaved={initialSaved}
                  isLoggedIn={Boolean(user)}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Synopsis casst and embedded trailer */}
      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_1.15fr]">
        <div className="space-y-6">
          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-white">Overview</h2>
            <p className="text-sm leading-relaxed text-neutral-300">
              {movie.overview || "No synopsis available for this title."}
            </p>
          </div>

          {directors.length > 0 && (
            <div className="space-y-1 text-sm">
              <span className="font-semibold text-neutral-200">
                {directors.length > 1 ? "Directors: " : "Director: "}
              </span>
              <span className="text-neutral-400">{directors.join(", ")}</span>
            </div>
          )}

          {topCast.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-white">Top Cast</h2>
              <ul className="space-y-1.5 text-sm text-neutral-300">
                {topCast.map((actor) => (
                  <li
                    key={actor.id}
                    className="flex items-baseline justify-between gap-4 border-b border-white/5 pb-1.5"
                  >
                    <span className="font-medium text-white">{actor.name}</span>
                    {actor.character && (
                      <span className="truncate text-xs text-neutral-400">
                        {actor.character}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 text-lg font-semibold text-white">
              <Film className="h-4 w-4 text-amber-400" />
              {trailer ? trailer.name : "Trailer"}
            </h2>
          </div>

          {trailer ? (
            <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-neutral-900 shadow-xl">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${trailer.key}`}
                title={trailer.name}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full border-0"
              />
            </div>
          ) : (
            <div className="flex aspect-video w-full items-center justify-center rounded-2xl border border-white/10 bg-neutral-900/70 p-6 text-center text-sm text-neutral-400">
              No YouTube trailer available for this movie.
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
