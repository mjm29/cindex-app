import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Bookmark, Compass, Star, Trash2 } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getTmdbImageUrl } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

interface WatchlistRow {
  id: string;
  movie_id: number;
  movie_title: string;
  poster_path: string | null;
  release_year: number | string | null;
  vote_average: number | null;
}

export default async function WatchlistPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirectTo=/watchlist");
  }

  const { data, error } = await supabase
    .from("watchlists")
    .select(
      "id, movie_id, movie_title, poster_path, release_year, vote_average",
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const items: WatchlistRow[] = data ?? [];

  async function removeFromWatchlist(formData: FormData) {
    "use server";
    const movieId = Number(formData.get("movieId"));
    if (!Number.isInteger(movieId)) return;

    const actionSupabase = await createServerSupabaseClient();
    const {
      data: { user: currentUser },
    } = await actionSupabase.auth.getUser();
    if (!currentUser) return;

    await actionSupabase
      .from("watchlists")
      .delete()
      .eq("user_id", currentUser.id)
      .eq("movie_id", movieId);

    revalidatePath("/watchlist");
    revalidatePath(`/movie/${movieId}`);
  }

  return (
    <main className="min-h-screen bg-neutral-950 text-white">
      <div className="mx-auto max-w-7xl px-4 pt-24 pb-16 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-amber-400">
              <Bookmark className="h-3.5 w-3.5" />
              Saved Titles
            </p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              My Watchlist
            </h1>
            <p className="text-sm text-neutral-400">
              {items.length} {items.length === 1 ? "movie" : "movies"} saved to
              your account
            </p>
          </div>

          <Link
            href="/browse"
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/15"
          >
            <Compass className="h-4 w-4" />
            Browse More Movies
          </Link>
        </div>

        {error ? (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-200">
            Could not load watchlist: {error.message}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-neutral-900/60 p-10 text-center">
            <p className="text-base font-medium text-white">
              Your watchlist is empty
            </p>
            <p className="mt-1 text-sm text-neutral-400">
              Open any movie to save it here for later.
            </p>
            <Link
              href="/browse"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
            >
              Explore Movies
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {items.map((item) => {
              const posterUrl = getTmdbImageUrl(item.poster_path, "w500");
              const rating =
                typeof item.vote_average === "number" && item.vote_average > 0
                  ? item.vote_average.toFixed(1)
                  : "NR";

              return (
                <article
                  key={item.movie_id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-neutral-900/70"
                >
                  <Link
                    href={`/movie/${item.movie_id}`}
                    className="relative aspect-[2/3] w-full overflow-hidden bg-neutral-800"
                  >
                    {posterUrl ? (
                      <img
                        src={posterUrl}
                        alt={item.movie_title}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs text-neutral-500">
                        No Poster
                      </div>
                    )}
                  </Link>

                  <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                    <div className="space-y-1">
                      <Link
                        href={`/movie/${item.movie_id}`}
                        className="line-clamp-1 text-sm font-semibold text-white transition hover:text-blue-400"
                      >
                        {item.movie_title}
                      </Link>
                      <div className="flex items-center justify-between text-xs text-neutral-400">
                        <span>{item.release_year ?? "TBA"}</span>
                        <span className="inline-flex items-center gap-1 text-amber-400">
                          <Star className="h-3 w-3 fill-amber-400" />
                          {rating}
                        </span>
                      </div>
                    </div>

                    <form action={removeFromWatchlist}>
                      <input
                        type="hidden"
                        name="movieId"
                        value={item.movie_id}
                      />
                      <button
                        type="submit"
                        className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-neutral-300 transition hover:border-red-500/40 hover:bg-red-500/15 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </form>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
