import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import {
  getLocalTestUser,
  isLocalTestAuthEnabled,
} from "@/lib/local-test-auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

interface LoginPageProps {
  searchParams: Promise<{ next?: string; redirectTo?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { next, redirectTo: redirectParam } = await searchParams;
  const candidate = redirectParam ?? next;
  const redirectTo =
    candidate && candidate.startsWith("/") ? candidate : "/watchlist";

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const localUser = user ? null : await getLocalTestUser();

  if (user || localUser) {
    redirect(redirectTo);
  }

  return (
    <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-zinc-950 px-4 py-12">
      <AuthForm
        redirectTo={redirectTo}
        enableLocalTestAuth={isLocalTestAuthEnabled()}
      />
    </main>
  );
}
