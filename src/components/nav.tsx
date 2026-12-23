"use client";

import { HistoryIcon, SmartphoneIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const links = [["/", "Versions", SmartphoneIcon], ["/audit", "Audit log", HistoryIcon]] as const;

export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 gap-1 border-t border-border bg-card px-3 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] lg:static lg:flex lg:flex-col lg:border-0 lg:bg-transparent lg:p-0">
      {links.map(([href, label, Icon]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
          className={cn(
            "flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm lg:min-h-9 lg:justify-start lg:gap-3 text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
            path === href && "bg-accent font-medium text-accent-foreground hover:bg-accent hover:text-accent-foreground",
          )}>
          <Icon aria-hidden className="size-4" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
