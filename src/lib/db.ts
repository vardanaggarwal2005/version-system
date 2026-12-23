import { MongoClient, type Db } from "mongodb";

export async function openDb(uri: string): Promise<Db> {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
  await client.connect();
  const db = client.db();
  await Promise.all([
    db.collection("challenges").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("attempts").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("attempts").createIndex({ key: 1 }),
    db.collection("audit_log").createIndex({ at: -1 }),
  ]);
  return db;
}
