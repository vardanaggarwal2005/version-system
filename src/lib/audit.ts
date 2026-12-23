import type { Db } from "mongodb";
import type { Platform, VersionInput } from "./upstream";

export type AuditEntry = {
  id: string;
  at: Date;
  email: string;
  platform: Platform;
  before: VersionInput | null;
  after: VersionInput;
  result: "success" | "failed" | "unknown";
  error: string | null;
  environment?: string; // API host the change was sent to; missing on very old entries
};

/** A readable name for an API host. The host itself is shown beside it, so nothing is hidden. */
export function environmentName(host: string) {
  if (/^(localhost|127\.)/.test(host)) return "Local";
  if (/pre-?prod/i.test(host)) return "Pre-prod";
  if (/stag/i.test(host)) return "Staging";
  return host.startsWith("api.") ? "Production" : "Other";
}

/** Insert and read only: entries are never edited or removed. */
export function createAudit(db: Db, environment: string) {
  const col = db.collection<Omit<AuditEntry, "id">>("audit_log");
  return {
    async add(entry: Omit<AuditEntry, "id" | "at" | "environment">) {
      await col.insertOne({ ...entry, environment, at: new Date() });
    },
    async list(limit = 100): Promise<AuditEntry[]> {
      const docs = await col.find().sort({ at: -1, _id: -1 }).limit(limit).toArray();
      return docs.map(({ _id, ...rest }) => ({ id: _id.toString(), ...rest }));
    },
  };
}
