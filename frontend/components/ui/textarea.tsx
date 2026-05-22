"use client";
import { forwardRef, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex w-full rounded-lg glass-inset px-3 py-2 text-sm text-fg",
      "placeholder:text-muted/70",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:border-brand/60",
      "disabled:cursor-not-allowed disabled:opacity-50",
      "min-h-[80px] resize-y",
      className
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";
