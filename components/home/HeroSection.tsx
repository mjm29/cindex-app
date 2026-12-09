/**
 * Author: Marc Millare
 * Date: last edited Dec. 8, 2026
 *
 * Description:
 * Renders a hero banner at the top of the home page featuring rotating
 * movie backdrop images, directional gradient on top of it for text readability,
 * as well as navigation buttons to the browse section and
 * watchlist section (redirects to login if not signed in).
 *
 * 1. Slide Filtering and State: Filters the incoming movies array to entries that
 *    have a valid backdrop_path (a relative path string from tmdb api thats meant
 *    for wide horizontal banners) and tracks the active slide in activeIndex.
 * 2. Auto-Rotation Timer: When more than one image exists in the featured movies,
 *    a useEffect interval advances activeIndex every 7 seconds and cleans up the
 *    timer on unmount or dependency changes.
 * 3. Layered Visuals and Controls: Stacks full-width backdrop images
 *    with bottom-to-top and left-to-right gradient overlays,
 *    anchoring the headline, browse/watchlist links, and clickable slide
 *    indicator dots in the bottom-left content container.
 *
 */
"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Bookmark, Compass, Sparkles, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getTmdbImageUrl, type TmdbMovie } from "@/lib/tmdb";

interface HeroSectionProps {
  movies: TmdbMovie[];
  intervalMs?: number;
}

export function HeroSection({ movies, intervalMs = 7000 }: HeroSectionProps) {
  const slides = movies.filter((m) => Boolean(m.backdrop_path));
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (slides.length <= 1) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [slides.length, intervalMs]);

  const current = slides[activeIndex] ?? slides[0];

  return (
    <section className="relative flex min-h-132 w-full flex-col justify-end overflow-hidden border-b border-white/10 lg:min-h-160">
      {/*rotating backdrop images */}
      <div className="pointer-events-none absolute inset-0 w-full">
        {slides.map((movie, idx) => {
          const url = getTmdbImageUrl(movie.backdrop_path, "original");
          if (!url) return null;
          const isActive = idx === activeIndex;

          return (
            <Image
              key={movie.id}
              src={url}
              alt={movie.title}
              fill
              sizes="100vw"
              priority={idx === 0}
              className={`object-cover object-top transition-opacity duration-700 ease-in-out ${
                isActive ? "opacity-55" : "opacity-0"
              }`}
            />
          );
        })}
      </div>

      {/* Gradient overlays for text readability over backdrop */}
      <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-neutral-950 via-neutral-950/35 to-transparent" />
      <div className="pointer-events-none absolute inset-0 bg-linear-to-r from-neutral-950/90 via-neutral-950/25 to-transparent" />

      {/* hero details anchored to bottom-left */}
      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 pt-28 pb-8 sm:px-6 sm:pb-10">
        <div className="max-w-2xl space-y-4">
          <Badge
            variant="secondary"
            className="gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-neutral-200 backdrop-blur-md"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            Your personal cinema index
          </Badge>

          <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Discover films worth watching. Save what’s next.
          </h1>

          <p className="text-sm leading-relaxed text-neutral-300 sm:text-base">
            Browse real-time trending releases, filter by genre and rating, and
            keep a synced watchlist in one clean space.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/browse"
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-neutral-950 transition hover:bg-neutral-200"
            >
              <Compass className="h-4 w-4" />
              Browse Catalog
            </Link>

            <Link
              href="/watchlist"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-medium text-white backdrop-blur-md transition hover:bg-white/15 hover:text-white"
            >
              <Bookmark className="h-4 w-4" />
              My Watchlist
            </Link>
          </div>

          {current && (
            <div className="flex flex-wrap items-center gap-3 pt-4 text-xs text-neutral-400">
              <span>
                Featured backdrop:{" "}
                <Link
                  href={`/movie/${current.id}`}
                  className="font-medium text-neutral-200 underline-offset-4 hover:underline"
                >
                  {current.title}
                </Link>{" "}
                ({current.release_date?.slice(0, 4) ?? "TBA"}) ·{" "}
                <span className="inline-flex items-center gap-1 text-amber-400">
                  <Star className="h-3 w-3 fill-amber-400" />
                  {current.vote_average > 0
                    ? current.vote_average.toFixed(1)
                    : "NR"}
                </span>
              </span>

              {slides.length > 1 && (
                <div className="flex items-center gap-1.5">
                  {slides.map((movie, idx) => (
                    <button
                      key={movie.id}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === activeIndex
                          ? "w-4 bg-white"
                          : "w-1.5 bg-white/30 hover:bg-white/60"
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
