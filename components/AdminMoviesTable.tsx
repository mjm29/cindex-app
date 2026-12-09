/**
 * Author: Marc Millare
 * Date: last edited Dec 8, 2026
 *
 * Description: Simple interface where admin can manage
 * the app's own movie database (supabase). An admin can do
 * simple CRUD operations in case the API does not have a certain
 * movie listed.
 *
 * 1. Live Filtering & State: Initializes movies from initialMovies and filters
 *    them in real time via filteredMovies based on searchQuery (matching title,
 *    release year, or TMDB ID).
 * 2. Creating & Editing Records: Submits new movies with POST /api/movies in
 *    handleAddMovie, or edits a row inline and saves changes with PATCH /api/movies
 *    in saveEdit, syncing local state and calling router.refresh().
 * 3. Deleting Records: Removes a movie row via DELETE /api/movies?id=... in
 *    handleDelete, updates the local list, and triggers router.refresh().
 *
 */
"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface MovieRow {
  id: number;
  tmdb_id: number | null;
  title: string;
  release_year: number | null;
  vote_average: number | null;
}

export function AdminMoviesTable({
  initialMovies,
}: {
  initialMovies: MovieRow[];
}) {
  const router = useRouter();
  const [movies, setMovies] = useState(initialMovies);
  const [searchQuery, setSearchQuery] = useState("");

  // Add movie form state
  const [newTitle, setNewTitle] = useState("");
  const [newYear, setNewYear] = useState("");
  const [newTmdbId, setNewTmdbId] = useState("");
  const [adding, setAdding] = useState(false);

  // Edit row state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftYear, setDraftYear] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredMovies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return movies;

    return movies.filter((movie) => {
      const titleMatch = movie.title.toLowerCase().includes(q);
      const yearMatch =
        movie.release_year !== null && String(movie.release_year).includes(q);
      const tmdbMatch =
        movie.tmdb_id !== null && String(movie.tmdb_id).includes(q);
      return titleMatch || yearMatch || tmdbMatch;
    });
  }, [movies, searchQuery]);

  async function handleAddMovie(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedTitle = newTitle.trim();
    if (!trimmedTitle) {
      setErrorMsg("Movie title is required.");
      return;
    }

    const parsedYear =
      newYear.trim() === "" ? null : Number.parseInt(newYear.trim(), 10);
    if (parsedYear !== null && Number.isNaN(parsedYear)) {
      setErrorMsg("Release year must be a valid number.");
      return;
    }

    const parsedTmdbId =
      newTmdbId.trim() === "" ? null : Number.parseInt(newTmdbId.trim(), 10);
    if (parsedTmdbId !== null && Number.isNaN(parsedTmdbId)) {
      setErrorMsg("TMDB ID must be a valid number.");
      return;
    }

    setAdding(true);
    try {
      const res = await fetch("/api/movies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          release_year: parsedYear,
          tmdb_id: parsedTmdbId,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to add movie.");
        return;
      }

      setMovies((prev) => [...prev, data.movie]);
      setNewTitle("");
      setNewYear("");
      setNewTmdbId("");
      router.refresh();
    } finally {
      setAdding(false);
    }
  }

  function startEdit(movie: MovieRow) {
    setErrorMsg(null);
    setEditingId(movie.id);
    setDraftTitle(movie.title);
    setDraftYear(movie.release_year !== null ? String(movie.release_year) : "");
  }

  async function saveEdit(id: number) {
    setBusyId(id);
    setErrorMsg(null);
    try {
      const trimmedTitle = draftTitle.trim();
      if (!trimmedTitle) {
        setErrorMsg("Title cannot be empty.");
        return;
      }

      const yearValue =
        draftYear.trim() === "" ? null : Number.parseInt(draftYear.trim(), 10);
      if (yearValue !== null && Number.isNaN(yearValue)) {
        setErrorMsg("Year must be a valid number.");
        return;
      }

      const res = await fetch("/api/movies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          title: trimmedTitle,
          release_year: yearValue,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to update movie.");
        return;
      }

      setMovies((prev) =>
        prev.map((m) => (m.id === id ? { ...m, ...data.movie } : m)),
      );
      setEditingId(null);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id: number) {
    setBusyId(id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/movies?id=${id}`, {
        method: "DELETE",
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to delete movie.");
        return;
      }

      setMovies((prev) => prev.filter((m) => m.id !== id));
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* Add Movie Form */}
      <form
        onSubmit={handleAddMovie}
        className="flex flex-wrap items-end gap-3 rounded-2xl border border-white/10 bg-zinc-900/70 p-4"
      >
        <div className="min-w-50 flex-1 space-y-1">
          <label className="text-xs font-medium text-zinc-400">Title</label>
          <Input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Movie title..."
            className="border-white/15 bg-zinc-800/80 text-sm text-white"
          />
        </div>

        <div className="w-28 space-y-1">
          <label className="text-xs font-medium text-zinc-400">Year</label>
          <Input
            value={newYear}
            onChange={(e) => setNewYear(e.target.value)}
            placeholder="2026"
            className="border-white/15 bg-zinc-800/80 text-sm text-white"
          />
        </div>

        <div className="w-36 space-y-1">
          <label className="text-xs font-medium text-zinc-400">
            TMDB ID (optional)
          </label>
          <Input
            value={newTmdbId}
            onChange={(e) => setNewTmdbId(e.target.value)}
            placeholder="e.g. 603"
            className="border-white/15 bg-zinc-800/80 text-sm text-white"
          />
        </div>

        <Button
          type="submit"
          disabled={adding}
          className="cursor-pointer gap-1.5 bg-blue-600 text-white hover:bg-blue-500"
        >
          <Plus className="h-4 w-4" />
          {adding ? "Adding..." : "Add Movie"}
        </Button>
      </form>

      {/* Search Input */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <Input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by title, year, or TMDB ID..."
          className="border-white/15 bg-zinc-900/80 pl-9 pr-8 text-sm text-white placeholder:text-zinc-500"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            aria-label="Clear search"
            className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-zinc-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-200">
          {errorMsg}
        </div>
      )}

      {/* shadcn Movies Table */}
      <div className="rounded-2xl border border-white/10 bg-zinc-900/70">
        <Table>
          <TableHeader>
            <TableRow className="border-white/10 hover:bg-transparent">
              <TableHead className="px-4 py-3 text-xs uppercase text-zinc-400">
                Title
              </TableHead>
              <TableHead className="px-4 py-3 text-xs uppercase text-zinc-400">
                Year
              </TableHead>
              <TableHead className="px-4 py-3 text-xs uppercase text-zinc-400">
                TMDB ID
              </TableHead>
              <TableHead className="px-4 py-3 text-right text-xs uppercase text-zinc-400">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredMovies.length === 0 ? (
              <TableRow className="border-white/5 hover:bg-transparent">
                <TableCell
                  colSpan={4}
                  className="px-4 py-8 text-center text-zinc-400"
                >
                  {searchQuery.trim()
                    ? `No movies matching "${searchQuery.trim()}".`
                    : "No movies in catalog yet."}
                </TableCell>
              </TableRow>
            ) : (
              filteredMovies.map((movie) => {
                const isEditing = editingId === movie.id;
                const isBusy = busyId === movie.id;

                return (
                  <TableRow
                    key={movie.id}
                    className="border-white/5 hover:bg-white/0.02"
                  >
                    <TableCell className="px-4 py-3 font-medium text-white">
                      {isEditing ? (
                        <Input
                          value={draftTitle}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          className="h-8 border-white/20 bg-zinc-800 text-sm text-white"
                        />
                      ) : (
                        movie.title
                      )}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-zinc-300">
                      {isEditing ? (
                        <Input
                          value={draftYear}
                          onChange={(e) => setDraftYear(e.target.value)}
                          placeholder="YYYY"
                          className="h-8 w-24 border-white/20 bg-zinc-800 text-sm text-white"
                        />
                      ) : (
                        (movie.release_year ?? "TBA")
                      )}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-zinc-400">
                      {movie.tmdb_id ?? "—"}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        {isEditing ? (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => saveEdit(movie.id)}
                              className="cursor-pointer gap-1 bg-emerald-600 text-white hover:bg-emerald-500"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Save
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={isBusy}
                              onClick={() => setEditingId(null)}
                              className="cursor-pointer text-zinc-300"
                            >
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              disabled={isBusy}
                              onClick={() => startEdit(movie)}
                              className="cursor-pointer gap-1"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              disabled={isBusy}
                              onClick={() => handleDelete(movie.id)}
                              className="cursor-pointer gap-1"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
