"use client";

import Image from "next/image";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { trackMovieInterest } from "@/lib/interest-tracker";
import { getTmdbImageUrl, type TmdbMovie } from "@/lib/tmdb";

interface MovieCardProps {
  movie: TmdbMovie;
  runtimeMinutes?: number;
}

export function MovieCard({ movie, runtimeMinutes }: MovieCardProps) {
  const posterUrl = getTmdbImageUrl(movie.poster_path, "w500");
  const releaseYear = movie.release_date?.slice(0, 4) || "TBA";
  const rating = movie.vote_average > 0 ? movie.vote_average.toFixed(1) : "NR";

  const metaParts = [
    releaseYear,
    runtimeMinutes
      ? `${Math.floor(runtimeMinutes / 60)}h ${runtimeMinutes % 60}m`
      : null,
    `★ ${rating}`,
  ].filter(Boolean);

  return (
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
      className="group block focus:outline-none"
    >
      <Card className="relative aspect-[2/3] w-full overflow-hidden rounded-2xl border-0 bg-neutral-900 p-0 shadow-md ring-0 transition-all duration-300 group-hover:shadow-xl group-focus-visible:ring-2 group-focus-visible:ring-blue-500">
        {/* Full-bleed poster */}
        {posterUrl ? (
          <Image
            src={posterUrl}
            alt={movie.title}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 20vw"
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-neutral-800 px-4 text-center text-xs text-neutral-400">
            No Poster Available
          </div>
        )}

        {/* Bottom gradient scrim for readable overlay text */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />

        {/* Bottom-aligned title and metadata */}
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-start gap-1 p-4">
          <h3 className="line-clamp-2 text-base font-semibold leading-tight tracking-tight text-white">
            {movie.title}
          </h3>

          <p className="line-clamp-2 text-xs leading-relaxed text-neutral-300">
            {metaParts.join(" · ")}
          </p>
        </div>
      </Card>
    </Link>
  );
}
