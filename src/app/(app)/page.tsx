import { redirect } from "next/navigation";
import { PageTitle } from "@/components/page-title";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AuthError } from "@/lib/auth";
import { versionProblem, type Problem } from "@/lib/problem";
import { getDeps, requireSession } from "@/lib/server";
import type { VersionRecord } from "@/lib/upstream";
import { UpdateForm } from "./update-form";

export default async function VersionsPage() {
  const session = await requireSession();
  let records: VersionRecord[] = [];
  let error: Problem | null = null;
  let signedOut = false;
  let readOnly = true; // until the settings say otherwise
  try {
    const { auth, upstream, env } = await getDeps();
    readOnly = env.readOnly;
    records = await auth.withToken(session.id, (token) => upstream.getVersions(token));
  } catch (e) {
    signedOut = e instanceof AuthError && e.code === "signed_out";
    if (!signedOut) error = versionProblem(e);
  }
  if (signedOut) redirect("/login");

  return (
    <>
      <PageTitle title="Versions" description="Control which update popup your app users see." />
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>{error.title}</AlertTitle>
          <AlertDescription>
            {error.message}
            <span className="mt-1 block">Reload the page to try again.</span>
          </AlertDescription>
        </Alert>
      ) : (
        <UpdateForm records={records} readOnly={readOnly} />
      )}
    </>
  );
}
