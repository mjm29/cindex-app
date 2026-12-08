import Link from "next/link";
import { Award, Compass, Sparkles } from "lucide-react";
import { HeroSection } from "@/components/home/HeroSection";
import { MovieFlipBento } from "@/components/home/MovieFlipBento";
import { MovieFlipStack } from "@/components/home/MovieFlipStack";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { discoverMovies, getTrendingMovies, type TmdbMovie } from "@/lib/tmdb";

const MIN_VOTES_TOP_RATED = 250;

const GENRE_NAMES: Record<number, string> = {
  28: "Action",
  12: "Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  18: "Drama",
  14: "Fantasy",
  27: "Horror",
  9648: "Mystery",
  878: "Sci-Fi",
  53: "Thriller",
};

export default async function HomePage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let favoriteGenres: number[] = [];
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("favorite_genres")
      .eq("id", user.id)
      .maybeSingle();

    if (Array.isArray(profile?.favorite_genres)) {
      favoriteGenres = profile.favorite_genres.filter(
        (id): id is number => typeof id === "number",
      );
    }
  }

  const hasPersonalizedGenres = favoriteGenres.length > 0;

  const [trendingData, fallbackCatalogData, recommendedData] =
    await Promise.all([
      getTrendingMovies("day"),
      discoverMovies({
        sortBy: "vote_average.desc",
        primaryReleaseYear: 2026,
        voteCountGte: MIN_VOTES_TOP_RATED,
        page: 1,
      }),
      hasPersonalizedGenres
        ? discoverMovies({
            sortBy: "popularity.desc",
            genreId: favoriteGenres.join(","),
            voteCountGte: 100,
            page: 1,
          })
        : Promise.resolve(null),
    ]);

  const heroCandidates = Array.from(
    new Map(
      [
        ...trendingData.results.slice(0, 4),
        ...(recommendedData?.results.slice(0, 4) ??
          fallbackCatalogData.results.slice(0, 4)),
      ].map((movie) => [movie.id, movie]),
    ).values(),
  );

  const topFiveTrending = trendingData.results.slice(0, 5);
  const trendingIds = new Set(topFiveTrending.map((movie) => movie.id));

  const primaryPool: TmdbMovie[] =
    hasPersonalizedGenres &&
    recommendedData &&
    recommendedData.results.length > 0
      ? recommendedData.results
      : fallbackCatalogData.results.filter(
          (movie) => (movie.vote_count ?? 0) >= MIN_VOTES_TOP_RATED,
        );

  const bentoCandidates = Array.from(
    new Map(
      [...primaryPool, ...fallbackCatalogData.results, ...trendingData.results]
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
              ...primaryPool,
              ...fallbackCatalogData.results,
              ...trendingData.results,
            ].map((movie) => [movie.id, movie]),
          ).values(),
        ).slice(0, 9);

  const genreLabels = favoriteGenres
    .map((id) => GENRE_NAMES[id])
    .filter(Boolean);

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <HeroSection movies={heroCandidates} />

      <section className="mx-auto max-w-6xl px-6 py-12">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            {hasPersonalizedGenres && genreLabels.length > 0 ? (
              <>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400">
                  <Sparkles className="h-3.5 w-3.5" />
                  Recommended for You
                </span>
                <h2 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">
                  Picked for Your {genreLabels.join(", ")} Taste
                </h2>
                <p className="mt-1 text-xs text-neutral-400 sm:text-sm">
                  Hover across the bento grid to expand rows and columns—click
                  any movie to view details.
                </p>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400">
                  <Award className="h-3.5 w-3.5" />
                  Top Rated This Year
                </span>
                <h2 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">
                  Highest-Rated Releases of 2026
                </h2>
                <p className="mt-1 text-xs text-neutral-400 sm:text-sm">
                  Hover across the bento grid to expand rows and columns—click
                  any movie to view details.
                </p>
              </>
            )}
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

      <MovieFlipStack movies={topFiveTrending} />
    </main>
  );
}
