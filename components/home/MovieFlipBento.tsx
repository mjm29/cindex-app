"use client";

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

const TRACK_CLASSES = ["3fr_1fr_1fr", "1fr_3fr_1fr", "1fr_1fr_3fr"] as const;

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

  const colTrack = TRACK_CLASSES[activeCoord.col] ?? TRACK_CLASSES[1];
  const rowTrack = TRACK_CLASSES[activeCoord.row] ?? TRACK_CLASSES[1];

  return (
    <div
      ref={containerRef}
      onMouseLeave={() => {
        if (activeCoord.row !== 1 || activeCoord.col !== 1) {
          captureFlipState();
          setActiveCoord({ row: 1, col: 1 });
        }
      }}
      style={{
        gridTemplateColumns: colTrack.replaceAll("_", " "),
        gridTemplateRows: rowTrack.replaceAll("_", " "),
      }}
      className="mx-auto grid h-130 w-full max-w-5xl gap-3.5 sm:h-150"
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
