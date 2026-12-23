"use client";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto w-full max-w-lg p-4">
      <Alert variant="destructive">
        <AlertTitle>This page could not load</AlertTitle>
        <AlertDescription>
          Check that the database is running, then try again.
          <Button variant="outline" size="sm" className="mt-3" onClick={() => retry()}>Try again</Button>
        </AlertDescription>
      </Alert>
    </main>
  );
}
