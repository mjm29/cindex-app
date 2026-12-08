import { NextResponse } from "next/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;

  if (!/^\d+$/.test(id)) {
    return NextResponse.json({ error: "Invalid movie ID" }, { status: 400 });
  }

  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  const apiKey = process.env.TMDB_API_KEY;
  const url = new URL(`https://api.themoviedb.org/3/movie/${id}`);
  url.searchParams.set(
    "append_to_response",
    "videos,credits,release_dates,watch/providers",
  );
  url.searchParams.set("language", "en-US");

  if (!token && apiKey) {
    url.searchParams.set("api_key", apiKey);
  }

  const headers: HeadersInit = token
    ? { Authorization: `Bearer ${token}`, accept: "application/json" }
    : { accept: "application/json" };

  try {
    const res = await fetch(url.toString(), {
      headers,
      next: { revalidate: 3600 },
    });

    if (res.status === 404) {
      return NextResponse.json({ error: "Movie not found" }, { status: 404 });
    }

    if (!res.ok) {
      return NextResponse.json(
        { error: "Failed to fetch movie details from TMDB" },
        { status: res.status },
      );
    }

    const data = await res.json();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("[GET /api/movies/[id]] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
