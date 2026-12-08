import { NextResponse } from "next/server";
import {
  isLocalTestAuthEnabled,
  LOCAL_TEST_COOKIE,
  LOCAL_TEST_USER,
} from "@/lib/local-test-auth";

export async function POST() {
  if (!isLocalTestAuthEnabled()) {
    return NextResponse.json({ error: "Not available" }, { status: 404 });
  }

  const res = NextResponse.json({ user: LOCAL_TEST_USER }, { status: 200 });
  res.cookies.set(LOCAL_TEST_COOKIE, "1", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ signedOut: true }, { status: 200 });
  res.cookies.set(LOCAL_TEST_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
