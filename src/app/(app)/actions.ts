"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { AuthError } from "@/lib/auth";
import { versionProblem } from "@/lib/problem";
import { getDeps, requireSession, SESSION_COOKIE } from "@/lib/server";
import { saveVersion, versionSchema, type SaveResult } from "@/lib/version";

const requestSchema = z.object({
  platform: z.enum(["ANDROID", "IOS"]),
  input: versionSchema,
  expectedUpdatedAt: z.string().nullable(),
});

export async function saveAction(raw: unknown): Promise<SaveResult> {
  const session = await requireSession();
  const request = requestSchema.safeParse(raw);
  if (!request.success) return { result: "failed", title: "Check the form", message: request.error.issues[0].message };
  let signedOut = false;
  try {
    const { auth, upstream, audit, lock } = await getDeps();
    return await auth.withToken(session.id, (token) =>
      saveVersion(
        { ...request.data, email: session.email },
        {
          audit,
          lock,
          api: { get: () => upstream.getVersions(token), put: (platform, input) => upstream.updateVersion(token, platform, input) },
        },
      ),
    );
  } catch (e) {
    signedOut = e instanceof AuthError && e.code === "signed_out";
    if (!signedOut) return { result: "failed", ...versionProblem(e) };
  }
  redirect("/login");
}

export async function signOutAction() {
  const jar = await cookies();
  const id = jar.get(SESSION_COOKIE)?.value;
  if (id) await (await getDeps()).auth.signOut(id);
  jar.delete(SESSION_COOKIE);
  redirect("/login");
}
