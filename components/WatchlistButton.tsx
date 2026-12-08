"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface WatchlistButtonProps {
  movieId: number;
  title: string;
  posterPath: string | null;
  voteAverage: number | null;
  releaseDate: string | null;
  initialSaved: boolean;
  isLoggedIn: boolean;
}

export function WatchlistButton({
  movieId,
  title,
  posterPath,
  voteAverage,
  releaseDate,
  initialSaved,
  isLoggedIn,
}: WatchlistButtonProps) {
  const router = useRouter();
  const [saved, setSaved] = useState(initialSaved);
  const [loading, setLoading] = useState(false);

  async function handleToggle() {
    if (!isLoggedIn) {
      router.push(`/login?redirectTo=/movie/${movieId}`);
      return;
    }

    setLoading(true);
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
          console.error("[WatchlistButton] DELETE failed:", err);
          return;
        }

        setSaved(false);
        router.refresh();
      } else {
        const res = await fetch("/api/watchlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            movieId,
            movieTitle: title,
            posterPath,
            voteAverage,
            releaseDate,
          }),
        });

        if (res.status === 401) {
          router.push(`/login?redirectTo=/movie/${movieId}`);
          return;
        }

        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          console.error("[WatchlistButton] POST failed:", err);
          return;
        }

        setSaved(true);
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  }

  return (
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
  );
}
