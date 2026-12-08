import React from "react";
import Link from "next/link";

interface NavbarProps {
  isLoggedIn: boolean;
}

const Navbar = ({ isLoggedIn }: NavbarProps) => {
  return (
    <div className="flex items-center justify-end gap-8 p-4 bg-zinc-900">
      {/*Nav bar buttons to navigate through the landing page */}
      <nav className="flex gap-4 text-white">
        <Link href="/">Home</Link>
        <Link href="/popular">Popular</Link>
        <Link href="/browse">Browse</Link>
      </nav>
      {isLoggedIn ? (
        ""
      ) : (
        <button className="p-2 rounded-lg text-sm text-white bg-blue-600 hover:bg-blue-400 cursor-pointer">
          Sign In
        </button>
      )}
    </div>
  );
};

export default Navbar;
