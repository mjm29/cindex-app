import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("movies")
    .select(
      "id, tmdb_id, title, release_year, poster_path, vote_average, created_at",
    )
    .order("id", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ movies: data ?? [] }, { status: 200 });
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const releaseYear =
    body?.release_year === null ||
    body?.release_year === "" ||
    body?.release_year === undefined
      ? null
      : Number(body.release_year);
  const tmdbId =
    body?.tmdb_id === null ||
    body?.tmdb_id === "" ||
    body?.tmdb_id === undefined
      ? null
      : Number(body.tmdb_id);

  if (!title) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  if (
    releaseYear !== null &&
    (!Number.isInteger(releaseYear) || releaseYear < 1870 || releaseYear > 2100)
  ) {
    return NextResponse.json(
      { error: "Invalid release year" },
      { status: 400 },
    );
  }

  const { data, error } = await supabase
    .from("movies")
    .insert({
      title,
      release_year: releaseYear,
      tmdb_id: tmdbId && Number.isInteger(tmdbId) ? tmdbId : null,
      poster_path:
        typeof body?.poster_path === "string" ? body.poster_path : null,
      vote_average:
        typeof body?.vote_average === "number" ? body.vote_average : null,
      created_by: user.id,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ movie: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const id = Number(body?.id);

  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json(
      { error: "Valid movie id is required" },
      { status: 400 },
    );
  }

  const updates: Record<string, unknown> = {};

  if (typeof body?.title === "string") {
    const trimmed = body.title.trim();
    if (!trimmed) {
      return NextResponse.json(
        { error: "Title cannot be empty" },
        { status: 400 },
      );
    }
    updates.title = trimmed;
  }

  if (body?.release_year === null || body?.release_year === "") {
    updates.release_year = null;
  } else if (body?.release_year !== undefined) {
    const parsedYear = Number(body.release_year);
    if (
      !Number.isInteger(parsedYear) ||
      parsedYear < 1870 ||
      parsedYear > 2100
    ) {
      return NextResponse.json(
        { error: "Invalid release year" },
        { status: 400 },
      );
    }
    updates.release_year = parsedYear;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "Provide title and/or release_year to update" },
      { status: 400 },
    );
  }

  const { data, error } = await supabase
    .from("movies")
    .update(updates)
    .eq("id", id)
    .select();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Non-admins get 0 rows back from RLS
  if (!data || data.length === 0) {
    return NextResponse.json(
      { error: "Forbidden: admin access required" },
      { status: 403 },
    );
  }

  return NextResponse.json({ movie: data[0] }, { status: 200 });
}

export async function DELETE(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = Number(searchParams.get("id"));

  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json(
      { error: "Valid movie id is required" },
      { status: 400 },
    );
  }

  const { data, error } = await supabase
    .from("movies")
    .delete()
    .eq("id", id)
    .select();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!data || data.length === 0) {
    return NextResponse.json(
      { error: "Forbidden: admin access required" },
      { status: 403 },
    );
  }

  return NextResponse.json({ deleted: true, id }, { status: 200 });
}
