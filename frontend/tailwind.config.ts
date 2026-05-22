import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "hsl(var(--bg))",
        surface: "hsl(var(--surface))",
        card: "hsl(var(--card))",
        border: "hsl(var(--border))",
        fg: "hsl(var(--fg))",
        muted: "hsl(var(--muted))",
        brand: {
          DEFAULT: "hsl(var(--brand))",
          fg: "hsl(var(--brand-fg))",
          glow: "hsl(var(--gold-glow))",
        },
        gold: {
          50: "hsl(42, 90%, 90%)",
          100: "hsl(42, 80%, 78%)",
          200: "hsl(40, 75%, 70%)",
          300: "hsl(40, 70%, 60%)",
          400: "hsl(40, 65%, 52%)",
          500: "hsl(38, 60%, 44%)",
          600: "hsl(36, 55%, 36%)",
          700: "hsl(34, 50%, 28%)",
          800: "hsl(32, 45%, 20%)",
          900: "hsl(30, 40%, 12%)",
        },
        danger: "hsl(var(--danger))",
        success: "hsl(var(--success))",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      fontSize: {
        display: ["3.75rem", { lineHeight: "1.05", letterSpacing: "-0.02em" }],
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.125rem",
      },
      boxShadow: {
        card: "0 8px 24px -6px rgba(0, 0, 0, 0.4)",
        pop: "0 16px 48px -10px rgba(0, 0, 0, 0.6)",
        "gold-glow": "0 0 24px -4px hsla(40, 80%, 50%, 0.4)",
      },
      backdropBlur: {
        xs: "4px",
      },
      keyframes: {
        "shimmer": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.6" },
        },
      },
      animation: {
        shimmer: "shimmer 2.5s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
