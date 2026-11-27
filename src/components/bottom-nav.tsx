"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Diário", icon: "M4 5h16M4 12h16M4 19h10" },
  { href: "/history", label: "Histórico", icon: "M4 20V10m6 10V4m6 16v-7m4 7H2" },
  { href: "/profile", label: "Perfil", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0" },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-surface/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-lg grid-cols-4 items-center px-2">
        {LINKS.slice(0, 1).map((l) => <NavLink key={l.href} {...l} active={pathname === l.href} />)}
        <Link
          href="/add"
          aria-label="Adicionar refeição"
          className="mx-auto -mt-6 flex size-14 items-center justify-center rounded-full bg-accent text-accent-ink shadow-lg ring-4 ring-bg"
        >
          <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </Link>
        {LINKS.slice(1).map((l) => <NavLink key={l.href} {...l} active={pathname.startsWith(l.href)} />)}
      </div>
    </nav>
  );
}

function NavLink({ href, label, icon, active }: { href: string; label: string; icon: string; active: boolean }) {
  return (
    <Link
      href={href}
      className={`flex flex-col items-center gap-0.5 py-2.5 text-xs ${active ? "text-accent" : "text-text-3"}`}
    >
      <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <path d={icon} />
      </svg>
      {label}
    </Link>
  );
}
