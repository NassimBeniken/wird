"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, Home, ListOrdered, Sprout } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/", label: "Accueil", icon: Home },
  { href: "/sourates", label: "Sourates", icon: ListOrdered },
  { href: "/signets", label: "Signets", icon: Bookmark },
  { href: "/progres", label: "Progrès", icon: Sprout },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <div className="min-h-dvh pb-[calc(env(safe-area-inset-bottom)+4.5rem)]">
      {children}
      <nav
        aria-label="Navigation principale"
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line/80 bg-background/92 backdrop-blur-md"
      >
        <ul className="mx-auto flex h-16 max-w-lg items-stretch">
          {TABS.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? path === "/" : path.startsWith(href);
            return (
              <li key={href} className="flex-1">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-full flex-col items-center justify-center gap-0.5 text-[12px] transition-colors",
                    active ? "text-lapis" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-[22px]" strokeWidth={active ? 2.1 : 1.7} />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <header className="mx-auto max-w-2xl px-5 pt-[calc(env(safe-area-inset-top)+2rem)] pb-4">
      <div className="flex items-end justify-between gap-4">
        <h1 className="font-serif text-[2rem] leading-tight">{title}</h1>
        {children}
      </div>
    </header>
  );
}
