import { z } from "zod";

export type Env = { apiBaseUrl: string; allowedEmails: string[]; mongodbUri: string; readOnly: boolean };

const schema = z.object({
  API_BASE_URL: z.url({ error: "API_BASE_URL must be a URL" }),
  ALLOWED_EMAILS: z.string({ error: "ALLOWED_EMAILS is required" }),
  MONGODB_URI: z.string({ error: "MONGODB_URI is required" }).startsWith("mongodb", "MONGODB_URI must start with mongodb"),
  // Anything but true or false is refused: a typo must not quietly allow updates.
  READ_ONLY: z.string().trim().toLowerCase().pipe(z.enum(["true", "false", ""], { error: "READ_ONLY must be true or false" })).optional(),
});

export function parseEnv(source: Record<string, string | undefined>): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) throw new Error(parsed.error.issues.map((i) => i.message).join("; "));
  const allowedEmails = parsed.data.ALLOWED_EMAILS.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (allowedEmails.length === 0) throw new Error("ALLOWED_EMAILS must list at least one email");
  return { apiBaseUrl: parsed.data.API_BASE_URL.replace(/\/+$/, ""), allowedEmails, mongodbUri: parsed.data.MONGODB_URI, readOnly: parsed.data.READ_ONLY === "true" };
}
