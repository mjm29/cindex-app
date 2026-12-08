import { NextResponse } from "next/server";
import { getLocalTestUser } from "@/lib/local-test-auth";
import {
  addLocalWatchlistItem,
  deleteLocalWatchlistItem,
  readLocalWatchlist,
  updateLocalWatchlistItem,
} from "@/lib/local-watchlist-store";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function parseReleaseYear(value: unknown): {
  valid: boolean;
  value: string | null;
} {
  if (value === null || value === undefined) {
    return { valid: true, value: null };
  }
  const str = String(value).trim();
  if (!str) {
    return { valid: true, value: null };
  }
  if (/^\d{4}$/.test(str)) {
    const num = Number(str);
    if (num >= 1870 && num <= 2100) {
      return { valid: true, value: str };
    }
    return { valid: false, value: null };
  }
  // Allow extracting YYYY from an ISO release_date like "2024-05-12"
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return { valid: true, value: str.slice(0, 4) };
  }
  return { valid: false, value: null };
}

function parseVoteAverage(value: unknown): {
  valid: boolean;
  value: number | null;
} {
  if (value === null || value === undefined || value === "") {
    return { valid: true, value: null };
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0 || num > 10) {
    return { valid: false, value: null };
  }
  return { valid: true, value: Number(num.toFixed(1)) };
}

export async function GET() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const localUser = await getLocalTestUser();
    if (!localUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const items = await readLocalWatchlist();
    return NextResponse.json({ items }, { status: 200 });
  }

  const { data, error } = await supabase
    .from("watchlists")
    .select(
      "id, user_id, movie_id, movie_title, poster_path, release_year, vote_average, created_at",
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ items: data ?? [] }, { status: 200 });
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const localUser = user ? null : await getLocalTestUser();
  if (!user && !localUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: "Invalid request payload" },
      { status: 400 },
    );
  }

  const rawTitle = body.movie_title ?? body.movieTitle;
  const movieTitle = typeof rawTitle === "string" ? rawTitle.trim() : "";
  if (!movieTitle) {
    return NextResponse.json(
      { error: "Movie title is required" },
      { status: 400 },
    );
  }

  const rawMovieId = body.movie_id ?? body.movieId;
  let movieId: number;
  if (rawMovieId === null || rawMovieId === undefined || rawMovieId === "") {
    // Generate a safe positive int4 outside typical TMDB ID range for manual entries
    movieId = 900000000 + Math.floor(Math.random() * 100000000);
  } else {
    const parsedId = Number(rawMovieId);
    if (!Number.isInteger(parsedId) || parsedId <= 0 || parsedId > 2147483647) {
      return NextResponse.json(
        { error: "Movie ID must be a positive integer" },
        { status: 400 },
      );
    }
    movieId = parsedId;
  }

  const rawPosterPath = body.poster_path ?? body.posterPath;
  const posterPath =
    typeof rawPosterPath === "string" && rawPosterPath.trim()
      ? rawPosterPath.trim()
      : null;

  const yearParsed = parseReleaseYear(body.release_year ?? body.releaseDate);
  if (!yearParsed.valid) {
    return NextResponse.json(
      { error: "Release year must be a valid 4-digit year (1870–2100)" },
      { status: 400 },
    );
  }

  const voteParsed = parseVoteAverage(body.vote_average ?? body.voteAverage);
  if (!voteParsed.valid) {
    return NextResponse.json(
      { error: "Rating must be a number between 0 and 10" },
      { status: 400 },
    );
  }

  if (localUser) {
    const { item, duplicate } = await addLocalWatchlistItem({
      movie_id: movieId,
      movie_title: movieTitle,
      poster_path: posterPath,
      release_year: yearParsed.value,
      vote_average: voteParsed.value,
    });
    return NextResponse.json(
      { item, ...(duplicate ? { duplicate: true } : {}) },
      { status: duplicate ? 200 : 201 },
    );
  }

  // Prevent duplicate entries for the same user & movie_id
  const { data: existing } = await supabase
    .from("watchlists")
    .select(
      "id, user_id, movie_id, movie_title, poster_path, release_year, vote_average, created_at",
    )
    .eq("user_id", user!.id)
    .eq("movie_id", movieId)
    .maybeSingle();

  if (existing) {
    return NextResponse.json(
      { item: existing, duplicate: true },
      { status: 200 },
    );
  }

  const { data, error } = await supabase
    .from("watchlists")
    .insert({
      user_id: user!.id,
      movie_id: movieId,
      movie_title: movieTitle,
      poster_path: posterPath,
      release_year: yearParsed.value,
      vote_average: voteParsed.value,
    })
    .select(
      "id, user_id, movie_id, movie_title, poster_path, release_year, vote_average, created_at",
    )
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ item: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const localUser = user ? null : await getLocalTestUser();
  if (!user && !localUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id.trim() : "";

  if (!id) {
    return NextResponse.json({ error: "Row id is required" }, { status: 400 });
  }

  const updates: {
    movie_title?: string;
    release_year?: string | null;
    vote_average?: number | null;
    movie_id?: number;
  } = {};

  if (body?.movie_title !== undefined) {
    const trimmed =
      typeof body.movie_title === "string" ? body.movie_title.trim() : "";
    if (!trimmed) {
      return NextResponse.json(
        { error: "Movie title cannot be empty" },
        { status: 400 },
      );
    }
    updates.movie_title = trimmed;
  }

  if (body?.release_year !== undefined) {
    const yearParsed = parseReleaseYear(body.release_year);
    if (!yearParsed.valid) {
      return NextResponse.json(
        { error: "Release year must be a valid 4-digit year (1870–2100)" },
        { status: 400 },
      );
    }
    updates.release_year = yearParsed.value;
  }

  if (body?.vote_average !== undefined) {
    const voteParsed = parseVoteAverage(body.vote_average);
    if (!voteParsed.valid) {
      return NextResponse.json(
        { error: "Rating must be a number between 0 and 10" },
        { status: 400 },
      );
    }
    updates.vote_average = voteParsed.value;
  }

  if (body?.movie_id !== undefined && body.movie_id !== "") {
    const parsedId = Number(body.movie_id);
    if (!Number.isInteger(parsedId) || parsedId <= 0 || parsedId > 2147483647) {
      return NextResponse.json(
        { error: "Movie ID must be a positive integer" },
        { status: 400 },
      );
    }
    updates.movie_id = parsedId;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "No valid fields provided to update" },
      { status: 400 },
    );
  }

  if (localUser) {
    const updated = await updateLocalWatchlistItem(id, updates);
    if (!updated) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }
    return NextResponse.json({ item: updated }, { status: 200 });
  }

  const { data, error } = await supabase
    .from("watchlists")
    .update(updates)
    .eq("id", id)
    .select(
      "id, user_id, movie_id, movie_title, poster_path, release_year, vote_average, created_at",
    );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // RLS returns 0 rows when the user does not have UPDATE permission on this row
  if (!data || data.length === 0) {
    return NextResponse.json(
      {
        error:
          "Update blocked by database permissions (RLS). Make sure your account is an admin or add an UPDATE policy for watchlists.",
      },
      { status: 403 },
    );
  }

  return NextResponse.json({ item: data[0] }, { status: 200 });
}

export async function DELETE(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const localUser = user ? null : await getLocalTestUser();
  if (!user && !localUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const movieId = Number(searchParams.get("movieId"));

  if (localUser) {
    if (!id && (!Number.isInteger(movieId) || movieId <= 0)) {
      return NextResponse.json(
        { error: "Valid id or movieId is required" },
        { status: 400 },
      );
    }
    const count = await deleteLocalWatchlistItem({
      id,
      movieId: Number.isInteger(movieId) && movieId > 0 ? movieId : null,
    });
    if (count === 0) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true, count }, { status: 200 });
  }

  let query = supabase.from("watchlists").delete();

  if (id) {
    query = query.eq("id", id);
  } else if (Number.isInteger(movieId) && movieId > 0) {
    query = query.eq("user_id", user!.id).eq("movie_id", movieId);
  } else {
    return NextResponse.json(
      { error: "Valid id or movieId is required" },
      { status: 400 },
    );
  }

  const { data, error } = await query.select("id");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!data || data.length === 0) {
    return NextResponse.json(
      { error: "Forbidden or item not found" },
      { status: 403 },
    );
  }

  return NextResponse.json(
    { deleted: true, count: data.length },
    { status: 200 },
  );
}
