"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthError, CHALLENGE_SECONDS } from "@/lib/auth";
import { CHALLENGE_COOKIE, friendly, getDeps, SESSION_COOKIE, sessionCookie } from "@/lib/server";

export async function requestOtpAction(email: string): Promise<{ email: string } | { error: string }> {
  try {
    const { auth } = await getDeps();
    const { challengeId, email: sentTo } = await auth.requestOtp(String(email));
    (await cookies()).set(CHALLENGE_COOKIE, challengeId, { ...sessionCookie, maxAge: CHALLENGE_SECONDS });
    return { email: sentTo };
  } catch (e) {
    return { error: friendly(e) };
  }
}

export async function verifyOtpAction(otp: string): Promise<{ error: string; expired?: boolean }> {
  const jar = await cookies();
  const challengeId = jar.get(CHALLENGE_COOKIE)?.value ?? "";
  try {
    const { auth } = await getDeps();
    const sessionId = await auth.verifyOtp(challengeId, String(otp));
    jar.set(SESSION_COOKIE, sessionId, sessionCookie);
    jar.delete(CHALLENGE_COOKIE);
  } catch (e) {
    return { error: friendly(e), expired: e instanceof AuthError && e.code === "no_challenge" };
  }
  redirect("/");
}
