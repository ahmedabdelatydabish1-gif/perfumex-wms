const colors = require("tailwindcss/colors");

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{html,ts}",
  ],
  theme: {
    extend: {
      colors: {
        gray: colors.slate,
        brand: {
          DEFAULT: "#0f172a",
          50: "#f8fafc",
          100: "#f1f5f9",
          200: "#e2e8f0",
          300: "#cbd5e1",
          400: "#94a3b8",
          500: "#64748b",
          600: "#475569",
          700: "#334155",
          800: "#1e293b",
          900: "#0f172a",
          950: "#020617",
        },
        accent: {
          DEFAULT: "#c5a059",
          50: "#fbf8f2",
          100: "#f6f0e2",
          200: "#eddcc2",
          300: "#e1c39a",
          400: "#d4af37",
          500: "#c5a059",
          600: "#b38e45",
          700: "#957134",
          800: "#7a5b2e",
          900: "#644b28",
          950: "#372712",
        },
      },
      fontFamily: {
        sans: ["Plus Jakarta Sans", "IBM Plex Sans Arabic", "sans-serif"],
      },
      boxShadow: {
        card: "0 0 0 1px rgba(226, 232, 240, 0.8), 0 2px 4px 0 rgba(15, 23, 42, 0.04)",
        elevated: "0 10px 25px -5px rgba(15, 23, 42, 0.08), 0 8px 10px -6px rgba(15, 23, 42, 0.04)",
      },
    },
  },
  plugins: [],
}
