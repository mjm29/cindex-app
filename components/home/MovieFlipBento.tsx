"use client";

/**
 * Author: Marc Millare
 * Date: last edited Dec. 8, 2026
 *
 * Description:
 * Renders an interactive 3x3 showcase grid of up to 9 movies. Hovering over
 * any card expands its row and column while shrinking neighboring tracks,
 * and clicking a card navigates to that movie's detail page (/movie/[id]).
 *
 * 1. Grid Mapping: Slices the incoming movie list to 9 items and assigns each
 *    item a fixed (row, col) coordinate from 0-2 via GRID_POSITIONS.
 * 2. Dynamic Grid Sizing: Tracks the active hovered cell in activeCoord (defaulting to
 *    the center cell { row: 1, col: 1 }) and maps its row and column indices to
 *    Tailwind arbitrary track classes (COL_TRACK_CLASSES and ROW_TRACK_CLASSES)
 *    applied directly in className.
 * 3. GSAP Flip Animation: Before updating activeCoord on card onMouseEnter or
 *    container onMouseLeave, CaptureFlipState() snapshots all [data-bento-item]
 *    bounding boxes with Flip.getState(). After React commits the new grid layout,
 *    useLayoutEffect runs Flip.from() inside a gsap.context() so cards glide
 *    and resize smoothly between positions without abrupt layout jumps.
 *
 * Source material: https://codepen.io/GreenSock/pen/raWxpXL
 */

import { useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { Star } from "lucide-react";
import { getTmdbImageUrl, type TmdbMovie } from "@/lib/tmdb";

gsap.registerPlugin(Flip);

interface MovieFlipBentoProps {
  movies: TmdbMovie[];
}

const COL_TRACK_CLASSES = [
  "grid-cols-[3fr_1fr_1fr]",
  "grid-cols-[1fr_3fr_1fr]",
  "grid-cols-[1fr_1fr_3fr]",
] as const;

const ROW_TRACK_CLASSES = [
  "grid-rows-[3fr_1fr_1fr]",
  "grid-rows-[1fr_3fr_1fr]",
  "grid-rows-[1fr_1fr_3fr]",
] as const;

const GRID_POSITIONS = [
  { row: 0, col: 0 },
  { row: 0, col: 1 },
  { row: 0, col: 2 },
  { row: 1, col: 0 },
  { row: 1, col: 1 },
  { row: 1, col: 2 },
  { row: 2, col: 0 },
  { row: 2, col: 1 },
  { row: 2, col: 2 },
] as const;

export function MovieFlipBento({ movies }: MovieFlipBentoProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const flipStateRef = useRef<Flip.FlipState | null>(null);
  const items = movies.slice(0, 9);

  const [activeCoord, setActiveCoord] = useState<{ row: number; col: number }>({
    row: 1,
    col: 1,
  });

  const captureFlipState = () => {
    const el = containerRef.current;
    if (!el) return;
    const targets = el.querySelectorAll<HTMLElement>("[data-bento-item]");
    if (targets.length > 0) {
      flipStateRef.current = Flip.getState(targets);
    }
  };

  useLayoutEffect(() => {
    const state = flipStateRef.current;
    const el = containerRef.current;
    if (!state || !el) return;

    flipStateRef.current = null;

    const ctx = gsap.context(() => {
      Flip.from(state, {
        duration: 0.4,
        ease: "power2.out",
        absolute: true,
      });
    }, el);

    return () => ctx.revert();
  }, [activeCoord]);

  if (items.length === 0) return null;

  const colClass = COL_TRACK_CLASSES[activeCoord.col] ?? COL_TRACK_CLASSES[1];
  const rowClass = ROW_TRACK_CLASSES[activeCoord.row] ?? ROW_TRACK_CLASSES[1];

  return (
    <div
      ref={containerRef}
      onMouseLeave={() => {
        if (activeCoord.row !== 1 || activeCoord.col !== 1) {
          captureFlipState();
          setActiveCoord({ row: 1, col: 1 });
        }
      }}
      className={`mx-auto grid h-130 w-full max-w-5xl gap-3.5 sm:h-150 ${colClass} ${rowClass}`}
    >
      {items.map((movie, idx) => {
        const coord = GRID_POSITIONS[idx] ?? { row: 1, col: 1 };
        const imageUrl =
          getTmdbImageUrl(movie.backdrop_path, "w780") ??
          getTmdbImageUrl(movie.poster_path, "w500");

        const isFocused =
          coord.row === activeCoord.row && coord.col === activeCoord.col;

        return (
          <Link
            key={movie.id}
            href={`/movie/${movie.id}`}
            data-bento-item
            onMouseEnter={() => {
              if (
                coord.row !== activeCoord.row ||
                coord.col !== activeCoord.col
              ) {
                captureFlipState();
                setActiveCoord({ row: coord.row, col: coord.col });
              }
            }}
            className="group relative overflow-hidden rounded-xl border border-white/15 bg-neutral-900 shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            {imageUrl ? (
              <Image
                src={imageUrl}
                alt={movie.title}
                fill
                sizes="(max-width: 768px) 50vw, 45vw"
                className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-neutral-800 p-3 text-center text-xs text-neutral-400">
                {movie.title}
              </div>
            )}

            <div
              className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
                isFocused
                  ? "bg-linear-to-t from-black/85 via-black/30 to-transparent opacity-100"
                  : "bg-linear-to-t from-black/75 via-black/20 to-transparent opacity-80"
              }`}
            />

            <div className="absolute inset-x-0 bottom-0 p-3.5 text-left">
              <p className="line-clamp-1 text-sm font-semibold text-white">
                {movie.title}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-neutral-300">
                <span>{movie.release_date?.slice(0, 4) || "TBA"}</span>
                {movie.vote_average > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-amber-400">
                    <Star className="h-3 w-3 fill-amber-400" />
                    {movie.vote_average.toFixed(1)}
                  </span>
                )}
              </p>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
