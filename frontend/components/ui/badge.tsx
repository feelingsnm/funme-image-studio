import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border",
  {
    variants: {
      variant: {
        default: "glass-inset text-fg border-gold-700/30",
        brand: "bg-gold-700/20 text-gold-200 border-gold-500/30",
        success: "bg-success/15 text-success border-success/30",
        danger: "bg-danger/15 text-danger border-danger/30",
        muted: "glass-inset text-muted border-gold-800/30",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
