import React from "react";
import Link from "next/link";
import { SignOutButton } from "@/components/SignOutButton";

interface NavbarProps {
  isLoggedIn: boolean;
}

const Navbar = ({ isLoggedIn }: NavbarProps) => {
  return (
    <div className="flex items-center justify-end gap-6 bg-zinc-900 px-6 py-4">
      <nav className="flex items-center gap-5 text-sm text-white">
        <Link href="/" className="transition hover:text-zinc-300">
          Home
        </Link>
        <Link href="/browse" className="transition hover:text-zinc-300">
          Browse
        </Link>

        {isLoggedIn ? (
          <Link
            href="/watchlist"
            className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white shadow-sm transition hover:bg-blue-500"
          >
            Watchlist
          </Link>
        ) : (
          <Link href="/watchlist" className="transition hover:text-zinc-300">
            Watchlist
          </Link>
        )}
      </nav>

      {isLoggedIn ? (
        <SignOutButton />
      ) : (
        <Link
          href="/login"
          style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
          className="cursor-pointer rounded-lg !bg-blue-600 px-3.5 py-2 text-sm font-semibold !text-white transition hover:!bg-blue-500"
        >
          Sign In
        </Link>
      )}
    </div>
  );
};

export default Navbar;
