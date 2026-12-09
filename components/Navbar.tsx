/**
 * Author: Marc Millare
 * Date: last edited Dec 8, 2026
 *
 * Description: Simple navbar which contains links to
 * the home, browse, watchlist, sign in/out, pages. Also contains
 * a link to admin view if logged in as admin.
 *
 */
import React from "react";
import Link from "next/link";
import { SignOutButton } from "@/components/SignOutButton";

interface NavbarProps {
  isLoggedIn: boolean;
  isAdmin?: boolean;
}

const Navbar = ({ isLoggedIn, isAdmin = false }: NavbarProps) => {
  return (
    <header className="fixed inset-x-0 top-0 z-50 w-full bg-linear-to-b from-zinc-950 via-zinc-950/80 to-transparent">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="shrink-0 whitespace-nowrap text-lg font-bold tracking-tight text-white drop-shadow-sm transition hover:text-zinc-200"
        >
          cinDex
        </Link>

        <div className="flex items-center gap-4 sm:gap-6">
          <nav className="flex items-center gap-4 text-sm text-white drop-shadow-sm sm:gap-5">
            {isLoggedIn && isAdmin && (
              <Link
                href="/admin"
                className="bg-emerald-700 rounded-lg p-2 transition hover:text-zinc-300"
              >
                Admin View
              </Link>
            )}
            <Link
              href="/"
              className="whitespace-nowrap transition hover:text-zinc-300"
            >
              Home
            </Link>
            <Link
              href="/browse"
              className="whitespace-nowrap transition hover:text-zinc-300"
            >
              Browse
            </Link>

            {isLoggedIn ? (
              <Link
                href="/watchlist"
                className="shrink-0 whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white shadow-sm transition hover:bg-blue-500"
              >
                Watchlist
              </Link>
            ) : (
              <Link
                href="/watchlist"
                className="whitespace-nowrap transition hover:text-zinc-300"
              >
                Watchlist
              </Link>
            )}
          </nav>

          {isLoggedIn ? (
            <div className="shrink-0">
              <SignOutButton />
            </div>
          ) : (
            <Link
              href="/login"
              className="shrink-0 cursor-pointer whitespace-nowrap rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-blue-500"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
