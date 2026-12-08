import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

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
  const id = typeof body?.id === "string" ? body.id : "";

  if (!id) {
    return NextResponse.json({ error: "Row id is required" }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (typeof body?.movie_title === "string" && body.movie_title.trim()) {
    updates.movie_title = body.movie_title.trim();
  }
  if (
    typeof body?.release_year === "number" &&
    Number.isInteger(body.release_year)
  ) {
    updates.release_year = body.release_year;
  }
  if (typeof body?.vote_average === "number") {
    updates.vote_average = body.vote_average;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "No valid fields provided to update" },
      { status: 400 },
    );
  }

  const { data, error } = await supabase
    .from("watchlists")
    .update(updates)
    .eq("id", id)
    .select();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // RLS returns 0 rows when a non-admin tries to update
  if (!data || data.length === 0) {
    return NextResponse.json(
      { error: "Forbidden or item not found" },
      { status: 403 },
    );
  }

  return NextResponse.json({ item: data[0] }, { status: 200 });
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
  const id = searchParams.get("id");
  const movieId = Number(searchParams.get("movieId"));

  let query = supabase.from("watchlists").delete();

  if (id) {
    // Admin deleting any specific row by UUID
    query = query.eq("id", id);
  } else if (Number.isInteger(movieId) && movieId > 0) {
    // Regular user removing their own movie on /movie/[id] or /watchlist
    query = query.eq("user_id", user.id).eq("movie_id", movieId);
  } else {
    return NextResponse.json(
      { error: "Valid id or movieId is required" },
      { status: 400 },
    );
  }

  const { data, error } = await query.select();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // RLS returns 0 rows when a non-admin tries to delete another user's row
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
