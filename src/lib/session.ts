import { randomBytes } from "node:crypto";
import type { Db } from "mongodb";
import type { Tokens } from "./upstream";

export const SESSION_SECONDS = 24 * 60 * 60;
export type Session = Tokens & { id: string; email: string; deviceId: string };
type Doc = Tokens & { _id: string; email: string; deviceId: string; expiresAt: Date };

export function createSessions(db: Db) {
  const col = db.collection<Doc>("sessions");
  return {
    async create(email: string, tokens: Tokens, deviceId: string) {
      const id = randomBytes(32).toString("base64url");
      await col.insertOne({ _id: id, email, deviceId, ...tokens, expiresAt: new Date(Date.now() + SESSION_SECONDS * 1000) });
      return id;
    },
    async get(id: string, now = new Date()): Promise<Session | null> {
      const doc = await col.findOne({ _id: id, expiresAt: { $gt: now } });
      if (!doc) return null;
      const { email, deviceId, accessToken, refreshToken } = doc;
      return { id, email, deviceId, accessToken, refreshToken };
    },
    async setTokens(id: string, tokens: Tokens) {
      await col.updateOne({ _id: id }, { $set: tokens });
    },
    async delete(id: string) {
      await col.deleteOne({ _id: id });
    },
  };
}
