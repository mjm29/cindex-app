/**
 * Authors: Alexandru Josu, Marc Millare
 * Date: last edited Dec. 8, 2026
 *
 * Description: Movie detail page (/movie/[id]) that fetches comprehensive
 * details from TMDB, checks the current user's watchlist status, and displays
 * hero artwork, release availability, streaming/rental/purchase providers,
 * trailer playback, cast/crew credits, and related recommendations.
 *
 * 1. TMDB Detail Fetching: Validates the route id parameter and queries
 *    /3/movie/{id} in fetchMovieDetail() with append_to_response for videos,
 *    credits, recommendations, release_dates, and watch/providers (triggering
 *    notFound() on missing or invalid IDs).
 * 2. Auth and Watchlist State Check: Resolves the active Supabase user (or local
 *    test user fallback) and checks the watchlists table or local store to pass
 *    isLoggedIn and initialSaved into WatchlistButton, while mounting
 *    MovieInterestTracker to record a movie_view signal. If user is not logged in,
 *    they are sent to the login page.
 * 3. Data Shaping and Section Rendering: Extracts the primary YouTube trailer,
 *    US certification, theatrical/digital release window, deduplicated US watch
 *    providers, top cast/crew, and up to 5 related titles, rendering them across
 *    the hero banner, overview/provider panels, trailer embed(iframe), and MovieCard grid.
 */
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  Clock,
  ExternalLink,
  Film,
  Globe,
  Play,
  Star,
  Ticket,
  Tv,
  User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { MovieCard } from "@/components/MovieCard";
import { MovieInterestTracker } from "@/components/MovieInterestTracker";
import { WatchlistButton } from "@/components/WatchlistButton";
import { getLocalTestUser } from "@/lib/local-test-auth";
import { hasLocalWatchlistMovie } from "@/lib/local-watchlist-store";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getTmdbImageUrl, type TmdbMovie } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

interface TmdbVideo {
  id: string;
  key: string;
  name: string;
  site: string;
  type: string;
  official?: boolean;
}

interface TmdbCastMember {
  id: number;
  name: string;
  character?: string;
  profile_path?: string | null;
}

interface TmdbCrewMember {
  id: number;
  name: string;
  job?: string;
}

interface TmdbReleaseDateItem {
  certification?: string;
  release_date?: string;
  type?: number; // 1=Premiere, 2=Theatrical (limited), 3=Theatrical, 4=Digital, 5=Physical, 6=TV
}

interface TmdbReleaseDateEntry {
  iso_3166_1: string;
  release_dates?: TmdbReleaseDateItem[];
}

interface TmdbWatchProvider {
  provider_id: number;
  provider_name: string;
  logo_path?: string | null;
}

interface TmdbWatchProviderRegion {
  link?: string;
  flatrate?: TmdbWatchProvider[];
  free?: TmdbWatchProvider[];
  ads?: TmdbWatchProvider[];
  rent?: TmdbWatchProvider[];
  buy?: TmdbWatchProvider[];
}

interface TmdbMovieDetail {
  id: number;
  title: string;
  tagline?: string | null;
  overview?: string | null;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string | null;
  runtime?: number | null;
  vote_average?: number | null;
  vote_count?: number | null;
  status?: string | null;
  original_language?: string | null;
  budget?: number | null;
  revenue?: number | null;
  genres?: { id: number; name: string }[];
  production_companies?: { id: number; name: string }[];
  videos?: { results?: TmdbVideo[] };
  credits?: {
    cast?: TmdbCastMember[];
    crew?: TmdbCrewMember[];
  };
  recommendations?: { results?: TmdbMovie[] };
  release_dates?: { results?: TmdbReleaseDateEntry[] };
  "watch/providers"?: {
    results?: Record<string, TmdbWatchProviderRegion>;
  };
}

function pickYouTubeTrailer(videos: TmdbVideo[] = []): TmdbVideo | null {
  const youtubeVideos = videos.filter(
    (v) => v.site === "YouTube" && Boolean(v.key),
  );
  if (youtubeVideos.length === 0) return null;

  return (
    youtubeVideos.find((v) => v.type === "Trailer" && v.official) ??
    youtubeVideos.find((v) => v.type === "Trailer") ??
    youtubeVideos.find((v) => v.type === "Teaser") ??
    youtubeVideos[0]
  );
}

function pickUsCertification(
  entries: TmdbReleaseDateEntry[] = [],
): string | null {
  const us = entries.find((entry) => entry.iso_3166_1 === "US");
  const cert = us?.release_dates?.find(
    (r) => r.certification && r.certification.trim() !== "",
  )?.certification;
  return cert?.trim() || null;
}

function formatRuntime(minutes: number | null | undefined): string | null {
  if (typeof minutes !== "number" || minutes <= 0) return null;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

function formatCurrency(amount: number | null | undefined): string | null {
  if (typeof amount !== "number" || amount <= 0) return null;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatReleaseDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "TBA";
  const normalized = dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getReleaseAvailability(
  movie: TmdbMovieDetail,
): { label: string; isUpcoming: boolean } | null {
  const usDates =
    movie.release_dates?.results?.find((r) => r.iso_3166_1 === "US")
      ?.release_dates ?? [];

  const now = new Date();
  const theatricalEntry =
    usDates.find((d) => d.type === 3 && d.release_date) ??
    usDates.find((d) => d.type === 2 && d.release_date);
  const digitalEntry = usDates.find((d) => d.type === 4 && d.release_date);

  const theatricalDateStr =
    theatricalEntry?.release_date ?? movie.release_date ?? null;

  if (theatricalDateStr) {
    const tDate = new Date(
      theatricalDateStr.includes("T")
        ? theatricalDateStr
        : `${theatricalDateStr}T00:00:00`,
    );
    if (!Number.isNaN(tDate.getTime())) {
      if (tDate.getTime() > now.getTime()) {
        return {
          label: `In theaters starting ${formatReleaseDate(theatricalDateStr)}`,
          isUpcoming: true,
        };
      }

      const daysSinceRelease =
        (now.getTime() - tDate.getTime()) / (1000 * 60 * 60 * 24);
      if (daysSinceRelease <= 75) {
        return {
          label: `Now playing in theaters (released ${formatReleaseDate(theatricalDateStr)})`,
          isUpcoming: false,
        };
      }
    }
  }

  if (digitalEntry?.release_date) {
    const dDate = new Date(digitalEntry.release_date);
    if (!Number.isNaN(dDate.getTime()) && dDate.getTime() > now.getTime()) {
      return {
        label: `Digital release starting ${formatReleaseDate(digitalEntry.release_date)}`,
        isUpcoming: true,
      };
    }
  }

  return null;
}

function dedupeProviders(
  providers: (TmdbWatchProvider | undefined)[],
): TmdbWatchProvider[] {
  const map = new Map<number, TmdbWatchProvider>();
  for (const p of providers) {
    if (p && !map.has(p.provider_id)) {
      map.set(p.provider_id, p);
    }
  }
  return Array.from(map.values());
}

async function fetchMovieDetail(id: string): Promise<TmdbMovieDetail | null> {
  if (!/^\d+$/.test(id)) return null;

  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  const apiKey = process.env.TMDB_API_KEY;
  const url = new URL(`https://api.themoviedb.org/3/movie/${id}`);
  url.searchParams.set(
    "append_to_response",
    "videos,credits,recommendations,release_dates,watch/providers",
  );
  url.searchParams.set("language", "en-US");

  if (!token && apiKey) {
    url.searchParams.set("api_key", apiKey);
  }

  const headers: HeadersInit = token
    ? { Authorization: `Bearer ${token}`, accept: "application/json" }
    : { accept: "application/json" };

  const res = await fetch(url.toString(), {
    headers,
    next: { revalidate: 3600 },
  });

  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Failed to fetch movie details (${res.status})`);
  }

  return (await res.json()) as TmdbMovieDetail;
}

export default async function MovieDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const movie = await fetchMovieDetail(id);

  if (!movie) {
    notFound();
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const localUser = user ? null : await getLocalTestUser();
  const isLoggedIn = Boolean(user || localUser);

  let initialSaved = false;
  if (user) {
    const { data: existingItem } = await supabase
      .from("watchlists")
      .select("id")
      .eq("user_id", user.id)
      .eq("movie_id", movie.id)
      .maybeSingle();

    initialSaved = Boolean(existingItem);
  } else if (localUser) {
    initialSaved = await hasLocalWatchlistMovie(movie.id);
  }

  const trailer = pickYouTubeTrailer(movie.videos?.results);
  const certification = pickUsCertification(movie.release_dates?.results);
  const backdropUrl = getTmdbImageUrl(movie.backdrop_path ?? null, "original");
  const posterUrl = getTmdbImageUrl(movie.poster_path ?? null, "w500");

  const directors = Array.from(
    new Set(
      (movie.credits?.crew ?? [])
        .filter((person) => person.job === "Director")
        .map((person) => person.name),
    ),
  );
  const writers = Array.from(
    new Set(
      (movie.credits?.crew ?? [])
        .filter(
          (person) =>
            person.job === "Screenplay" ||
            person.job === "Writer" ||
            person.job === "Story",
        )
        .map((person) => person.name),
    ),
  ).slice(0, 3);

  const topCast = (movie.credits?.cast ?? []).slice(0, 8);
  const recommendations = (movie.recommendations?.results ?? [])
    .filter((rec) => Boolean(rec.poster_path))
    .slice(0, 5);

  const year = movie.release_date?.slice(0, 4) || "TBA";
  const runtimeLabel = formatRuntime(movie.runtime);
  const budgetLabel = formatCurrency(movie.budget);
  const revenueLabel = formatCurrency(movie.revenue);
  const rating =
    typeof movie.vote_average === "number" && movie.vote_average > 0
      ? movie.vote_average.toFixed(1)
      : "NR";

  const studios = (movie.production_companies ?? [])
    .slice(0, 3)
    .map((c) => c.name);

  const usWatch = movie["watch/providers"]?.results?.US;
  const streamProviders = dedupeProviders([
    ...(usWatch?.flatrate ?? []),
    ...(usWatch?.free ?? []),
    ...(usWatch?.ads ?? []),
  ]);
  const rentProviders = dedupeProviders(usWatch?.rent ?? []);
  const buyProviders = dedupeProviders(usWatch?.buy ?? []);
  const releaseAvailability = getReleaseAvailability(movie);
  const hasAnyProviders =
    streamProviders.length > 0 ||
    rentProviders.length > 0 ||
    buyProviders.length > 0;

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <MovieInterestTracker
        movieId={movie.id}
        title={movie.title}
        genres={movie.genres}
      />
      {/* Top Hero Banner */}
      <section className="relative overflow-hidden border-b border-white/10">
        {backdropUrl && (
          <img
            src={backdropUrl}
            alt={movie.title}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-35"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-zinc-950 via-zinc-950/75 to-zinc-950/50" />
        <div className="pointer-events-none absolute inset-0 bg-linear-to-r from-zinc-950/90 via-zinc-950/40 to-transparent" />

        <div className="relative z-10 mx-auto max-w-6xl px-4 pt-24 pb-12 sm:px-6">
          <Link
            href="/browse"
            className="mb-6 inline-flex items-center gap-1.5 text-sm text-zinc-300 transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Browse
          </Link>

          <div className="grid gap-8 md:grid-cols-[240px_1fr] md:items-end">
            {posterUrl ? (
              <img
                src={posterUrl}
                alt={movie.title}
                className="w-48 rounded-2xl border border-white/15 shadow-2xl md:w-full"
              />
            ) : (
              <div className="flex aspect-2/3 w-48 items-center justify-center rounded-2xl border border-white/10 bg-zinc-900 text-xs text-zinc-500 md:w-full">
                No Poster
              </div>
            )}

            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {certification && (
                  <span className="rounded-md border border-white/25 bg-white/10 px-2 py-0.5 text-xs font-semibold tracking-wide text-white">
                    {certification}
                  </span>
                )}
                {(movie.genres ?? []).map((genre) => (
                  <Badge
                    key={genre.id}
                    variant="secondary"
                    className="rounded-full border border-white/15 bg-white/10 text-xs text-zinc-200"
                  >
                    {genre.name}
                  </Badge>
                ))}
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
                {movie.title}
              </h1>

              {movie.tagline && (
                <p className="text-base italic text-zinc-300">
                  “{movie.tagline}”
                </p>
              )}

              <div className="flex flex-wrap items-center gap-4 text-sm text-zinc-300">
                <span className="inline-flex items-center gap-1 font-semibold text-amber-400">
                  <Star className="h-4 w-4 fill-amber-400" />
                  {rating}
                  {typeof movie.vote_count === "number" &&
                    movie.vote_count > 0 && (
                      <span className="text-xs font-normal text-zinc-400">
                        ({movie.vote_count.toLocaleString()} votes)
                      </span>
                    )}
                </span>

                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-zinc-400" />
                  {year}
                </span>

                {runtimeLabel && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-zinc-400" />
                    {runtimeLabel}
                  </span>
                )}

                {movie.original_language && (
                  <span className="inline-flex items-center gap-1.5 uppercase">
                    <Globe className="h-4 w-4 text-zinc-400" />
                    {movie.original_language}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <WatchlistButton
                  movieId={movie.id}
                  title={movie.title}
                  posterPath={movie.poster_path ?? null}
                  voteAverage={movie.vote_average ?? null}
                  releaseDate={movie.release_date ?? null}
                  genres={movie.genres}
                  initialSaved={initialSaved}
                  isLoggedIn={isLoggedIn}
                />

                {trailer && (
                  <a
                    href="#trailer"
                    className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
                  >
                    <Play className="h-4 w-4 fill-white" />
                    Watch Trailer
                  </a>
                )}

                {isLoggedIn && (
                  <Link
                    href="/watchlist"
                    className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-zinc-900/80 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:border-white/25 hover:text-white"
                  >
                    <Bookmark className="h-4 w-4" />
                    My Watchlist
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content: Overview, Details & Trailer */}
      <section className="mx-auto max-w-6xl space-y-12 px-4 py-10 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.15fr]">
          <div className="space-y-6">
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-white">Overview</h2>
              <p className="text-sm leading-relaxed text-zinc-300">
                {movie.overview || "No synopsis available for this title."}
              </p>
            </div>

            {/* Where to Watch & Theatrical Release Info */}
            <div className="space-y-4 rounded-2xl border border-white/10 bg-zinc-900/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 text-base font-semibold text-white">
                  <Tv className="h-4 w-4 text-blue-400" />
                  Where to Watch (US)
                </h2>
                {usWatch?.link && (
                  <a
                    href={usWatch.link}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 transition hover:text-blue-300"
                  >
                    JustWatch / TMDB
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              {releaseAvailability && (
                <div
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
                    releaseAvailability.isUpcoming
                      ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
                      : "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                  }`}
                >
                  <Ticket className="h-3.5 w-3.5 shrink-0" />
                  {releaseAvailability.label}
                </div>
              )}

              {hasAnyProviders ? (
                <div className="space-y-3">
                  {streamProviders.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                        Stream
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {streamProviders.map((provider) => {
                          const logoUrl = provider.logo_path
                            ? `https://image.tmdb.org/t/p/w92${provider.logo_path}`
                            : null;
                          return (
                            <span
                              key={provider.provider_id}
                              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-zinc-950/80 px-2.5 py-1.5 text-xs font-medium text-zinc-100"
                            >
                              {logoUrl && (
                                <img
                                  src={logoUrl}
                                  alt={provider.provider_name}
                                  className="h-5 w-5 rounded"
                                />
                              )}
                              {provider.provider_name}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {rentProviders.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                        Rent
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {rentProviders.slice(0, 6).map((provider) => {
                          const logoUrl = provider.logo_path
                            ? `https://image.tmdb.org/t/p/w92${provider.logo_path}`
                            : null;
                          return (
                            <span
                              key={provider.provider_id}
                              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-zinc-950/80 px-2.5 py-1.5 text-xs font-medium text-zinc-300"
                            >
                              {logoUrl && (
                                <img
                                  src={logoUrl}
                                  alt={provider.provider_name}
                                  className="h-5 w-5 rounded"
                                />
                              )}
                              {provider.provider_name}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {buyProviders.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                        Buy
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {buyProviders.slice(0, 6).map((provider) => {
                          const logoUrl = provider.logo_path
                            ? `https://image.tmdb.org/t/p/w92${provider.logo_path}`
                            : null;
                          return (
                            <span
                              key={provider.provider_id}
                              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-zinc-950/80 px-2.5 py-1.5 text-xs font-medium text-zinc-300"
                            >
                              {logoUrl && (
                                <img
                                  src={logoUrl}
                                  alt={provider.provider_name}
                                  className="h-5 w-5 rounded"
                                />
                              )}
                              {provider.provider_name}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                !releaseAvailability && (
                  <p className="text-xs text-zinc-400">
                    No US streaming, rental, or purchase providers listed yet.
                  </p>
                )
              )}
            </div>

            {/* Credits & Production Facts */}
            <dl className="grid grid-cols-2 gap-4 rounded-2xl border border-white/10 bg-zinc-900/60 p-4 text-sm">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                  Release Date
                </dt>
                <dd className="mt-1 text-zinc-200">
                  {formatReleaseDate(movie.release_date)}
                </dd>
              </div>

              {movie.status && (
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                    Status
                  </dt>
                  <dd className="mt-1 text-zinc-200">{movie.status}</dd>
                </div>
              )}

              {directors.length > 0 && (
                <div className="col-span-2 sm:col-span-1">
                  <dt className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                    {directors.length > 1 ? "Directors" : "Director"}
                  </dt>
                  <dd className="mt-1 text-zinc-200">{directors.join(", ")}</dd>
                </div>
              )}

              {writers.length > 0 && (
                <div className="col-span-2 sm:col-span-1">
                  <dt className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                    Writing
                  </dt>
                  <dd className="mt-1 text-zinc-200">{writers.join(", ")}</dd>
                </div>
              )}

              {budgetLabel && (
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                    Budget
                  </dt>
                  <dd className="mt-1 text-zinc-200">{budgetLabel}</dd>
                </div>
              )}

              {revenueLabel && (
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                    Box Office
                  </dt>
                  <dd className="mt-1 text-zinc-200">{revenueLabel}</dd>
                </div>
              )}

              {studios.length > 0 && (
                <div className="col-span-2">
                  <dt className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                    Production
                  </dt>
                  <dd className="mt-1 text-zinc-300">{studios.join(" · ")}</dd>
                </div>
              )}
            </dl>
          </div>

          {/* Trailer */}
          <div id="trailer" className="scroll-mt-24 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="inline-flex items-center gap-2 text-lg font-semibold text-white">
                <Film className="h-4 w-4 text-amber-400" />
                {trailer ? trailer.name : "Trailer"}
              </h2>
            </div>

            {trailer ? (
              <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-zinc-900 shadow-xl">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${trailer.key}`}
                  title={trailer.name}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              </div>
            ) : (
              <div className="flex aspect-video w-full items-center justify-center rounded-2xl border border-white/10 bg-zinc-900/70 p-6 text-center text-sm text-zinc-400">
                No YouTube trailer available for this movie.
              </div>
            )}
          </div>
        </div>

        {/* Top Billed Cast */}
        {topCast.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold text-white">Top Cast</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-4">
              {topCast.map((actor) => {
                const avatarUrl = getTmdbImageUrl(
                  actor.profile_path ?? null,
                  "w342",
                );
                return (
                  <div
                    key={actor.id}
                    className="flex items-center gap-3 rounded-xl border border-white/10 bg-zinc-900/60 p-2.5"
                  >
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={actor.name}
                        className="h-14 w-14 shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-zinc-500">
                        <User className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">
                        {actor.name}
                      </p>
                      {actor.character && (
                        <p className="truncate text-xs text-zinc-400">
                          {actor.character}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* More Like This */}
        {recommendations.length > 0 && (
          <div className="space-y-4 border-t border-white/10 pt-8">
            <h2 className="text-xl font-semibold text-white">More Like This</h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
              {recommendations.map((rec) => (
                <MovieCard key={rec.id} movie={rec} />
              ))}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
