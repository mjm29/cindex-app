"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trackMovieInterest } from "@/lib/interest-tracker";

interface WatchlistButtonProps {
  movieId: number;
  title: string;
  posterPath: string | null;
  voteAverage: number | null;
  releaseDate: string | null;
  genres?: { id: number; name: string }[];
  initialSaved: boolean;
  isLoggedIn: boolean;
}

export function WatchlistButton({
  movieId,
  title,
  posterPath,
  voteAverage,
  releaseDate,
  genres,
  initialSaved,
  isLoggedIn,
}: WatchlistButtonProps) {
  const router = useRouter();
  const [saved, setSaved] = useState(initialSaved);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleToggle() {
    if (!isLoggedIn) {
      router.push(`/login?redirectTo=/movie/${movieId}`);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      if (saved) {
        const res = await fetch(`/api/watchlist?movieId=${movieId}`, {
          method: "DELETE",
        });

        if (res.status === 401) {
          router.push(`/login?redirectTo=/movie/${movieId}`);
          return;
        }

        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          setErrorMsg(err.error || "Could not remove from watchlist.");
          return;
        }

        setSaved(false);
        router.refresh();
      } else {
        const res = await fetch("/api/watchlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            movie_id: movieId,
            movie_title: title,
            poster_path: posterPath,
            vote_average:
              typeof voteAverage === "number" && voteAverage > 0
                ? Number(voteAverage.toFixed(1))
                : null,
            release_year: releaseDate ? releaseDate.slice(0, 4) : null,
          }),
        });

        if (res.status === 401) {
          router.push(`/login?redirectTo=/movie/${movieId}`);
          return;
        }

        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          setErrorMsg(err.error || "Could not add to watchlist.");
          return;
        }

        setSaved(true);
        trackMovieInterest({
          movieId,
          title,
          genres,
          eventType: "watchlist_add",
        });
        router.refresh();
      }
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-start gap-1.5">
      <Button
        type="button"
        variant={saved ? "secondary" : "default"}
        onClick={handleToggle}
        disabled={loading}
        className={`cursor-pointer gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition ${
          saved
            ? "border border-emerald-400/30 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
            : "bg-blue-600 text-white hover:bg-blue-500"
        }`}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : saved ? (
          <Check className="h-4 w-4" />
        ) : (
          <Bookmark className="h-4 w-4" />
        )}
        {saved ? "In Watchlist" : "Add to Watchlist"}
      </Button>

      {errorMsg && (
        <p className="text-xs text-red-400" role="alert">
          {errorMsg}
        </p>
      )}
    </div>
  );
}
