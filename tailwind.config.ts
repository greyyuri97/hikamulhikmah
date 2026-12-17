import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "color-mix(in srgb, var(--bg-primary) calc(<alpha-value> * 100%), transparent)",
        surface: "color-mix(in srgb, var(--bg-surface) calc(<alpha-value> * 100%), transparent)",
        line: "color-mix(in srgb, var(--border) calc(<alpha-value> * 100%), transparent)",
        ink: "color-mix(in srgb, var(--text-primary) calc(<alpha-value> * 100%), transparent)",
        muted: "color-mix(in srgb, var(--text-secondary) calc(<alpha-value> * 100%), transparent)",
        accent: "color-mix(in srgb, var(--accent-primary) calc(<alpha-value> * 100%), transparent)",
        "accent-hover": "color-mix(in srgb, var(--accent-hover) calc(<alpha-value> * 100%), transparent)",
      },
      fontFamily: {
        arabic: ["var(--font-amiri)", "serif"],
        ruqaa: ["var(--font-ruqaa)", "serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
    },
  },
} satisfies Config;
