/**
 * Author: Alexandru Josu
 * Date: last edited Dec. 8, 2026
 *
 * Description: Component that records when a user
 * views a movie detail page so genre and title interest signals stay updated.
 *
 * 1. Mount and Dependency Effect: Runs a useEffect hook whenever movieId, title,
 *    or genres changes.
 * 2. Interest Event Dispatch: Calls trackMovieInterest with eventType
 *    "movie_view" along with the movie ID, title, and genres array.
 * 3. No Visual Render: Returns null so it adds no extra DOM nodes or visual
 *    layout impact to the page.
 */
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
