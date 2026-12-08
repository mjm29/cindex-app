import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import "./globals.css";

export const metadata: Metadata = {
  title: "cinDex",
  description: "Discover films worth watching. Save what’s next.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <html lang="en">
      <body className="bg-zinc-950 text-zinc-100 antialiased">
        <Navbar isLoggedIn={Boolean(user)} />
        {children}
      </body>
    </html>
  );
}
