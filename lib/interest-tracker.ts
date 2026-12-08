export type InterestEventType = "card_click" | "movie_view" | "watchlist_add";

export const INTEREST_WEIGHTS: Record<InterestEventType, number> = {
  card_click: 1,
  movie_view: 2,
  watchlist_add: 5,
};

export const TMDB_GENRE_NAMES: Record<number, string> = {
  28: "Action",
  12: "Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  99: "Documentary",
  18: "Drama",
  10751: "Family",
  14: "Fantasy",
  36: "History",
  27: "Horror",
  10402: "Music",
  9648: "Mystery",
  10749: "Romance",
  878: "Science Fiction",
  10770: "TV Movie",
  53: "Thriller",
  10752: "War",
  37: "Western",
};

export interface GenreAffinity {
  id: number;
  name: string;
  score: number;
}

export interface TrackedMovieSignal {
  id: number;
  title: string;
  genreIds: number[];
  score: number;
  lastEvent: InterestEventType;
  lastSeenAt: string;
}

export interface UserInterestProfile {
  genreScores: Record<number, GenreAffinity>;
  movies: TrackedMovieSignal[];
  totalSignals: number;
  updatedAt: string | null;
}

const STORAGE_KEY = "cindex_user_interests_v1";
const MAX_TRACKED_MOVIES = 30;

function emptyProfile(): UserInterestProfile {
  return {
    genreScores: {},
    movies: [],
    totalSignals: 0,
    updatedAt: null,
  };
}

export function getUserInterestProfile(): UserInterestProfile {
  if (typeof window === "undefined") return emptyProfile();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyProfile();
    const parsed = JSON.parse(raw) as Partial<UserInterestProfile>;
    return {
      genreScores: parsed.genreScores ?? {},
      movies: Array.isArray(parsed.movies) ? parsed.movies : [],
      totalSignals: typeof parsed.totalSignals === "number" ? parsed.totalSignals : 0,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : null,
    };
  } catch {
    return emptyProfile();
  }
}

export function clearUserInterestProfile(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function trackMovieInterest(input: {
  movieId: number;
  title: string;
  genreIds?: number[];
  genres?: { id: number; name: string }[];
  eventType: InterestEventType;
}): void {
  if (typeof window === "undefined") return;
  if (!Number.isInteger(input.movieId) || input.movieId <= 0) return;

  const weight = INTEREST_WEIGHTS[input.eventType];
  const profile = getUserInterestProfile();
  const now = new Date().toISOString();

  // Merge genre IDs from either `genres` objects or `genreIds` array
  const genreMap = new Map<number, string>();
  for (const g of input.genres ?? []) {
    if (Number.isInteger(g.id)) {
      genreMap.set(g.id, g.name || TMDB_GENRE_NAMES[g.id] || `Genre ${g.id}`);
    }
  }
  for (const gid of input.genreIds ?? []) {
    if (Number.isInteger(gid) && !genreMap.has(gid)) {
      genreMap.set(gid, TMDB_GENRE_NAMES[gid] || `Genre ${gid}`);
    }
  }

  for (const [id, name] of genreMap.entries()) {
    const existing = profile.genreScores[id];
    profile.genreScores[id] = {
      id,
      name,
      score: (existing?.score ?? 0) + weight,
    };
  }

  const combinedGenreIds = Array.from(genreMap.keys());
  const existingIdx = profile.movies.findIndex((m) => m.id === input.movieId);

  if (existingIdx !== -1) {
    const prev = profile.movies[existingIdx];
    const mergedGenres = Array.from(
      new Set([...prev.genreIds, ...combinedGenreIds]),
    );
    const updated: TrackedMovieSignal = {
      id: input.movieId,
      title: input.title || prev.title,
      genreIds: mergedGenres,
      score: prev.score + weight,
      lastEvent: input.eventType,
      lastSeenAt: now,
    };
    profile.movies.splice(existingIdx, 1);
    profile.movies.unshift(updated);
  } else {
    profile.movies.unshift({
      id: input.movieId,
      title: input.title,
      genreIds: combinedGenreIds,
      score: weight,
      lastEvent: input.eventType,
      lastSeenAt: now,
    });
  }

  if (profile.movies.length > MAX_TRACKED_MOVIES) {
    profile.movies = profile.movies.slice(0, MAX_TRACKED_MOVIES);
  }

  profile.totalSignals += 1;
  profile.updatedAt = now;

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore quota/storage errors
  }
}

export function getTopGenres(
  profile: UserInterestProfile,
  limit = 5,
): GenreAffinity[] {
  return Object.values(profile.genreScores)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
