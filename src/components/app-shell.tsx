"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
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
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [path]);

  // The window itself never scrolls: only the content area does, and the tab bar
  // sits under it in the normal flow. A position: fixed bar drifts up the screen
  // on iOS home-screen apps once the page has scrolled.
  return (
    <div className="fixed inset-0 flex flex-col bg-background rail:flex-row">
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {children}
      </div>
      <nav
        aria-label="Navigation principale"
        className={cn(
          "safe-bottom shrink-0 border-t border-line/80 bg-background",
          // On iPhone Duo, Apple puts the tab bar at the bottom of a strip on the right, within thumb reach.
          "rail:flex rail:w-[calc(4.5rem+env(safe-area-inset-right))] rail:flex-col rail:justify-end rail:border-t-0 rail:border-l rail:pt-[env(safe-area-inset-top)] rail:pr-[env(safe-area-inset-right)] rail:pb-[calc(env(safe-area-inset-bottom)+0.75rem)]",
        )}
      >
        <ul className="mx-auto flex h-16 max-w-lg items-stretch rail:h-auto rail:w-full rail:flex-col rail:gap-1">
          {TABS.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? path === "/" : path.startsWith(href);
            return (
              <li key={href} className="flex-1">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-full flex-col items-center justify-center gap-0.5 text-[12px] transition-colors rail:h-16 rail:text-[11px]",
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
