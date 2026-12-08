import { cookies } from "next/headers";

export const LOCAL_TEST_COOKIE = "cindex_local_test_user";

export const LOCAL_TEST_USER = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "local-test@cindex.dev",
  display_name: "Local Test User",
} as const;

export type LocalTestUser = typeof LOCAL_TEST_USER;

export function isLocalTestAuthEnabled(): boolean {
  return process.env.NODE_ENV !== "production";
}

export async function getLocalTestUser(): Promise<LocalTestUser | null> {
  if (!isLocalTestAuthEnabled()) return null;
  const cookieStore = await cookies();
  const value = cookieStore.get(LOCAL_TEST_COOKIE)?.value;
  return value === "1" ? LOCAL_TEST_USER : null;
}
