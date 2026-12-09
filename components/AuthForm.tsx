/**
 * Authors: Alexandru Josu, Marc Millare
 * Date: last edited Dec. 8, 2026
 *
 * Description: Renders a form validated using zod resolver
 * which allows a user to sign in or create an account, or sign in
 * with test account. Admin accounts can only be created from supabase itself.
 *
 * 1. React Hook Form + Zod Resolver: Manages form state with useForm and
 *    zodResolver(authSchema), switching between signInSchema and signUpSchema
 *    via a discriminated union on mode (including password match and 2 to 4
 *    favorite genre selection).
 * 2. Supabase Auth and Profile Sync: Connects through createClient() to call
 *    signInWithPassword for sign-in or signUp with user details and a
 *    profiles upsert for favorite_genres when a session is active, or posts to
 *    /api/auth/local-test for local test sign-in.
 * 3. Mode Switching & Redirects: Toggles between sign-in and account creation
 *    with switchMode and reset, displays validation or auth feedback, and
 *    navigates to redirectTo with router.refresh() on success.
 */
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";

const MIN_FAVORITE_GENRES = 2;
const MAX_FAVORITE_GENRES = 4;

const TMDB_GENRE_OPTIONS = [
  { id: 28, name: "Action" },
  { id: 12, name: "Adventure" },
  { id: 16, name: "Animation" },
  { id: 35, name: "Comedy" },
  { id: 80, name: "Crime" },
  { id: 18, name: "Drama" },
  { id: 14, name: "Fantasy" },
  { id: 27, name: "Horror" },
  { id: 9648, name: "Mystery" },
  { id: 878, name: "Sci-Fi" },
  { id: 53, name: "Thriller" },
] as const;

const signInSchema = z.object({
  mode: z.literal("signin"),
  email: z
    .string()
    .trim()
    .min(1, "Email is required.")
    .email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
  displayName: z.string().optional(),
  confirmPassword: z.string().optional(),
  favoriteGenres: z.array(z.number().int().positive()).optional(),
});

const signUpSchema = z
  .object({
    mode: z.literal("signup"),
    displayName: z
      .string()
      .trim()
      .min(2, "Display name must be at least 2 characters.")
      .max(40, "Display name must be 40 characters or fewer."),
    email: z
      .string()
      .trim()
      .min(1, "Email is required.")
      .email("Please enter a valid email address."),
    password: z
      .string()
      .min(6, "Password must be at least 6 characters.")
      .max(72, "Password must be 72 characters or fewer."),
    confirmPassword: z.string().min(1, "Please confirm your password."),
    favoriteGenres: z
      .array(z.number().int().positive())
      .min(
        MIN_FAVORITE_GENRES,
        `Please select at least ${MIN_FAVORITE_GENRES} favorite genres.`,
      )
      .max(
        MAX_FAVORITE_GENRES,
        `Please select at most ${MAX_FAVORITE_GENRES} favorite genres.`,
      ),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

const authSchema = z.discriminatedUnion("mode", [signInSchema, signUpSchema]);

export type AuthFormValues = z.infer<typeof authSchema>;

interface AuthFormProps {
  redirectTo?: string;
  enableLocalTestAuth?: boolean;
}

export function AuthForm({
  redirectTo = "/",
  enableLocalTestAuth = false,
}: AuthFormProps) {
  const router = useRouter();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [localLoading, setLocalLoading] = useState(false);

  const handleLocalTestSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setLocalLoading(true);
    try {
      const res = await fetch("/api/auth/local-test", { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErrorMsg(data.error || "Could not sign in with local test account.");
        return;
      }
      router.push(redirectTo);
      router.refresh();
    } catch {
      setErrorMsg("Network error signing into local test account.");
    } finally {
      setLocalLoading(false);
    }
  };

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AuthFormValues>({
    resolver: zodResolver(authSchema),
    defaultValues: {
      mode: "signin",
      displayName: "",
      email: "",
      password: "",
      confirmPassword: "",
      favoriteGenres: [],
    },
  });

  const mode = watch("mode");
  const selectedGenres = watch("favoriteGenres") ?? [];

  const toggleGenre = (genreId: number) => {
    const current = [...selectedGenres];
    const index = current.indexOf(genreId);
    let nextGenres: number[];

    if (index !== -1) {
      current.splice(index, 1);
      nextGenres = current;
    } else if (current.length >= MAX_FAVORITE_GENRES) {
      console.log("[toggleGenre] Max genres reached:", current);
      return;
    } else {
      nextGenres = [...current, genreId];
    }

    console.log(
      "[toggleGenre] clicked genreId:",
      genreId,
      "-> nextGenres:",
      nextGenres,
    );
    setValue("favoriteGenres", nextGenres, {
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: true,
    });
  };

  const switchMode = (nextMode: "signin" | "signup") => {
    setErrorMsg(null);
    setInfoMsg(null);
    setValue("mode", nextMode);
    if (nextMode === "signin") {
      reset({
        mode: "signin",
        email: watch("email"),
        password: "",
        displayName: "",
        confirmPassword: "",
        favoriteGenres: [],
      });
    }
  };

  const onSubmit = async (values: AuthFormValues) => {
    setErrorMsg(null);
    setInfoMsg(null);
    const supabase = createClient();

    if (values.mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({
        email: values.email,
        password: values.password,
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      router.push(redirectTo);
      router.refresh();
      return;
    }

    const genreIds: number[] = [...(values.favoriteGenres ?? [])];
    console.log(
      "[onSubmit] values.favoriteGenres:",
      values.favoriteGenres,
      "-> genreIds:",
      genreIds,
    );

    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: {
          full_name: values.displayName,
          favorite_genres: genreIds,
        },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
          redirectTo,
        )}`,
      },
    });

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    if (data.user && data.session) {
      console.log("[onSubmit] upserting profile favorite_genres:", genreIds);
      const { error: profileError } = await supabase.from("profiles").upsert(
        {
          id: data.user.id,
          email: values.email,
          display_name: values.displayName,
          favorite_genres: genreIds,
        },
        { onConflict: "id" },
      );

      if (profileError) {
        setErrorMsg(
          `Account created, but saving profile failed: ${profileError.message}`,
        );
        return;
      }
    }

    if (data.session) {
      router.push(redirectTo);
      router.refresh();
    } else {
      setInfoMsg(
        "Account created! Check your email to confirm your address, then sign in.",
      );
    }
  };

  return (
    <Card className="w-full max-w-md rounded-3xl border-white/10 bg-zinc-900 p-2 text-white shadow-2xl">
      <CardHeader className="space-y-3">
        <input type="hidden" {...register("mode")} />

        <div className="grid grid-cols-2 gap-1 rounded-full bg-zinc-950 p-1 text-xs font-medium">
          <Button
            type="button"
            variant={mode === "signin" ? "default" : "ghost"}
            size="sm"
            onClick={() => switchMode("signin")}
            className={
              mode === "signin"
                ? "cursor-pointer rounded-full bg-blue-600 text-white hover:bg-blue-500"
                : "cursor-pointer rounded-full text-zinc-400 hover:bg-transparent hover:text-white"
            }
          >
            Sign In
          </Button>
          <Button
            type="button"
            variant={mode === "signup" ? "default" : "ghost"}
            size="sm"
            onClick={() => switchMode("signup")}
            className={
              mode === "signup"
                ? "cursor-pointer rounded-full bg-blue-600 text-white hover:bg-blue-500"
                : "cursor-pointer rounded-full text-zinc-400 hover:bg-transparent hover:text-white"
            }
          >
            Create Account
          </Button>
        </div>

        <div>
          <CardTitle className="text-xl font-bold tracking-tight">
            {mode === "signin"
              ? "Welcome back to cinDex"
              : "Create your cinDex account"}
          </CardTitle>
          <CardDescription className="mt-1 text-xs text-zinc-400">
            {mode === "signin"
              ? "Sign in to view your watchlist and genre recommendations."
              : `Pick ${MIN_FAVORITE_GENRES} to ${MAX_FAVORITE_GENRES} favorite genres so we can tailor your Recommended for You grid.`}
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent>
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="space-y-4"
        >
          {mode === "signup" && (
            <div className="space-y-1.5">
              <Label htmlFor="displayName" className="text-xs text-zinc-300">
                Display Name
              </Label>
              <Input
                id="displayName"
                type="text"
                autoComplete="name"
                {...register("displayName")}
                placeholder="e.g. Alex Rivera"
                className="rounded-xl border-white/10 bg-zinc-950 px-3.5 text-white placeholder:text-zinc-500"
              />
              {errors.displayName && (
                <p className="text-xs text-red-400">
                  {errors.displayName.message}
                </p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-xs text-zinc-300">
              Email
            </Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              {...register("email")}
              placeholder="you@example.com"
              className="rounded-xl border-white/10 bg-zinc-950 px-3.5 text-white placeholder:text-zinc-500"
            />
            {errors.email && (
              <p className="text-xs text-red-400">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password" className="text-xs text-zinc-300">
              Password
            </Label>
            <Input
              id="password"
              type="password"
              autoComplete={
                mode === "signin" ? "current-password" : "new-password"
              }
              {...register("password")}
              placeholder="At least 6 characters"
              className="rounded-xl border-white/10 bg-zinc-950 px-3.5 text-white placeholder:text-zinc-500"
            />
            {errors.password && (
              <p className="text-xs text-red-400">{errors.password.message}</p>
            )}
          </div>

          {mode === "signup" && (
            <>
              <div className="space-y-1.5">
                <Label
                  htmlFor="confirmPassword"
                  className="text-xs text-zinc-300"
                >
                  Confirm Password
                </Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  {...register("confirmPassword")}
                  placeholder="Re-enter your password"
                  className="rounded-xl border-white/10 bg-zinc-950 px-3.5 text-white placeholder:text-zinc-500"
                />
                {errors.confirmPassword && (
                  <p className="text-xs text-red-400">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs text-zinc-300">
                    Favorite Genres
                  </Label>
                  <span className="text-xs font-semibold text-amber-400">
                    {selectedGenres.length}/{MAX_FAVORITE_GENRES} selected
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {TMDB_GENRE_OPTIONS.map((genre) => {
                    const isSelected = selectedGenres.includes(genre.id);
                    const isDisabled =
                      !isSelected &&
                      selectedGenres.length >= MAX_FAVORITE_GENRES;

                    return (
                      <Button
                        key={genre.id}
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isDisabled}
                        onClick={() => toggleGenre(genre.id)}
                        className={`h-auto rounded-full px-3.5 py-1 text-xs font-medium ${
                          isSelected
                            ? "cursor-pointer border-amber-400 bg-amber-400/20 text-amber-300 hover:bg-amber-400/30 hover:text-amber-200"
                            : isDisabled
                              ? "cursor-not-allowed border-white/5 bg-zinc-950/50 text-zinc-600"
                              : "cursor-pointer border-white/10 bg-zinc-950 text-zinc-300 hover:border-white/25 hover:bg-zinc-900 hover:text-white"
                        }`}
                      >
                        {genre.name}
                      </Button>
                    );
                  })}
                </div>

                {errors.favoriteGenres && (
                  <p className="text-xs text-red-400">
                    {errors.favoriteGenres.message}
                  </p>
                )}
              </div>
            </>
          )}

          {errorMsg && (
            <p className="rounded-2xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs text-red-300">
              {errorMsg}
            </p>
          )}

          {infoMsg && (
            <p className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-300">
              {infoMsg}
            </p>
          )}

          <Button
            type="submit"
            disabled={isSubmitting || localLoading}
            className="w-full cursor-pointer rounded-full bg-blue-600 font-semibold text-white hover:bg-blue-500"
          >
            {isSubmitting
              ? mode === "signin"
                ? "Signing in..."
                : "Creating account..."
              : mode === "signin"
                ? "Sign In"
                : "Create Account"}
          </Button>

          {enableLocalTestAuth && (
            <div className="space-y-2 border-t border-white/10 pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting || localLoading}
                onClick={handleLocalTestSignIn}
                className="w-full cursor-pointer rounded-full border-emerald-500/40 bg-emerald-500/10 font-semibold text-emerald-300 hover:bg-emerald-500/20 hover:text-emerald-200"
              >
                {localLoading
                  ? "Signing in..."
                  : "Sign In as Local Test Account"}
              </Button>
              <p className="text-center text-[11px] text-zinc-500">
                Dev-only local session (local-test@cindex.dev) for testing
                watchlist CRUD
              </p>
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
