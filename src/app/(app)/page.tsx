import { redirect } from "next/navigation";
import { PageTitle } from "@/components/page-title";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AuthError } from "@/lib/auth";
import { friendly, getDeps, requireSession } from "@/lib/server";
import type { VersionRecord } from "@/lib/upstream";
import { UpdateForm } from "./update-form";

export default async function VersionsPage() {
  const session = await requireSession();
  let records: VersionRecord[] = [];
  let error = "";
  let signedOut = false;
  let readOnly = true; // until the settings say otherwise
  try {
    const { auth, upstream, env } = await getDeps();
    readOnly = env.readOnly;
    records = await auth.withToken(session.id, (token) => upstream.getVersions(token));
  } catch (e) {
    signedOut = e instanceof AuthError && e.code === "signed_out";
    if (!signedOut) error = friendly(e);
  }
  if (signedOut) redirect("/login");

  return (
    <>
      <PageTitle title="Versions" description="Control which update popup your app users see." />
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Could not load the current versions</AlertTitle>
          <AlertDescription>{error}. Reload the page to try again.</AlertDescription>
        </Alert>
      ) : (
        <UpdateForm records={records} readOnly={readOnly} />
      )}
    </>
  );
}
