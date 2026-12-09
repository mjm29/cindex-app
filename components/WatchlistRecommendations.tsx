/**
 * Author: Alexandru Josu
 * Date: last edited Dec. 8, 2026
 * Description: Displays personalized or starter movie recommendations built
 * from the user's browsing/click signals and saved watchlist, with quick-add
 * support and interest profile controls.
 *
 * 1. Taste Profile and Recommendation Fetch: Reads the user interest profile via
 *    getUserInterestProfile(), posts top genre scores and seed movies to
 *    /api/recommendations in fetchRecommendations(), and re-runs in useEffect
 *    when fetchRecommendations or watchlistItems.length changes.
 * 2. Quick Watchlist Add and Signal Tracking: Sends POST /api/watchlist in
 *    handleQuickAdd(), records a watchlist_add or card_click event with
 *    trackMovieInterest(), notifies the parent via onAddedToWatchlist(), and
 *    calls router.refresh().
 * 3. Profile Reset and Grid Rendering: Clears stored interest activity via
 *    clearUserInterestProfile() in handleResetInterests(), displays top genres
 *    and seed titles in the summary card, and renders recommendation posters,
 *    match reasons, and add/saved button states in a responsive grid.
 */
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Star,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { WatchlistTableRow } from "@/components/WatchlistTable";
import {
  clearUserInterestProfile,
  getTopGenres,
  getUserInterestProfile,
  trackMovieInterest,
  type GenreAffinity,
} from "@/lib/interest-tracker";
import { getTmdbImageUrl } from "@/lib/tmdb";
import type { RecommendedMovie } from "@/app/api/recommendations/route";

interface SeedMovieSummary {
  id: number;
  title: string;
  fromWatchlist: boolean;
}

interface WatchlistRecommendationsProps {
  watchlistItems: WatchlistTableRow[];
  onAddedToWatchlist: (item: WatchlistTableRow) => void;
}

export function WatchlistRecommendations({
  watchlistItems,
  onAddedToWatchlist,
}: WatchlistRecommendationsProps) {
  const router = useRouter();
  const [recommendations, setRecommendations] = useState<RecommendedMovie[]>(
    [],
  );
  const [topGenres, setTopGenres] = useState<GenreAffinity[]>([]);
  const [seedMovies, setSeedMovies] = useState<SeedMovieSummary[]>([]);
  const [hasPersonalSignals, setHasPersonalSignals] = useState(false);
  const [totalSignals, setTotalSignals] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<number | null>(null);
  const [addedIds, setAddedIds] = useState<Set<number>>(new Set());

  const fetchRecommendations = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    const profile = getUserInterestProfile();
    setTotalSignals(profile.totalSignals);

    try {
      const res = await fetch("/api/recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          genreScores: getTopGenres(profile, 8),
          seedMovies: profile.movies.slice(0, 6).map((m) => ({
            id: m.id,
            title: m.title,
            score: m.score,
          })),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Could not load recommendations.");
        return;
      }

      setRecommendations(data.recommendations ?? []);
      setTopGenres(data.topGenres ?? []);
      setSeedMovies(data.seedMovies ?? []);
      setHasPersonalSignals(Boolean(data.hasPersonalSignals));
    } catch {
      setErrorMsg("Network error while loading recommendations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRecommendations();
  }, [fetchRecommendations, watchlistItems.length]);

  async function handleQuickAdd(movie: RecommendedMovie) {
    setAddingId(movie.id);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movie_id: movie.id,
          movie_title: movie.title,
          poster_path: movie.poster_path,
          release_year: movie.release_date?.slice(0, 4) ?? null,
          vote_average:
            movie.vote_average > 0
              ? Number(movie.vote_average.toFixed(1))
              : null,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Could not add movie to watchlist.");
        return;
      }

      trackMovieInterest({
        movieId: movie.id,
        title: movie.title,
        genreIds: movie.genre_ids,
        eventType: "watchlist_add",
      });

      setAddedIds((prev) => new Set(prev).add(movie.id));
      if (data.item && !data.duplicate) {
        onAddedToWatchlist(data.item);
      }
      router.refresh();
    } catch {
      setErrorMsg("Network error while adding to watchlist.");
    } finally {
      setAddingId(null);
    }
  }

  function handleResetInterests() {
    clearUserInterestProfile();
    setTotalSignals(0);
    fetchRecommendations();
  }

  const savedMovieIds = new Set(watchlistItems.map((i) => i.movie_id));

  return (
    <div className="space-y-6">
      {/* Taste Profile Summary */}
      <div className="rounded-2xl border border-white/10 bg-zinc-900/70 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-400">
              <Sparkles className="h-3.5 w-3.5" />
              Your Taste Profile
            </p>
            <h2 className="text-lg font-semibold text-white">
              {hasPersonalSignals
                ? "Personalized from your browsing, clicks & watchlist"
                : "Starter Picks — browse or save movies to personalize"}
            </h2>
            <p className="text-xs text-zinc-400">
              {totalSignals > 0 || watchlistItems.length > 0
                ? `Tracked ${totalSignals} browse/click ${totalSignals === 1 ? "signal" : "signals"} and ${watchlistItems.length} saved ${watchlistItems.length === 1 ? "movie" : "movies"}.`
                : "Click through movies on Browse or add titles to your watchlist to build your recommendation profile."}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={loading}
              onClick={fetchRecommendations}
              className="cursor-pointer gap-1.5"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>

            {totalSignals > 0 && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={loading}
                onClick={handleResetInterests}
                className="cursor-pointer gap-1.5 text-zinc-400 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Activity
              </Button>
            )}
          </div>
        </div>

        {(topGenres.length > 0 || seedMovies.length > 0) && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
            {topGenres.map((genre) => (
              <Badge
                key={genre.id}
                variant="secondary"
                className="rounded-full border border-blue-500/30 bg-blue-500/15 px-3 py-1 text-xs text-blue-200"
              >
                {genre.name}
              </Badge>
            ))}

            {seedMovies.length > 0 && (
              <span className="text-xs text-zinc-400">
                Seeded from:{" "}
                <span className="text-zinc-200">
                  {seedMovies.map((s) => s.title).join(", ")}
                </span>
              </span>
            )}
          </div>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-200"
        >
          {errorMsg}
        </div>
      )}

      {/* Recommendations Grid */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-zinc-900/50 py-16 text-sm text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
          Gathering recommendations for you...
        </div>
      ) : recommendations.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-10 text-center">
          <p className="text-base font-medium text-white">
            No recommendations available right now
          </p>
          <p className="mt-1 text-sm text-zinc-400">
            Browse a few movies or add some to your watchlist, then refresh.
          </p>
          <Link
            href="/browse"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
          >
            Explore Movies
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {recommendations.map((movie) => {
            const posterUrl = getTmdbImageUrl(movie.poster_path, "w500");
            const year = movie.release_date?.slice(0, 4) || "TBA";
            const rating =
              movie.vote_average > 0 ? movie.vote_average.toFixed(1) : "NR";
            const isAdded =
              addedIds.has(movie.id) || savedMovieIds.has(movie.id);
            const isAdding = addingId === movie.id;

            return (
              <article
                key={movie.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/70 transition hover:border-white/20"
              >
                <Link
                  href={`/movie/${movie.id}`}
                  onClick={() =>
                    trackMovieInterest({
                      movieId: movie.id,
                      title: movie.title,
                      genreIds: movie.genre_ids,
                      eventType: "card_click",
                    })
                  }
                  className="relative aspect-2/3 w-full overflow-hidden bg-zinc-800"
                >
                  {posterUrl ? (
                    <img
                      src={posterUrl}
                      alt={movie.title}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs text-zinc-500">
                      No Poster
                    </div>
                  )}

                  <span className="absolute top-2.5 left-2.5 max-w-[calc(100%-1.25rem)] truncate rounded-full border border-white/15 bg-zinc-950/85 px-2.5 py-0.5 text-[10px] font-medium text-amber-300 backdrop-blur-sm">
                    {movie.reason}
                  </span>
                </Link>

                <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                  <div className="space-y-1">
                    <Link
                      href={`/movie/${movie.id}`}
                      onClick={() =>
                        trackMovieInterest({
                          movieId: movie.id,
                          title: movie.title,
                          genreIds: movie.genre_ids,
                          eventType: "card_click",
                        })
                      }
                      className="line-clamp-1 text-sm font-semibold text-white transition hover:text-blue-400"
                    >
                      {movie.title}
                    </Link>
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                      <span>{year}</span>
                      <span className="inline-flex items-center gap-1 text-amber-400">
                        <Star className="h-3 w-3 fill-amber-400" />
                        {rating}
                      </span>
                    </div>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    disabled={isAdding || isAdded}
                    onClick={() => handleQuickAdd(movie)}
                    className={`w-full cursor-pointer gap-1.5 text-xs font-medium ${
                      isAdded
                        ? "border border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                        : "bg-blue-600 text-white hover:bg-blue-500"
                    }`}
                  >
                    {isAdding ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : isAdded ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    {isAdded ? "In Watchlist" : "Add to Watchlist"}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
