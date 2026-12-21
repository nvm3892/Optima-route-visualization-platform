import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Light, minimal surface palette (replaces the old dark dashboard look).
        surface: {
          50: "#fafaf9",
          100: "#f5f5f4",
          200: "#e7e5e4",
          900: "#1c1c1a",
          950: "#141413",
        },
        panel: {
          DEFAULT: "#ffffff",
          light: "#f7f7f5",
          border: "#e5e5e2",
        },
        // Optima brand green — used sparingly as the single accent color.
        brand: {
          50: "#f0f9f0",
          100: "#dcf1dc",
          200: "#b8e3b8",
          300: "#8ccf8d",
          400: "#5bb75f",
          500: "#3a9f42",
          600: "#2c8034",
          700: "#25652b",
          800: "#1f5024",
          900: "#1a421f",
        },
        accent: {
          DEFAULT: "#2c8034",
          glow: "#3a9f42",
          amber: "#d97706",
          rose: "#e11d48",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      boxShadow: {
        glow: "0 0 0 3px rgba(44, 128, 52, 0.15)",
        panel: "0 1px 2px rgba(20, 20, 19, 0.04), 0 8px 24px rgba(20, 20, 19, 0.06)",
      },
      keyframes: {
        pulseRing: {
          "0%": { transform: "scale(0.9)", opacity: "0.7" },
          "70%": { transform: "scale(1.8)", opacity: "0" },
          "100%": { transform: "scale(1.8)", opacity: "0" },
        },
      },
      animation: {
        pulseRing: "pulseRing 1.8s ease-out infinite",
      },
    },
  },
  plugins: [],
};
export default config;
