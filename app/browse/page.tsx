/**
 * Author: Marc Millare
 * Date: Dec. 8, 2026
 *
 * Description:
 * Server-rendered movie catalog page (/browse) supporting keyword search,
 * genre filtering, sort selection, and paginated browsing over TMDB results.
 *
 * How It Works:
 * 1. Query Parameter Parsing: Awaits searchParams to extract search query (q),
 *    genre filter (genre), sort order (sort, defaulting to popularity.desc),
 *    and page number.
 * 2. Catalog and Genre Fetching: Loads available genres via getMovieGenres() alongside
 *    either searchMovies(query, currentPage) in search mode or
 *    discoverMovies({ page, genreId, sortBy }) in filter mode.
 * 3. URL and Grid Rendering: Uses buildBrowseUrl() to generate filter, sort, and
 *    pagination llinks while rendering matching titles as MovieCard items in a
 *    grid layout.
 */
import Link from "next/link";
import { Search } from "lucide-react";
import { MovieCard } from "@/components/MovieCard";
import { discoverMovies, getMovieGenres, searchMovies } from "@/lib/tmdb";

interface BrowsePageProps {
  searchParams: Promise<{
    q?: string;
    genre?: string;
    sort?: string;
    page?: string;
  }>;
}

const SORT_OPTIONS = [
  { label: "Most Popular", value: "popularity.desc" },
  { label: "Top Rated", value: "vote_average.desc" },
  { label: "Newest Releases", value: "primary_release_date.desc" },
];

export default async function BrowsePage({ searchParams }: BrowsePageProps) {
  const params = await searchParams;
  const query = params.q?.trim() || "";
  const selectedGenre = params.genre || "";
  const sortBy = params.sort || "popularity.desc";
  const currentPage = Math.max(1, Number(params.page) || 1);

  const [{ genres }, movieData] = await Promise.all([
    getMovieGenres(),
    query
      ? searchMovies(query, currentPage)
      : discoverMovies({
          page: currentPage,
          genreId: selectedGenre || undefined,
          sortBy,
        }),
  ]);

  const buildBrowseUrl = (overrides: {
    q?: string;
    genre?: string;
    sort?: string;
    page?: number;
  }) => {
    const next = new URLSearchParams();
    const nextQ = overrides.q !== undefined ? overrides.q : query;
    const nextGenre =
      overrides.genre !== undefined ? overrides.genre : selectedGenre;
    const nextSort = overrides.sort !== undefined ? overrides.sort : sortBy;
    const nextPage = overrides.page !== undefined ? overrides.page : 1;

    if (nextQ) next.set("q", nextQ);
    if (!nextQ && nextGenre) next.set("genre", nextGenre);
    if (!nextQ && nextSort !== "popularity.desc") next.set("sort", nextSort);
    if (nextPage > 1) next.set("page", String(nextPage));

    const qs = next.toString();
    return qs ? `/browse?${qs}` : "/browse";
  };

  return (
    <main className="min-h-screen bg-neutral-950 px-6 py-10 text-neutral-100">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header & Search Form */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Browse Movies
            </h1>
            <p className="mt-1 text-xs text-neutral-400">
              {query
                ? `Showing results for "${query}"`
                : "Filter by genre or sort order across the TMDB catalog."}
            </p>
          </div>

          <form
            action="/browse"
            method="GET"
            className="relative w-full sm:w-80"
          >
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="search"
              name="q"
              defaultValue={query}
              placeholder="Search titles..."
              className="w-full rounded-full border border-white/15 bg-neutral-900 py-2 pr-4 pl-10 text-sm text-white placeholder:text-neutral-500 focus:border-white/40 focus:outline-none"
            />
          </form>
        </div>

        {/* Genre Pills and Sort Links (hidden during text search since TMDB /search doesn't combine genre/sort) */}
        {query ? (
          <div className="flex items-center gap-3 text-xs text-neutral-400">
            <span>Search mode active.</span>
            <Link
              href="/browse"
              className="font-medium text-white underline underline-offset-4"
            >
              Clear search
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Sort Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              {SORT_OPTIONS.map((option) => {
                const active = sortBy === option.value;
                return (
                  <Link
                    key={option.value}
                    href={buildBrowseUrl({ sort: option.value, page: 1 })}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                      active
                        ? "bg-white text-neutral-950"
                        : "border border-white/10 bg-neutral-900 text-neutral-300 hover:border-white/25 hover:text-white"
                    }`}
                  >
                    {option.label}
                  </Link>
                );
              })}
            </div>

            {/* Genre Filter Pills */}
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none [&::-webkit-scrollbar]:hidden">
              <Link
                href={buildBrowseUrl({ genre: "", page: 1 })}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                  selectedGenre === ""
                    ? "bg-amber-400 text-neutral-950"
                    : "border border-white/10 bg-neutral-900/80 text-neutral-300 hover:border-white/25 hover:text-white"
                }`}
              >
                All Genres
              </Link>

              {genres.map((genre) => {
                const active = selectedGenre === String(genre.id);
                return (
                  <Link
                    key={genre.id}
                    href={buildBrowseUrl({ genre: String(genre.id), page: 1 })}
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                      active
                        ? "bg-amber-400 text-neutral-950"
                        : "border border-white/10 bg-neutral-900/80 text-neutral-300 hover:border-white/25 hover:text-white"
                    }`}
                  >
                    {genre.name}
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Movie Grid */}
        {movieData.results.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-neutral-900/50 py-16 text-center text-sm text-neutral-400">
            No movies matched your filters.
          </div>
        ) : (
          <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {movieData.results.map((movie) => (
              <MovieCard key={movie.id} movie={movie} />
            ))}
          </section>
        )}

        {/* Pagination */}
        {movieData.total_pages > 1 && (
          <div className="flex items-center justify-between border-t border-white/10 pt-6 text-xs text-neutral-400">
            <span>
              Page {currentPage} of {Math.min(movieData.total_pages, 500)}
            </span>

            <div className="flex items-center gap-2">
              {currentPage > 1 && (
                <Link
                  href={buildBrowseUrl({ page: currentPage - 1 })}
                  className="rounded-lg border border-white/15 bg-neutral-900 px-3.5 py-2 font-medium text-white transition hover:bg-neutral-800"
                >
                  Previous
                </Link>
              )}
              {currentPage < Math.min(movieData.total_pages, 500) && (
                <Link
                  href={buildBrowseUrl({ page: currentPage + 1 })}
                  className="rounded-lg border border-white/15 bg-neutral-900 px-3.5 py-2 font-medium text-white transition hover:bg-neutral-800"
                >
                  Next
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
