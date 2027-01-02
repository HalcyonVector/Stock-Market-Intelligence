import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Near-black with a red accent (see docs/09-DESIGN-SYSTEM.md).
        base: { 950: "#0a0506", 900: "#120709", 800: "#1a0b0e", 700: "#2a141a" },
        // Accent: the open tab, chosen options, buttons and links.
        clay: {
          200: "#ffd3da",
          300: "#ffa3b1",
          400: "#ff6b81",
          500: "#e11d3a",
          600: "#b01228",
          700: "#7d0d1d",
          800: "#4d0b16",
          900: "#2a0d12",
        },
        // Falling prices and errors only.
        crimson: {
          200: "#ffb3bf",
          300: "#ff7f92",
          400: "#ff4d6a",
          500: "#e11d3a",
          600: "#b01228",
          700: "#7d0d1d",
          900: "#3a0a12",
        },
        // Extra chart series.
        tide: { 300: "#a9d0ff", 400: "#60a5fa", 500: "#3b82f6", 600: "#2563c9" },
        plum: { 300: "#dcc8ff", 400: "#b794f6", 500: "#8b5cf6", 600: "#6d3fd1" },
        ember: { 400: "#ff7849", 500: "#f5512e" },
        ink: {
          50: "#fffafb",
          100: "#f5eef0",
          200: "#e0d3d7",
          300: "#c9b8bd",
          400: "#b3a1a6",
          500: "#a08a8f",
          600: "#8a7479",
          700: "#4a3b3f",
        },
      },
      borderRadius: { md: "3px", lg: "4px", xl: "4px", "2xl": "4px", "3xl": "4px" },
      fontFamily: {
        sans: ["var(--font-ui)", "ui-sans-serif", "system-ui", "Segoe UI", "sans-serif"],
        // Figures use the same face with fixed-width digits (see .font-mono in globals.css).
        mono: ["var(--font-ui)", "ui-sans-serif", "system-ui", "Segoe UI", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
