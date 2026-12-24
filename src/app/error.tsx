"use client";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto w-full max-w-lg p-4">
      <Alert variant="destructive">
        <AlertTitle>This page could not load</AlertTitle>
        <AlertDescription>
          Something went wrong on our side. Try again in a moment. If it keeps happening, contact your administrator.
          <Button variant="outline" size="sm" className="mt-3" onClick={() => retry()}>Try again</Button>
        </AlertDescription>
      </Alert>
    </main>
  );
}
