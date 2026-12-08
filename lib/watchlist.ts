import { createClient } from "@/lib/supabase/client";
import type { TmdbMovie } from "@/lib/tmdb";

export interface WatchlistEntry {
  id: string;
  user_id: string;
  movie_id: number;
  movie_title: string;
  poster_path: string | null;
  release_year: string | null;
  vote_average: number | null;
  created_at: string;
}

export async function getCurrentUserWatchlist() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { user: null, items: [] as WatchlistEntry[] };

  const { data, error } = await supabase
    .from("watchlists")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return { user, items: (data ?? []) as WatchlistEntry[] };
}

export async function toggleWatchlistMovie(
  userId: string,
  movie: TmdbMovie,
  isSaved: boolean,
) {
  const supabase = createClient();

  if (isSaved) {
    const { error } = await supabase
      .from("watchlists")
      .delete()
      .eq("user_id", userId)
      .eq("movie_id", movie.id);
    if (error) throw error;
    return false;
  }

  const { error } = await supabase.from("watchlists").insert({
    user_id: userId,
    movie_id: movie.id,
    movie_title: movie.title,
    poster_path: movie.poster_path,
    release_year: movie.release_date?.slice(0, 4) ?? null,
    vote_average:
      movie.vote_average > 0 ? Number(movie.vote_average.toFixed(1)) : null,
  });

  if (error) throw error;
  return true;
}
