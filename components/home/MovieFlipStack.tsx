"use client";

/**
 * Author: Marc Millare
 * Date: last edited Dec. 8, 2026
 *
 * Description:
 * Renders an interactive stacked deck of the top 5 trending movies.
 * Clicking on the card stack cycles the front card to the back with a GSAP Flip
 * transition and updates the featured movie summary.
 *
 * 1. Deck State and Cycling: Initializes deck with up to 5 movies from movies
 *    (keeping the front-most card at the end of the array). Clicking the stack
 *    runs cycleDeck(), rotating the last item to index 0 so the next card
 *    steps forward.
 * 2. Layered Stack Positioning: Maps each card's index in deck to diagonal
 *    offset and stacking classes in STACK_POSITION_CLASSES (left-20 top-0 z-10
 *    down to left-0 top-20 z-50), creating a stacked effect using tailwind.
 * 3. GSAP Flip Transition: Snapshots all [data-flip-card] bounds via
 *    Flip.getState() right before rotating deck, then animates card movement
 *    and enter/leave transitions in useLayoutEffect with Flip.from().
 *
 * Source:https://codepen.io/GreenSock/pen/Yzdzxem
 */
"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { ArrowUpRight, Flame, Star } from "lucide-react";
import { getTmdbImageUrl, type TmdbMovie } from "@/lib/tmdb";

gsap.registerPlugin(Flip);

interface MovieFlipStackProps {
  movies: TmdbMovie[];
}

const STACK_POSITION_CLASSES = [
  "left-20 top-0 z-10",
  "left-15 top-5 z-20",
  "left-10 top-10 z-30",
  "left-5 top-15 z-40",
  "left-0 top-20 z-50",
] as const;

export function MovieFlipStack({ movies }: MovieFlipStackProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const flipStateRef = useRef<Flip.FlipState | null>(null);

  const [deck, setDeck] = useState<TmdbMovie[]>(() => movies.slice(0, 5));

  useEffect(() => {
    setDeck(movies.slice(0, 5));
  }, [movies]);

  const cycleDeck = () => {
    if (deck.length <= 1) return;
    const el = containerRef.current;
    if (el) {
      const targets = el.querySelectorAll<HTMLElement>("[data-flip-card]");
      if (targets.length > 0) {
        flipStateRef.current = Flip.getState(targets);
      }
    }

    setDeck((prev) => {
      if (prev.length <= 1) return prev;
      const last = prev[prev.length - 1];
      return [last, ...prev.slice(0, -1)];
    });
  };

  useLayoutEffect(() => {
    const state = flipStateRef.current;
    const el = containerRef.current;
    if (!state || !el) return;

    flipStateRef.current = null;

    const ctx = gsap.context(() => {
      Flip.from(state, {
        duration: 0.45,
        ease: "sine.inOut",
        absolute: true,
        onEnter: (elements) =>
          gsap.from(elements, {
            duration: 0.3,
            yPercent: 20,
            opacity: 0,
            ease: "expo.out",
          }),
        onLeave: (elements) =>
          gsap.to(elements, {
            duration: 0.3,
            yPercent: 5,
            xPercent: -5,
            transformOrigin: "bottom left",
            opacity: 0,
            ease: "expo.out",
          }),
      });
    }, el);

    return () => ctx.revert();
  }, [deck]);

  if (deck.length === 0) return null;

  const frontMovie = deck[deck.length - 1];
  const frontRank = movies.findIndex((m) => m.id === frontMovie.id) + 1;

  // Use the landscape backdrop for the section bg so it differs from the movie card img
  const sectionBackdropUrl =
    getTmdbImageUrl(frontMovie.backdrop_path, "original") ??
    getTmdbImageUrl(frontMovie.poster_path, "w780");

  return (
    <section className="relative overflow-hidden border-t border-white/10">
      {sectionBackdropUrl && (
        <Image
          key={frontMovie.id}
          src={sectionBackdropUrl}
          alt={`${frontMovie.title} backdrop`}
          fill
          sizes="100vw"
          className="object-cover object-center opacity-25 blur-[2px] transition-opacity duration-500"
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-linear-to-b from-neutral-950 via-neutral-950/75 to-neutral-950" />
      <div className="pointer-events-none absolute inset-0 bg-linear-to-r from-neutral-950/90 via-neutral-950/55 to-neutral-950/90" />

      <div className="relative mx-auto max-w-6xl px-6 py-16">
        <div className="flex flex-nowrap items-center justify-between gap-6 lg:gap-10">
          <div className="min-w-0 flex-1 space-y-4">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-amber-400 backdrop-blur-md">
              <Flame className="h-3.5 w-3.5" />
              Top 5 Trending
            </div>

            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Flip Through What’s Trending Now
            </h2>

            {frontMovie && (
              <div className="min-w-0 space-y-1.5 rounded-2xl border border-white/10 bg-neutral-950/75 p-4 backdrop-blur-md">
                <p className="text-[11px] font-semibold tracking-wider text-amber-400 uppercase">
                  #{frontRank > 0 ? frontRank : 1} In Trending
                </p>
                <p className="truncate text-lg font-bold text-white">
                  {frontMovie.title}
                </p>
                <p className="text-xs text-neutral-400">
                  {frontMovie.release_date?.slice(0, 4) || "TBA"}
                  {frontMovie.vote_average > 0 &&
                    ` · ★ ${frontMovie.vote_average.toFixed(1)}`}
                </p>
                {frontMovie.overview && (
                  <p className="line-clamp-3 pt-1 text-xs leading-relaxed text-neutral-300">
                    {frontMovie.overview}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {frontMovie && (
                <Link
                  href={`/movie/${frontMovie.id}`}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-4 py-2 text-xs font-semibold text-neutral-950 transition hover:bg-neutral-200"
                >
                  View Details
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              )}

              <Link
                href="/browse"
                className="text-xs font-medium text-neutral-300 underline-offset-4 transition hover:text-white hover:underline"
              >
                Browse all →
              </Link>
            </div>
          </div>

          {/* movie card stack */}
          <div className="flex shrink-0 justify-center pr-6 sm:pr-12 lg:pr-16">
            <div
              ref={containerRef}
              onClick={cycleDeck}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  cycleDeck();
                }
              }}
              className="relative h-107.5 w-65 cursor-pointer perspective-[900px] select-none sm:w-77.5"
            >
              {deck.map((movie, index) => {
                const stackClass =
                  STACK_POSITION_CLASSES[
                    Math.max(
                      0,
                      STACK_POSITION_CLASSES.length - deck.length + index,
                    )
                  ] ??
                  STACK_POSITION_CLASSES[STACK_POSITION_CLASSES.length - 1];
                const isFront = index === deck.length - 1;

                const cardPosterUrl =
                  getTmdbImageUrl(movie.poster_path, "w500") ??
                  getTmdbImageUrl(movie.backdrop_path, "w780");

                return (
                  <div
                    key={movie.id}
                    data-flip-card
                    className={`group absolute aspect-2/3 w-48.75 overflow-hidden rounded-2xl border border-white/20 bg-neutral-900 shadow-2xl sm:w-60 ${stackClass}`}
                  >
                    {cardPosterUrl ? (
                      <Image
                        src={cardPosterUrl}
                        alt={movie.title}
                        fill
                        sizes="(max-width: 640px) 195px, 235px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-neutral-800 p-4 text-center text-xs text-neutral-400">
                        {movie.title}
                      </div>
                    )}

                    <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/85 via-black/20 to-transparent" />

                    <div className="absolute inset-x-0 bottom-0 p-3.5 text-left">
                      <p className="line-clamp-1 text-sm font-semibold text-white">
                        {movie.title}
                      </p>
                      <div className="mt-1 flex items-center justify-between text-xs text-neutral-300">
                        <span>{movie.release_date?.slice(0, 4) || "TBA"}</span>
                        {movie.vote_average > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-amber-400">
                            <Star className="h-3 w-3 fill-amber-400" />
                            {movie.vote_average.toFixed(1)}
                          </span>
                        )}
                      </div>
                    </div>

                    {isFront && (
                      <Link
                        href={`/movie/${movie.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full border border-white/20 bg-neutral-950/80 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md transition hover:bg-white hover:text-neutral-950"
                      >
                        Details
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
