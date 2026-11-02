/** RankUp design tokens. See frontend/README.md for what each colour is for. */
/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#EEF3FF",
          100: "#DCE6FE",
          200: "#BBCDFC",
          600: "#2748B5",
          700: "#1E3A8A", // primary
          800: "#182F70",
          900: "#0F1F4D",
        },
        accent: {
          100: "#FEF3C7",
          400: "#FBBF24",
          500: "#F59E0B", // taxi amber
          700: "#B45309", // amber text that passes contrast on white
        },
        verified: { 50: "#ECFDF3", 700: "#15803D" },
        caution: { 50: "#FFF7ED", 700: "#B45309" },
        danger: { 50: "#FEF2F2", 700: "#B91C1C" },
        info: { 50: "#F0F9FF", 700: "#0369A1" },
      },
      fontFamily: {
        // System fonts: no download, fast on low-end phones.
        sans: [
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};
