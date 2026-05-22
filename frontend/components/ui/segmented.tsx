"use client";
import { cn } from "@/lib/utils";

interface SegmentedProps<T extends string | number> {
  options: { value: T; label: string; disabled?: boolean }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: "sm" | "md";
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  className,
  size = "md",
}: SegmentedProps<T>) {
  return (
    <div
      className={cn(
        "inline-flex rounded-xl glass-inset p-1 gap-0.5",
        className
      )}
      role="radiogroup"
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={String(opt.value)}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={opt.disabled}
            onClick={() => onChange(opt.value)}
            className={cn(
              "rounded-lg font-medium transition-all active:scale-95",
              size === "sm" ? "h-8 px-3.5 text-xs" : "h-10 px-5 text-sm",
              selected
                ? "text-gold-50 bg-gradient-to-b from-gold-500/40 to-gold-700/45 border border-gold-300/50 shadow-[inset_0_1px_0_hsla(40,100%,85%,0.2),0_3px_12px_-3px_hsla(40,80%,50%,0.45)]"
                : "text-muted hover:text-gold-100 hover:bg-white/5",
              opt.disabled && "cursor-not-allowed opacity-40"
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
