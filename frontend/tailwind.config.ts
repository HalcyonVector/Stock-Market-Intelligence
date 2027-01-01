import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Coffee-brown ground with clay and brass (see docs/09-DESIGN-SYSTEM.md).
        base: { 950: "#170c08", 900: "#24140e", 800: "#2c170f", 700: "#472b1f" },
        // Accent: selection, links, buttons.
        clay: {
          200: "#ffe3c2",
          300: "#ffcf9a",
          400: "#ffb15c",
          500: "#b8592f",
          600: "#a04a22",
          700: "#7a3617",
          800: "#5c2c1a",
          900: "#3a1d12",
        },
        // Falling prices and errors only.
        crimson: {
          200: "#ffc3b0",
          300: "#ffa58b",
          400: "#ff8a69",
          500: "#e0573a",
          600: "#c2432c",
          700: "#8f2f1e",
          900: "#5a2015",
        },
        // Rising prices and success only.
        emerald: {
          200: "#c4f7cf",
          300: "#a5ebb8",
          400: "#7fdc9b",
          500: "#55b87a",
          600: "#3f9a63",
          700: "#2f7a4c",
          900: "#1f4a31",
        },
        amber: { 200: "#ffe2b0", 300: "#ffcf87", 400: "#ffb648", 500: "#e0952a", 600: "#b06f16" },
        // Extra chart series.
        tide: { 300: "#b5dbe6", 400: "#8fc6d6", 500: "#6aa9bc", 600: "#4b8497" },
        plum: { 300: "#e8bfd8", 400: "#d9a0c4", 500: "#b87ba2", 600: "#90587c" },
        ember: { 400: "#ff9a4a", 500: "#f0742e" },
        ink: {
          50: "#fff6ea",
          100: "#f7e6d2",
          200: "#ecd6bf",
          300: "#e0c3a6",
          400: "#d6b192",
          500: "#c89f80",
          600: "#b08a6c",
          700: "#7a5340",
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
