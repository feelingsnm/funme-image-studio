"use client";
import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface CollapsibleProps {
  title: string;
  defaultOpen?: boolean;
  hint?: string;
  children: ReactNode;
  className?: string;
}

export function Collapsible({
  title,
  defaultOpen = false,
  hint,
  children,
  className,
}: CollapsibleProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={cn("rounded-xl glass-inset overflow-hidden", className)}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-white/5 transition-colors"
      >
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-fg">{title}</span>
          {hint && <span className="text-xs text-muted">· {hint}</span>}
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 text-muted transition-transform",
            open && "rotate-180 text-brand"
          )}
        />
      </button>
      {open && <div className="px-4 pb-4 pt-1 border-t border-gold-800/30">{children}</div>}
    </div>
  );
}
