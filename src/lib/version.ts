import type { Db } from "mongodb";
import { z } from "zod";
import type { createAudit } from "./audit";
import { UpstreamError, type Platform, type VersionInput, type VersionRecord } from "./upstream";

export const FIELDS = [
  ["latest_version_code", "Version code"],
  ["latest_version_name", "Version name"],
  ["update_title", "Update title"],
  ["update_message", "Update message"],
  ["update_url", "Update URL"],
  ["is_active", "Update popup"],
] as const satisfies readonly (readonly [keyof VersionInput, string])[];

const normalise = (s: string) => s.replace(/\r\n?/g, "\n").trim();
const text = (label: string, max: number) =>
  z.string().transform(normalise).pipe(z.string().min(1, `${label} is required`).max(max, `${label} is too long`));

export const versionSchema = z.object({
  is_active: z.boolean(),
  latest_version_code: text("Version code", 12).pipe(z.string().regex(/^\d+$/, "Version code must be digits only")),
  latest_version_name: text("Version name", 30),
  update_title: text("Update title", 120),
  update_message: text("Update message", 2000),
  update_url: text("Update URL", 500).pipe(z.url({ protocol: /^https$/, error: "Update URL must start with https://" })),
});

const pickInput = (r: VersionRecord) =>
  Object.fromEntries(
    FIELDS.map(([key]) => [key, key === "is_active" ? Boolean(r[key]) : normalise(String(r[key] ?? ""))]),
  ) as VersionInput;
const same = (a: VersionInput, b: VersionInput) => FIELDS.every(([key]) => a[key] === b[key]);

export type Lock = <T>(key: string, work: () => Promise<T>) => Promise<T | "busy">;

/** One save per platform at a time, across every running copy of the app. */
export function createLock(db: Db): Lock {
  const locks = db.collection<{ _id: string; expiresAt: Date }>("locks");
  return async (key, work) => {
    await locks.deleteOne({ _id: key, expiresAt: { $lte: new Date() } });
    try {
      await locks.insertOne({ _id: key, expiresAt: new Date(Date.now() + 90_000) });
    } catch (e) {
      if ((e as { code?: number }).code === 11000) return "busy";
      throw e;
    }
    try {
      return await work();
    } finally {
      // The work is done; a failed release must not replace its result. The lock expires by itself.
      await locks.deleteOne({ _id: key }).catch((e) => console.error("Could not release the save lock", e));
    }
  };
}

export type SaveResult = { result: "success" | "failed" | "unknown" | "stale" | "unchanged"; title: string; message: string; warning?: boolean };

export const showValue = (v: string | boolean) => (typeof v === "boolean" ? (v ? "On" : "Off") : v);

/** Carries a half-typed form over to newer saved values: typed fields stay, untouched ones update. */
export function rebase(draft: VersionInput, oldBase: VersionInput, newBase: VersionInput): VersionInput {
  return Object.fromEntries(FIELDS.map(([k]) => [k, draft[k] === oldBase[k] ? newBase[k] : draft[k]])) as VersionInput;
}
type Api = { get(): Promise<VersionRecord[]>; put(platform: Platform, input: VersionInput): Promise<void> };
type Request = { platform: Platform; input: VersionInput; expectedUpdatedAt: string | null; email: string };

const stale: SaveResult = { result: "stale", title: "Someone else changed these values", message: "Review the latest values, then publish again." };
const busy: SaveResult = { result: "stale", title: "Another update is in progress", message: "Wait a few seconds, then publish again." };

export async function saveVersion(
  request: Request,
  deps: { api: Api; audit: ReturnType<typeof createAudit>; lock: Lock },
): Promise<SaveResult> {
  const { platform, input, expectedUpdatedAt, email } = request;
  const { api, audit, lock } = deps;
  const read = async () => (await api.get()).find((r) => r.platform === platform);

  const outcome = await lock(platform, async (): Promise<SaveResult> => {
    const current = await read();
    if ((current?.updated_at ?? null) !== expectedUpdatedAt) return stale;
    const before = current ? pickInput(current) : null;
    if (before && same(before, input)) return { result: "unchanged", title: "Nothing to publish", message: "These values are already live." };

    let putError: UpstreamError | null = null;
    try {
      await api.put(platform, input);
    } catch (e) {
      if (!(e instanceof UpstreamError) || e.kind === "unauthorized") throw e;
      putError = e;
    }

    // From here the change may be live, so always record it and never throw for a failed re-read.
    let after: VersionRecord | undefined;
    let readFailed = false;
    if (putError?.kind !== "rejected") {
      try {
        after = await read();
      } catch {
        readFailed = true;
      }
    }

    let result: "success" | "failed" | "unknown";
    let error: string | null = null;
    let warning = false;
    // The server may save the other fields and keep its own popup setting.
    const onlyPopupDiffers =
      !!after && same({ ...pickInput(after), is_active: input.is_active }, input) && !(before && same({ ...input, is_active: before.is_active }, before));
    if (putError?.kind === "rejected") {
      result = "failed";
      error = putError.message;
    } else if (readFailed) {
      result = "unknown";
      error = "Could not confirm whether the change was applied";
    } else if (after && same(pickInput(after), input)) {
      result = "success";
    } else if (after && onlyPopupDiffers) {
      result = "success";
      warning = true;
      error = `Saved, but the update popup is now ${after.is_active ? "on" : "off"}. Check with your backend team.`;
    } else if (putError) {
      result = "unknown";
      error = "No answer from the server. The old values were still showing when we checked, so check again shortly.";
    } else {
      result = "failed";
      error = "The server accepted the request but the values did not change";
    }
    let title = "Update was not published";
    let message = error ?? "";
    if (result === "success") {
      title = warning ? "Published, but check the popup" : "Published successfully";
      message = warning
        ? `The update popup is still ${after?.is_active ? "on" : "off"}. Contact your backend team.`
        : "App users can now see the new values.";
    } else if (result === "unknown") {
      title = "Could not confirm the update";
      message = "Check the live values and the audit log before trying again.";
    } else if (putError?.status === 403) {
      title = "You are not authorized";
      message = "Your account does not have permission to publish updates. Contact your administrator.";
    } else if (!putError) {
      message = "The server accepted the request, but the values did not change. Contact your backend team.";
    }
    const entry = { email, platform, before, after: input, result, error };
    try {
      await audit.add(entry);
    } catch (e) {
      console.error("Audit write failed", JSON.stringify(entry), e);
      message += " It could not be recorded in the audit log, so tell your administrator.";
      warning = true;
    }
    return { result, title, message, warning };
  });

  return outcome === "busy" ? busy : outcome;
}
