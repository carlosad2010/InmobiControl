"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function Nav({ enlaces }: { enlaces: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav className="flex flex-wrap gap-1">
      {enlaces.map((e) => {
        const activo = e.href === "/" ? path === "/" : path.startsWith(e.href);
        return (
          <Link
            key={e.href}
            href={e.href}
            aria-current={activo ? "page" : undefined}
            className="rounded-lg px-3 py-1.5 text-[15px] transition-colors hover:text-white"
            style={activo ? { background: "#fff", color: "var(--brand)", fontWeight: 700 } : { color: "var(--leaf-light)" }}
          >
            {e.label}
          </Link>
        );
      })}
    </nav>
  );
}
