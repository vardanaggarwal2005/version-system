import { randomBytes, randomUUID } from "node:crypto";
import type { Db } from "mongodb";
import { createSessions } from "./session";
import { UpstreamError, type Upstream } from "./upstream";

type Challenge = { _id: string; email: string; otpVerifyToken: string; deviceId: string; expiresAt: Date };
export const CHALLENGE_SECONDS = 180;

const messages = {
  not_allowed: "This email is not on the team list.",
  too_many: "Too many attempts. Wait 10 minutes and try again.",
  bad_otp: "That code did not work. Check it or request a new one.",
  signed_out: "Your sign-in expired. Please sign in again.",
  no_challenge: "That code has expired. Request a new one.",
  wrong_account: "That code belongs to a different account.",
};

export class AuthError extends Error {
  constructor(readonly code: keyof typeof messages, message: string = messages[code]) {
    super(message);
    this.name = "AuthError";
  }
}

const WINDOW_MS = 10 * 60 * 1000;

/** The email inside an access token, if it has one. The token came straight from your API, so it is only decoded. */
function tokenEmail(token: string): string | null {
  try {
    const { email } = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
    return typeof email === "string" ? email.toLowerCase() : null;
  } catch {
    return null;
  }
}

export function createAuth(deps: { db: Db; upstream: Upstream; allowedEmails: string[]; now?: () => Date }) {
  const { db, upstream, allowedEmails, now = () => new Date() } = deps;
  const sessions = createSessions(db);
  const attempts = db.collection<{ key: string; expiresAt: Date }>("attempts");

  const challenges = db.collection<Challenge>("challenges");

  function allowed(email: string) {
    const clean = email.trim().toLowerCase();
    if (!allowedEmails.includes(clean)) throw new AuthError("not_allowed");
    return clean;
  }

  async function limit(key: string, max: number) {
    const at = now();
    await attempts.insertOne({ key, expiresAt: new Date(at.getTime() + WINDOW_MS) });
    // MongoDB removes expired documents only about once a minute, so filter here too.
    if ((await attempts.countDocuments({ key, expiresAt: { $gt: at } })) > max) throw new AuthError("too_many");
  }

  async function signedOut(sessionId: string): Promise<never> {
    await sessions.delete(sessionId);
    throw new AuthError("signed_out");
  }

  const unauthorized = (e: unknown) => e instanceof UpstreamError && e.kind === "unauthorized";

  return {
    async requestOtp(rawEmail: string) {
      const email = allowed(rawEmail);
      await limit(`otp:${email}`, 3);
      const deviceId = `DASHBOARD-${randomUUID()}`;
      const { otpVerifyToken } = await upstream.sendOtp(email, deviceId);
      // Kept here, not in the browser, so only a sign-in started by this app can be finished.
      const challengeId = randomBytes(32).toString("base64url");
      await challenges.insertOne({ _id: challengeId, email, otpVerifyToken, deviceId, expiresAt: new Date(now().getTime() + CHALLENGE_SECONDS * 1000) });
      return { challengeId, email };
    },

    async verifyOtp(challengeId: string, otp: string) {
      const challenge = await challenges.findOne({ _id: challengeId, expiresAt: { $gt: now() } });
      if (!challenge) throw new AuthError("no_challenge");
      const email = allowed(challenge.email);
      await limit(`verify:${email}`, 5);
      try {
        const tokens = await upstream.otpLogin(email, otp, challenge.otpVerifyToken, challenge.deviceId);
        const owner = tokenEmail(tokens.accessToken);
        if (owner && owner !== email) throw new AuthError("wrong_account");
        await challenges.deleteOne({ _id: challengeId });
        return await sessions.create(email, tokens, challenge.deviceId);
      } catch (e) {
        if (e instanceof UpstreamError && e.kind !== "unreachable") throw new AuthError("bad_otp", e.message);
        throw e;
      }
    },

    async withToken<T>(sessionId: string, call: (accessToken: string) => Promise<T>): Promise<T> {
      const session = await sessions.get(sessionId);
      if (!session) throw new AuthError("signed_out");
      try {
        return await call(session.accessToken);
      } catch (e) {
        if (!unauthorized(e)) throw e;
      }
      if (!session.refreshToken) return signedOut(sessionId);
      let tokens;
      try {
        tokens = await upstream.refresh(session.refreshToken);
      } catch (e) {
        if (e instanceof UpstreamError && e.kind === "unreachable") throw e;
        return signedOut(sessionId);
      }
      tokens = { ...tokens, refreshToken: tokens.refreshToken ?? session.refreshToken };
      await sessions.setTokens(sessionId, tokens);
      try {
        return await call(tokens.accessToken);
      } catch (e) {
        if (unauthorized(e)) return signedOut(sessionId);
        throw e;
      }
    },

    async signOut(sessionId: string) {
      const session = await sessions.get(sessionId);
      await sessions.delete(sessionId);
      // Best effort: the dashboard session is already gone.
      if (session) await upstream.logout(session.accessToken, session.deviceId).catch(() => {});
    },
  };
}
