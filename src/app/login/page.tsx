import { redirect } from "next/navigation";
import { currentSession, getDeps } from "@/lib/server";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await currentSession()) redirect("/");
  const apiHost = new URL((await getDeps()).env.apiBaseUrl).host;
  return (
    <main className="grid flex-1 lg:grid-cols-[1.1fr_1fr]">
      <div className="hidden flex-col justify-between border-r bg-tint p-8 lg:flex">
        <p className="font-heading text-lg font-semibold">App versions</p>
        <div>
          <p className="max-w-md font-heading text-4xl leading-[1.15] font-semibold tracking-tight">
            Decide what your app users see next.
          </p>
          <p className="mt-3 max-w-sm text-muted-foreground">
            Publish the update popup for Android and iOS, with a record of every change.
          </p>
        </div>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <span aria-hidden className="size-2 rounded-full bg-emerald-500" />
          Connected to {apiHost}
        </p>
      </div>
      <div className="grid place-items-center bg-card p-6">
        <div className="grid w-full max-w-xs gap-4">
          <p className="font-heading text-lg font-semibold text-primary lg:hidden">App versions</p>
          <div>
            <h1 className="font-heading text-2xl font-semibold tracking-tight">Sign in</h1>
            <p className="text-sm text-muted-foreground">We email a one-time code to your team address.</p>
          </div>
          <LoginForm />
          <p className="text-sm break-all text-muted-foreground lg:hidden">Connected to {apiHost}</p>
        </div>
      </div>
    </main>
  );
}
