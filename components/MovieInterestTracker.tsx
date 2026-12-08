"use client";

import { useEffect } from "react";
import { trackMovieInterest } from "@/lib/interest-tracker";

interface MovieInterestTrackerProps {
  movieId: number;
  title: string;
  genres?: { id: number; name: string }[];
}

export function MovieInterestTracker({
  movieId,
  title,
  genres = [],
}: MovieInterestTrackerProps) {
  useEffect(() => {
    trackMovieInterest({
      movieId,
      title,
      genres,
      eventType: "movie_view",
    });
  }, [movieId, title, genres]);

  return null;
}
