"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenText, ListTodo, Wallet, type LucideIcon } from "lucide-react";
import { FUND_BASE_PATH, isFundPath } from "@/lib/app-links";

type Tab = {
  href: string;
  label: string;
  icon: LucideIcon;
  match: (pathname: string) => boolean;
  /** App thu chi nằm ở container khác, phải tải lại trang chứ không điều hướng trong Next. */
  external?: boolean;
};

const TABS: Tab[] = [
  { href: "/", label: "Học", icon: BookOpenText, match: (p) => p === "/" || p.startsWith("/decks") },
  { href: "/todos", label: "Việc cần làm", icon: ListTodo, match: (p) => p.startsWith("/todos") },
  { href: FUND_BASE_PATH, label: "Thu chi", icon: Wallet, match: isFundPath, external: true },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-indigo-950/5 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-md items-stretch">
        {TABS.map((tab) => {
          const active = tab.match(pathname);
          const className = `flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-medium transition-colors ${
            active ? "text-brand-dark" : "text-foreground/40"
          }`;
          const content = (
            <>
              <tab.icon className="size-5" strokeWidth={active ? 2.5 : 2} />
              {tab.label}
            </>
          );

          return tab.external ? (
            <a key={tab.href} href={tab.href} className={className}>
              {content}
            </a>
          ) : (
            <Link key={tab.href} href={tab.href} className={className}>
              {content}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
