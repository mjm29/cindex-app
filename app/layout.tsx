import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import "./globals.css";

export const dynamic = "force-dynamic";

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

  let isAdmin = false;
  if (user) {
    const { data: adminRows } = await supabase
      .from("admins")
      .select("user_id")
      .eq("user_id", user.id);

    isAdmin = Boolean(adminRows && adminRows.length > 0);
  }

  return (
    <html lang="en">
      <body className="bg-zinc-950 text-zinc-100 antialiased">
        <Navbar isLoggedIn={Boolean(user)} isAdmin={isAdmin} />
        {children}
      </body>
    </html>
  );
}
