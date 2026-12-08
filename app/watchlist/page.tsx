import Link from "next/link";
import { redirect } from "next/navigation";
import { Bookmark, Compass } from "lucide-react";
import { type WatchlistTableRow } from "@/components/WatchlistTable";
import { WatchlistTabs } from "@/components/WatchlistTabs";
import { getLocalTestUser } from "@/lib/local-test-auth";
import { readLocalWatchlist } from "@/lib/local-watchlist-store";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function WatchlistPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const localUser = user ? null : await getLocalTestUser();

  if (!user && !localUser) {
    redirect("/login?redirectTo=/watchlist");
  }

  let items: WatchlistTableRow[] = [];
  let loadError: string | null = null;

  if (user) {
    const { data, error } = await supabase
      .from("watchlists")
      .select(
        "id, user_id, movie_id, movie_title, poster_path, release_year, vote_average, created_at",
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      loadError = error.message;
    } else {
      items = (data ?? []) as WatchlistTableRow[];
    }
  } else {
    items = await readLocalWatchlist();
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-6xl px-4 pt-24 pb-16 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-amber-400">
                <Bookmark className="h-3.5 w-3.5" />
                Saved Titles
              </p>
              {localUser && (
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                  Local Test Account ({localUser.email})
                </span>
              )}
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              My Watchlist
            </h1>
            <p className="text-sm text-zinc-400">
              {localUser
                ? "Add, edit, or delete movies in your local test watchlist."
                : "Add, edit, or delete movies in your watchlist — all changes sync directly with Supabase."}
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

        {loadError ? (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-200">
            Could not load watchlist: {loadError}
          </div>
        ) : (
          <WatchlistTabs initialItems={items} />
        )}
      </div>
    </main>
  );
}
