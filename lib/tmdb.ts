/**
 * Author: Marc Millare
 * Date: Dec. 8, 2026
 *
 * Description:
 * Provides typed interfaces and helper functions for querying The Movie
 * Database (TMDB) REST API and building image URLs from relative
 * path strings.
 *
 */
const TMDB_BASE_URL = "https://api.themoviedb.org/3";
const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";

export interface TmdbMovie {
  id: number;
  title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date?: string;
  vote_average: number;
  vote_count?: number;
  genre_ids?: number[];
}

export interface TmdbGenre {
  id: number;
  name: string;
}

export interface TmdbMoviePagedResponse {
  page: number;
  results: TmdbMovie[];
  total_pages: number;
  total_results: number;
}

export interface TmdbGenreListResponse {
  genres: TmdbGenre[];
}

export function getTmdbImageUrl(
  path: string | null | undefined,
  size: "w342" | "w500" | "w780" | "original" = "w500",
): string | null {
  if (!path) return null;
  return `${TMDB_IMAGE_BASE}/${size}${path}`;
}

async function tmdbFetchMovieList(
  endpoint: string,
  params: Record<string, string | number | boolean | undefined> = {},
  revalidateSeconds = 3600,
): Promise<TmdbMoviePagedResponse> {
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  if (!token) {
    throw new Error("Missing TMDB_READ_ACCESS_TOKEN in .env.local");
  }

  const url = new URL(`${TMDB_BASE_URL}${endpoint}`);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }

  const res = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    next: { revalidate: revalidateSeconds },
  });

  if (!res.ok) {
    throw new Error(`TMDB request failed (${res.status}) for ${endpoint}`);
  }

  return res.json() as Promise<TmdbMoviePagedResponse>;
}

export function getTrendingMovies(
  timeWindow: "day" | "week" = "day",
): Promise<TmdbMoviePagedResponse> {
  return tmdbFetchMovieList(`/trending/movie/${timeWindow}`);
}

export async function getMovieGenres(): Promise<TmdbGenreListResponse> {
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  if (!token) {
    throw new Error("Missing TMDB_READ_ACCESS_TOKEN in .env.local");
  }

  const res = await fetch(`${TMDB_BASE_URL}/genre/movie/list`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    next: { revalidate: 86400 },
  });

  if (!res.ok) {
    throw new Error(
      `TMDB request failed (${res.status}) for /genre/movie/list`,
    );
  }

  return res.json() as Promise<TmdbGenreListResponse>;
}

export function discoverMovies(options: {
  page?: number;
  genreId?: string;
  sortBy?: string;
  voteCountGte?: number;
  primaryReleaseYear?: number;
  primaryReleaseDateGte?: string;
  primaryReleaseDateLte?: string;
}): Promise<TmdbMoviePagedResponse> {
  return tmdbFetchMovieList("/discover/movie", {
    page: options.page ?? 1,
    with_genres: options.genreId,
    sort_by: options.sortBy ?? "popularity.desc",
    "vote_count.gte": options.voteCountGte,
    primary_release_year: options.primaryReleaseYear,
    "primary_release_date.gte": options.primaryReleaseDateGte,
    "primary_release_date.lte": options.primaryReleaseDateLte,
    include_adult: false,
  });
}

export function searchMovies(
  query: string,
  page = 1,
): Promise<TmdbMoviePagedResponse> {
  return tmdbFetchMovieList("/search/movie", {
    query,
    page,
    include_adult: false,
  });
}
