import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SectionProps {
  step: string;
  title: string;
  description?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}

/** 9 模块统一外壳 · 编号 + 标题 + 内容区(液态玻璃) */
export function Section({
  step,
  title,
  description,
  hint,
  children,
  className,
  action,
}: SectionProps) {
  return (
    <section className={cn("glass rounded-2xl overflow-hidden", className)}>
      <header className="flex items-start justify-between gap-4 px-5 pt-5 pb-3 border-b border-gold-800/30">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-mono text-brand/80 tracking-widest">{step}</span>
            <h2 className="text-base font-semibold tracking-tight text-fg">{title}</h2>
          </div>
          {description && (
            <p className="mt-1 text-sm text-muted">{description}</p>
          )}
          {hint && (
            <p className="mt-1 text-xs text-muted/70 italic">{hint}</p>
          )}
        </div>
        {action && <div>{action}</div>}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}
