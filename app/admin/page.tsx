/**
 * Author: Marc Millare
 * Date: last edited: Dec. 8, 2026
 *
 * Description: This is a page that only admin access accounts can view.
 * It allows the user to manage the application's own list of movies
 * that lives in supabase. The user can add, edit, delete from the table.
 *
 */
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { AdminMoviesTable } from "@/components/AdminMoviesTable";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirectTo=/admin");
  }

  const { data: adminRows } = await supabase
    .from("admins")
    .select("user_id")
    .eq("user_id", user.id);

  const isAdmin = Boolean(adminRows && adminRows.length > 0);
  if (!isAdmin) {
    redirect("/");
  }

  const { data: movies, error } = await supabase
    .from("movies")
    .select("id, tmdb_id, title, release_year, vote_average")
    .order("id", { ascending: true });

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-6xl px-4 pt-24 pb-16 sm:px-6">
        <div className="mb-8 space-y-1 border-b border-white/10 pb-6">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
            Admin Access
          </p>
          <h1 className="text-3xl font-bold tracking-tight">Movies Catalog</h1>
        </div>

        {error ? (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
            Could not load movies: {error.message}
          </div>
        ) : (
          <AdminMoviesTable initialMovies={movies ?? []} />
        )}
      </div>
    </main>
  );
}
