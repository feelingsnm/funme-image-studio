"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sparkles, LayoutTemplate, History } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/", label: "生成", icon: Sparkles },
  { href: "/poster", label: "海报", icon: LayoutTemplate },
  { href: "/history", label: "历史 & 收藏", icon: History },
];

export function TopNav() {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-30 glass-strong border-b border-gold-700/30">
      <div className="mx-auto max-w-[1600px] px-6 h-14 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-gold-300 to-gold-600 border border-gold-200/40 shadow-gold-glow flex items-center justify-center text-brand-fg font-bold text-xs">
            F
          </div>
          <div>
            <div className="text-sm font-semibold leading-none text-gold-100">Funme Image Studio</div>
            <div className="text-[10px] text-muted leading-none mt-0.5 tracking-wide">v2 · 模块化出图</div>
          </div>
        </Link>
        <nav className="flex items-center gap-1">
          {TABS.map((t) => {
            const active = pathname === t.href;
            const Icon = t.icon;
            return (
              <Link
                key={t.href}
                href={t.href}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-all",
                  active
                    ? "glass-selected text-gold-100"
                    : "text-muted hover:text-fg hover:bg-white/5"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
