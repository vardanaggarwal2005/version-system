import { LogOutIcon, RocketIcon } from "lucide-react";
import { Fragment } from "react";
import { Nav } from "@/components/nav";
import { getDeps, requireSession } from "@/lib/server";
import { signOutAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  // Shows which API this copy is connected to, so nobody publishes to the wrong one.
  const apiHost = new URL((await getDeps()).env.apiBaseUrl).host;
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      {/* The outer header paints the full page height; the inner block stays in view while scrolling. */}
      <header className="border-b bg-card lg:border-r lg:border-b-0 lg:w-60 lg:shrink-0">
        <div className="flex items-center gap-3 px-4 py-2 lg:sticky lg:top-0 lg:h-dvh lg:flex-col lg:items-stretch lg:gap-4 lg:overflow-y-auto lg:px-3 lg:py-4">
          <div className="min-w-0 lg:contents">
            <p className="flex items-center gap-3 font-heading text-base leading-tight font-semibold lg:px-1">
              <span aria-hidden className="hidden size-9 place-items-center rounded-lg bg-primary text-primary-foreground lg:grid">
                <RocketIcon className="size-5" />
              </span>
              App versions
            </p>
            <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground lg:order-2 lg:mt-auto lg:block lg:rounded-xl lg:border lg:border-border lg:bg-muted/60 lg:p-3">
              <p className="flex shrink-0 items-center gap-2">
                <span aria-hidden className="size-2 rounded-full bg-emerald-500" />
                <span className="sr-only lg:not-sr-only">Connected to</span>
              </p>
              <p className="min-w-0 truncate lg:mt-1 lg:text-xs lg:leading-snug lg:whitespace-normal lg:text-foreground">
                {apiHost.split(".").map((part, i) => (
                  <Fragment key={i}>{i > 0 && <><wbr />.</>}{part}</Fragment>
                ))}
              </p>
            </div>
          </div>
          <Nav />
          <div className="ml-auto flex shrink-0 items-center gap-3 lg:order-3 lg:ml-0 lg:border-t lg:border-border lg:pt-3">
            <span aria-hidden className="hidden size-8 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground font-heading text-sm font-semibold uppercase sm:grid">
              {session.email[0]}
            </span>
            <span className="hidden min-w-0 flex-1 leading-tight sm:block" title={session.email}>
              <span className="block truncate text-sm">{session.email.split("@")[0]}</span>
              <span className="block truncate text-xs text-muted-foreground">{session.email.split("@")[1]}</span>
            </span>
            <form action={signOutAction}>
              <button type="submit" aria-label="Sign out" title="Sign out"
                className="grid size-11 place-items-center rounded-lg text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                <LogOutIcon aria-hidden className="size-5" />
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="min-w-0 flex-1">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-4 px-4 pt-4 pb-24 sm:px-6 lg:py-6">{children}</div>
      </main>
    </div>
  );
}
