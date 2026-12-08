import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { LOCAL_TEST_USER } from "@/lib/local-test-auth";

export interface LocalWatchlistItem {
  id: string;
  user_id: string;
  movie_id: number;
  movie_title: string;
  poster_path: string | null;
  release_year: string | null;
  vote_average: number | null;
  created_at: string;
}

const STORE_PATH = path.join(process.cwd(), ".local-watchlist.json");

export async function readLocalWatchlist(): Promise<LocalWatchlistItem[]> {
  try {
    const raw = await fs.readFile(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalWatchlistItem[]) : [];
  } catch {
    return [];
  }
}

async function writeLocalWatchlist(items: LocalWatchlistItem[]): Promise<void> {
  await fs.writeFile(STORE_PATH, JSON.stringify(items, null, 2), "utf8");
}

export async function hasLocalWatchlistMovie(
  movieId: number,
): Promise<boolean> {
  const items = await readLocalWatchlist();
  return items.some((item) => item.movie_id === movieId);
}

export async function addLocalWatchlistItem(input: {
  movie_id: number;
  movie_title: string;
  poster_path: string | null;
  release_year: string | null;
  vote_average: number | null;
}): Promise<{ item: LocalWatchlistItem; duplicate: boolean }> {
  const items = await readLocalWatchlist();
  const existing = items.find((row) => row.movie_id === input.movie_id);
  if (existing) {
    return { item: existing, duplicate: true };
  }

  const created: LocalWatchlistItem = {
    id: crypto.randomUUID(),
    user_id: LOCAL_TEST_USER.id,
    movie_id: input.movie_id,
    movie_title: input.movie_title,
    poster_path: input.poster_path,
    release_year: input.release_year,
    vote_average: input.vote_average,
    created_at: new Date().toISOString(),
  };

  await writeLocalWatchlist([created, ...items]);
  return { item: created, duplicate: false };
}

export async function updateLocalWatchlistItem(
  id: string,
  updates: Partial<
    Pick<
      LocalWatchlistItem,
      "movie_title" | "release_year" | "vote_average" | "movie_id"
    >
  >,
): Promise<LocalWatchlistItem | null> {
  const items = await readLocalWatchlist();
  const index = items.findIndex((row) => row.id === id);
  if (index === -1) return null;

  const updated: LocalWatchlistItem = {
    ...items[index],
    ...updates,
  };
  items[index] = updated;
  await writeLocalWatchlist(items);
  return updated;
}

export async function deleteLocalWatchlistItem(params: {
  id?: string | null;
  movieId?: number | null;
}): Promise<number> {
  const items = await readLocalWatchlist();
  const next = items.filter((row) => {
    if (params.id) return row.id !== params.id;
    if (params.movieId) return row.movie_id !== params.movieId;
    return true;
  });

  const removed = items.length - next.length;
  if (removed > 0) {
    await writeLocalWatchlist(next);
  }
  return removed;
}
