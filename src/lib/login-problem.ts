import { AuthError } from "./auth";
import { UpstreamError } from "./upstream";

/** What the sign-in page shows. "warning" means waiting or retrying will fix it. */
export type LoginProblem = { tone: "error" | "warning"; title: string; message: string };

const BY_CODE: Record<AuthError["code"], LoginProblem> = {
  not_allowed: { tone: "error", title: "You are not authorized", message: "This email does not have access to this dashboard. Contact your administrator to request access." },
  bad_otp: { tone: "error", title: "Incorrect code", message: "Check the code in your email and enter it again, or request a new one." },
  wrong_account: { tone: "error", title: "Sign-in could not be verified", message: "That code belongs to a different account. Request a new code and try again." },
  too_many: { tone: "warning", title: "Too many attempts", message: "For your security, sign-in is paused for this email. Try again in 10 minutes." },
  no_challenge: { tone: "warning", title: "Your code has expired", message: "Request a new code to continue." },
  signed_out: { tone: "warning", title: "Your session has ended", message: "Sign in again to continue." },
};

export function loginProblem(e: unknown): LoginProblem {
  if (e instanceof AuthError) return BY_CODE[e.code];
  if (e instanceof UpstreamError) {
    // The server's own wording stays in the server log, for whoever has to look into it.
    console.warn(`[sign-in] ${e.message}`);
    return e.kind === "unreachable"
      ? { tone: "warning", title: "Sign-in is temporarily unavailable", message: "We could not reach the sign-in service. Try again in a moment." }
      : { tone: "error", title: "We could not send your code", message: "Check the email address and try again. If it keeps happening, contact your administrator." };
  }
  console.error(e);
  return { tone: "warning", title: "Something went wrong", message: "Try again. If it keeps happening, contact your administrator." };
}
