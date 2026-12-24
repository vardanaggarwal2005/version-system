import { UpstreamError } from "./upstream";

export type Problem = { title: string; message: string };

/** Plain wording for a failure while reading or publishing versions. */
export function versionProblem(e: unknown): Problem {
  if (e instanceof UpstreamError) {
    if (e.status === 403) return { title: "You are not authorized", message: "Your account does not have permission for this. Contact your administrator." };
    if (e.kind === "unreachable") return { title: "Service is temporarily unavailable", message: "We could not reach the version service. Try again in a moment." };
    return { title: "The request was not accepted", message: e.message };
  }
  console.error(e);
  return { title: "Something went wrong", message: "Try again. If it keeps happening, contact your administrator." };
}
