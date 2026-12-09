/**
 * Author: Alexandru Josu
 * Date: Dec. 8, 2026
 *
 * Description:
 * Renders an interactive watchlist management table with live search filtering,
 * a quick-add form for custom or TMDB movies, inline row editing, and item
 * deletion backed by the watchlist API.
 *
 * 1. Controlled and Filtered State: Supports both controlled (items and
 *    onItemsChange) and uncontrolled (initialItems) item lists, filtering rows
 *    in real time via filteredItems against searchQuery (matching title, release
 *    year, or movie_id).
 * 2. Create and Inline Update Flows: Validates inputs and submits POST /api/watchlist
 *    in handleAdd to insert a movie (or handle duplicates), while startEdit and
 *    saveEdit allow inline edits to title, year, and rating via PATCH /api/watchlist,
 *    then call router.refresh().
 * 3. Delete and Row Rendering: Removes entries via DELETE /api/watchlist?id=... in
 *    handleDelete and renders each row with poster thumbnail or fallback icon,
 *    formatted rating and added date, detail link or Custom badge, and edit/delete actions.
 */
"use client";

import { Dispatch, FormEvent, SetStateAction, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Film,
  Loader2,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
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
import { getTmdbImageUrl } from "@/lib/tmdb";

export interface WatchlistTableRow {
  id: string;
  user_id: string;
  movie_id: number;
  movie_title: string;
  poster_path: string | null;
  release_year: string | null;
  vote_average: number | null;
  created_at: string;
}

function formatAddedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function WatchlistTable({
  initialItems,
  items: controlledItems,
  onItemsChange,
}: {
  initialItems?: WatchlistTableRow[];
  items?: WatchlistTableRow[];
  onItemsChange?: Dispatch<SetStateAction<WatchlistTableRow[]>>;
}) {
  const router = useRouter();
  const [internalItems, setInternalItems] = useState<WatchlistTableRow[]>(
    Array.isArray(initialItems) ? initialItems : [],
  );
  const items = Array.isArray(controlledItems)
    ? controlledItems
    : Array.isArray(internalItems)
      ? internalItems
      : [];
  const setItems = onItemsChange ?? setInternalItems;
  const [searchQuery, setSearchQuery] = useState("");

  // Add form state
  const [newTitle, setNewTitle] = useState("");
  const [newYear, setNewYear] = useState("");
  const [newRating, setNewRating] = useState("");
  const [newMovieId, setNewMovieId] = useState("");
  const [adding, setAdding] = useState(false);

  // Edit row state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftYear, setDraftYear] = useState("");
  const [draftRating, setDraftRating] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;

    return items.filter((item) => {
      const titleMatch = item.movie_title.toLowerCase().includes(q);
      const yearMatch =
        item.release_year !== null &&
        String(item.release_year).toLowerCase().includes(q);
      const idMatch = String(item.movie_id).includes(q);
      return titleMatch || yearMatch || idMatch;
    });
  }, [items, searchQuery]);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const trimmedTitle = newTitle.trim();
    if (!trimmedTitle) {
      setErrorMsg("Movie title is required.");
      return;
    }

    const trimmedYear = newYear.trim();
    if (trimmedYear && !/^\d{4}$/.test(trimmedYear)) {
      setErrorMsg("Release year must be a 4-digit year (e.g. 2024).");
      return;
    }

    const trimmedRating = newRating.trim();
    let parsedRating: number | null = null;
    if (trimmedRating !== "") {
      const num = Number(trimmedRating);
      if (!Number.isFinite(num) || num < 0 || num > 10) {
        setErrorMsg("Rating must be a number between 0 and 10.");
        return;
      }
      parsedRating = Number(num.toFixed(1));
    }

    const trimmedMovieId = newMovieId.trim();
    let parsedMovieId: number | undefined;
    if (trimmedMovieId !== "") {
      const num = Number(trimmedMovieId);
      if (!Number.isInteger(num) || num <= 0) {
        setErrorMsg("TMDB ID must be a positive whole number.");
        return;
      }
      parsedMovieId = num;
    }

    setAdding(true);
    try {
      const res = await fetch("/api/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movie_title: trimmedTitle,
          release_year: trimmedYear || null,
          vote_average: parsedRating,
          ...(parsedMovieId !== undefined ? { movie_id: parsedMovieId } : {}),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to add movie to watchlist.");
        return;
      }

      if (data.duplicate) {
        setStatusMsg(`"${trimmedTitle}" is already in your watchlist.`);
      } else if (data.item) {
        setItems((prev) => [data.item, ...prev]);
        setStatusMsg(`Added "${data.item.movie_title}" to your watchlist.`);
      }

      setNewTitle("");
      setNewYear("");
      setNewRating("");
      setNewMovieId("");
      router.refresh();
    } catch {
      setErrorMsg("Network error while adding movie.");
    } finally {
      setAdding(false);
    }
  }

  function startEdit(item: WatchlistTableRow) {
    setErrorMsg(null);
    setStatusMsg(null);
    setEditingId(item.id);
    setDraftTitle(item.movie_title);
    setDraftYear(item.release_year ?? "");
    setDraftRating(
      item.vote_average !== null && item.vote_average !== undefined
        ? String(item.vote_average)
        : "",
    );
  }

  function cancelEdit() {
    setEditingId(null);
    setErrorMsg(null);
  }

  async function saveEdit(id: string) {
    setErrorMsg(null);
    setStatusMsg(null);

    const trimmedTitle = draftTitle.trim();
    if (!trimmedTitle) {
      setErrorMsg("Movie title cannot be empty.");
      return;
    }

    const trimmedYear = draftYear.trim();
    if (trimmedYear && !/^\d{4}$/.test(trimmedYear)) {
      setErrorMsg("Release year must be a 4-digit year (e.g. 2024).");
      return;
    }

    const trimmedRating = draftRating.trim();
    let parsedRating: number | null = null;
    if (trimmedRating !== "") {
      const num = Number(trimmedRating);
      if (!Number.isFinite(num) || num < 0 || num > 10) {
        setErrorMsg("Rating must be a number between 0 and 10.");
        return;
      }
      parsedRating = Number(num.toFixed(1));
    }

    setBusyId(id);
    try {
      const res = await fetch("/api/watchlist", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          movie_title: trimmedTitle,
          release_year: trimmedYear || null,
          vote_average: parsedRating,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to update watchlist item.");
        return;
      }

      setItems((prev) =>
        prev.map((row) => (row.id === id ? { ...row, ...data.item } : row)),
      );
      setEditingId(null);
      setStatusMsg(`Updated "${data.item.movie_title}".`);
      router.refresh();
    } catch {
      setErrorMsg("Network error while updating item.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: WatchlistTableRow) {
    setBusyId(item.id);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch(
        `/api/watchlist?id=${encodeURIComponent(item.id)}`,
        {
          method: "DELETE",
        },
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to delete watchlist item.");
        return;
      }

      setItems((prev) => prev.filter((row) => row.id !== item.id));
      if (editingId === item.id) {
        setEditingId(null);
      }
      setStatusMsg(`Removed "${item.movie_title}" from your watchlist.`);
      router.refresh();
    } catch {
      setErrorMsg("Network error while deleting item.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Add to Watchlist Form */}
      <form
        onSubmit={handleAdd}
        className="flex flex-wrap items-end gap-3 rounded-2xl border border-white/10 bg-zinc-900/70 p-4"
      >
        <div className="min-w-50 flex-1 space-y-1">
          <label
            htmlFor="watchlist-add-title"
            className="text-xs font-medium text-zinc-400"
          >
            Movie Title *
          </label>
          <Input
            id="watchlist-add-title"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="e.g. Interstellar"
            className="border-white/15 bg-zinc-800/80 text-sm text-white placeholder:text-zinc-500"
          />
        </div>

        <div className="w-28 space-y-1">
          <label
            htmlFor="watchlist-add-year"
            className="text-xs font-medium text-zinc-400"
          >
            Year
          </label>
          <Input
            id="watchlist-add-year"
            value={newYear}
            onChange={(e) => setNewYear(e.target.value)}
            placeholder="2014"
            maxLength={4}
            className="border-white/15 bg-zinc-800/80 text-sm text-white placeholder:text-zinc-500"
          />
        </div>

        <div className="w-28 space-y-1">
          <label
            htmlFor="watchlist-add-rating"
            className="text-xs font-medium text-zinc-400"
          >
            Rating (0–10)
          </label>
          <Input
            id="watchlist-add-rating"
            value={newRating}
            onChange={(e) => setNewRating(e.target.value)}
            placeholder="8.6"
            className="border-white/15 bg-zinc-800/80 text-sm text-white placeholder:text-zinc-500"
          />
        </div>

        <div className="w-36 space-y-1">
          <label
            htmlFor="watchlist-add-tmdbid"
            className="text-xs font-medium text-zinc-400"
          >
            TMDB ID (optional)
          </label>
          <Input
            id="watchlist-add-tmdbid"
            value={newMovieId}
            onChange={(e) => setNewMovieId(e.target.value)}
            placeholder="e.g. 157336"
            className="border-white/15 bg-zinc-800/80 text-sm text-white placeholder:text-zinc-500"
          />
        </div>

        <Button
          type="submit"
          disabled={adding}
          className="cursor-pointer gap-1.5 bg-blue-600 text-white hover:bg-blue-500"
        >
          {adding ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          {adding ? "Adding..." : "Add Movie"}
        </Button>
      </form>

      {/* Search & Count */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter watchlist by title, year, or TMDB ID..."
            className="border-white/15 bg-zinc-900/80 pl-9 pr-8 text-sm text-white placeholder:text-zinc-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear filter"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-zinc-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <p className="text-xs text-zinc-400">
          Showing {filteredItems.length} of {items.length}{" "}
          {items.length === 1 ? "movie" : "movies"}
        </p>
      </div>

      {/* Feedback Banners */}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-200"
        >
          {errorMsg}
        </div>
      )}

      {statusMsg && !errorMsg && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-200">
          {statusMsg}
        </div>
      )}

      {/* Watchlist CRUD Table */}
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/70">
        <Table>
          <TableHeader>
            <TableRow className="border-white/10 hover:bg-transparent">
              <TableHead className="px-4 py-3 text-xs uppercase text-zinc-400">
                Movie
              </TableHead>
              <TableHead className="px-4 py-3 text-xs uppercase text-zinc-400">
                Year
              </TableHead>
              <TableHead className="px-4 py-3 text-xs uppercase text-zinc-400">
                Rating
              </TableHead>
              <TableHead className="hidden px-4 py-3 text-xs uppercase text-zinc-400 sm:table-cell">
                TMDB ID
              </TableHead>
              <TableHead className="hidden px-4 py-3 text-xs uppercase text-zinc-400 md:table-cell">
                Added
              </TableHead>
              <TableHead className="px-4 py-3 text-right text-xs uppercase text-zinc-400">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredItems.length === 0 ? (
              <TableRow className="border-white/5 hover:bg-transparent">
                <TableCell
                  colSpan={6}
                  className="px-4 py-10 text-center text-sm text-zinc-400"
                >
                  {searchQuery.trim()
                    ? `No watchlist movies matching "${searchQuery.trim()}".`
                    : "Your watchlist is empty. Add a movie above or browse films to save them here."}
                </TableCell>
              </TableRow>
            ) : (
              filteredItems.map((item) => {
                const isEditing = editingId === item.id;
                const isBusy = busyId === item.id;
                const posterUrl = getTmdbImageUrl(item.poster_path, "w342");
                const isCustomId = item.movie_id >= 900000000;
                const numericRating =
                  item.vote_average !== null && item.vote_average !== undefined
                    ? Number(item.vote_average)
                    : null;

                return (
                  <TableRow
                    key={item.id}
                    className="border-white/5 hover:bg-white/2"
                  >
                    {/* Movie Poster + Title */}
                    <TableCell className="px-4 py-3 font-medium text-white">
                      <div className="flex items-center gap-3">
                        {posterUrl ? (
                          <img
                            src={posterUrl}
                            alt={item.movie_title}
                            className="h-12 w-8 shrink-0 rounded-md object-cover"
                          />
                        ) : (
                          <div className="flex h-12 w-8 shrink-0 items-center justify-center rounded-md bg-zinc-800 text-zinc-500">
                            <Film className="h-4 w-4" />
                          </div>
                        )}

                        {isEditing ? (
                          <Input
                            value={draftTitle}
                            onChange={(e) => setDraftTitle(e.target.value)}
                            aria-label="Edit movie title"
                            className="h-8 min-w-40 border-white/20 bg-zinc-800 text-sm text-white"
                          />
                        ) : isCustomId ? (
                          <span className="truncate">{item.movie_title}</span>
                        ) : (
                          <Link
                            href={`/movie/${item.movie_id}`}
                            className="truncate transition hover:text-blue-400"
                          >
                            {item.movie_title}
                          </Link>
                        )}
                      </div>
                    </TableCell>

                    {/* Release Year */}
                    <TableCell className="px-4 py-3 text-zinc-300">
                      {isEditing ? (
                        <Input
                          value={draftYear}
                          onChange={(e) => setDraftYear(e.target.value)}
                          placeholder="YYYY"
                          maxLength={4}
                          aria-label="Edit release year"
                          className="h-8 w-24 border-white/20 bg-zinc-800 text-sm text-white"
                        />
                      ) : (
                        item.release_year || "TBA"
                      )}
                    </TableCell>

                    {/* Rating */}
                    <TableCell className="px-4 py-3">
                      {isEditing ? (
                        <Input
                          value={draftRating}
                          onChange={(e) => setDraftRating(e.target.value)}
                          placeholder="0–10"
                          aria-label="Edit rating"
                          className="h-8 w-20 border-white/20 bg-zinc-800 text-sm text-white"
                        />
                      ) : numericRating !== null && numericRating > 0 ? (
                        <span className="inline-flex items-center gap-1 text-amber-400">
                          <Star className="h-3.5 w-3.5 fill-amber-400" />
                          {numericRating.toFixed(1)}
                        </span>
                      ) : (
                        <span className="text-zinc-500">NR</span>
                      )}
                    </TableCell>

                    {/* TMDB ID */}
                    <TableCell className="hidden px-4 py-3 text-xs text-zinc-400 sm:table-cell">
                      {isCustomId ? (
                        <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-zinc-400">
                          Custom
                        </span>
                      ) : (
                        item.movie_id
                      )}
                    </TableCell>

                    {/* Added Date */}
                    <TableCell className="hidden px-4 py-3 text-xs text-zinc-400 md:table-cell">
                      {formatAddedDate(item.created_at)}
                    </TableCell>

                    {/* Actions */}
                    <TableCell className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        {isEditing ? (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => saveEdit(item.id)}
                              className="cursor-pointer gap-1 bg-emerald-600 text-white hover:bg-emerald-500"
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Check className="h-3.5 w-3.5" />
                              )}
                              Save
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={isBusy}
                              onClick={cancelEdit}
                              className="cursor-pointer text-zinc-300 hover:text-white"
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
                              onClick={() => startEdit(item)}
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
                              onClick={() => handleDelete(item)}
                              className="cursor-pointer gap-1"
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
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
