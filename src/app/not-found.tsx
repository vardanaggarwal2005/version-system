import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid flex-1 place-items-center p-6 text-center">
      <div className="grid justify-items-center gap-2">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">Page not found</h1>
        <p className="max-w-xs text-sm text-muted-foreground">The page you are looking for does not exist or has moved.</p>
        <Link href="/" className={buttonVariants({ size: "lg", className: "mt-2" })}>Go to Versions</Link>
      </div>
    </main>
  );
}
