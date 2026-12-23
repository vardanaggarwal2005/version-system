import "server-only";
import type { Db } from "mongodb";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createAudit } from "./audit";
import { AuthError, createAuth } from "./auth";
import { openDb } from "./db";
import { parseEnv } from "./env";
import { createSessions, SESSION_SECONDS } from "./session";
import { createUpstream, UpstreamError } from "./upstream";
import { createLock } from "./version";

export const SESSION_COOKIE = "vd_session";
export const CHALLENGE_COOKIE = "vd_otp";
export const sessionCookie = { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: SESSION_SECONDS } as const;

// Kept on globalThis so development reloads reuse one connection.
const cache = globalThis as unknown as { vdDb?: Promise<Db> };

export async function getDeps() {
  const env = parseEnv(process.env);
  cache.vdDb ??= openDb(env.mongodbUri).catch((e) => {
    cache.vdDb = undefined;
    throw e;
  });
  const db = await cache.vdDb;
  const upstream = createUpstream(env.apiBaseUrl, fetch, (line) => console.log(`[api] ${line}`), env.readOnly);
  return {
    env,
    upstream,
    auth: createAuth({ db, upstream, allowedEmails: env.allowedEmails }),
    sessions: createSessions(db),
    audit: createAudit(db, new URL(env.apiBaseUrl).host),
    lock: createLock(db),
  };
}

export async function currentSession() {
  const id = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!id) return null;
  const { sessions, env } = await getDeps();
  const session = await sessions.get(id);
  // Removing someone from the team list also ends their open session.
  return session && env.allowedEmails.includes(session.email) ? session : null;
}

export async function requireSession() {
  return (await currentSession()) ?? redirect("/login");
}

export function friendly(e: unknown) {
  if (e instanceof AuthError || e instanceof UpstreamError) return e.message;
  console.error(e);
  return "Something went wrong. Try again.";
}
