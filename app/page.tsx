import Link from "next/link";
import { Award, Compass } from "lucide-react";
import { HeroSection } from "@/components/home/HeroSection";
import { MovieFlipBento } from "@/components/home/MovieFlipBento";
import { MovieFlipStack } from "@/components/home/MovieFlipStack";
import { discoverMovies, getTrendingMovies } from "@/lib/tmdb";

const MIN_VOTES_TOP_RATED = 300;

export default async function HomePage() {
  const [trendingData, popularData, topRated2026Data] = await Promise.all([
    getTrendingMovies("day"),
    discoverMovies({ sortBy: "popularity.desc", page: 1 }),
    discoverMovies({
      sortBy: "vote_average.desc",
      primaryReleaseYear: 2026,
      voteCountGte: MIN_VOTES_TOP_RATED,
      page: 1,
    }),
  ]);

  const heroCandidates = Array.from(
    new Map(
      [
        ...trendingData.results.slice(0, 4),
        ...popularData.results.slice(0, 4),
      ].map((movie) => [movie.id, movie]),
    ).values(),
  );

  // Top 5 trending movies used by MovieFlipStack
  const topFiveTrending = trendingData.results.slice(0, 5);
  const trendingIds = new Set(topFiveTrending.map((movie) => movie.id));

  // Filter out low-vote niche titles and any movie already in Top 5 Trending
  const qualifiedTopRated = topRated2026Data.results.filter(
    (movie) => (movie.vote_count ?? 0) >= MIN_VOTES_TOP_RATED,
  );

  const bentoCandidates = Array.from(
    new Map(
      [...qualifiedTopRated, ...popularData.results]
        .filter((movie) => !trendingIds.has(movie.id))
        .map((movie) => [movie.id, movie]),
    ).values(),
  );

  const bentoMovies =
    bentoCandidates.length >= 9
      ? bentoCandidates.slice(0, 9)
      : Array.from(
          new Map(
            [
              ...bentoCandidates,
              ...qualifiedTopRated,
              ...topRated2026Data.results,
              ...popularData.results,
            ].map((movie) => [movie.id, movie]),
          ).values(),
        ).slice(0, 9);

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      {/* hero section */}
      <HeroSection movies={heroCandidates} />

      {/* highest rated releases */}
      <section className="mx-auto max-w-6xl px-6 py-12">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400">
              <Award className="h-3.5 w-3.5" />
              Top Rated This Year
            </span>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">
              Highest-Rated Releases of 2026
            </h2>
            <p className="mt-1 text-xs text-neutral-400 sm:text-sm">
              Discover critically acclaimed movies released this year.
            </p>
          </div>

          <Link
            href="/browse?sort=vote_average.desc"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-300 transition hover:text-white"
          >
            <Compass className="h-3.5 w-3.5" />
            Explore full catalog →
          </Link>
        </div>

        <MovieFlipBento movies={bentoMovies} />
      </section>

      {/* trending section */}
      <MovieFlipStack movies={topFiveTrending} />
    </main>
  );
}
