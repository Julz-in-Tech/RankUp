/** RankUp design tokens. See frontend/README.md for what each colour is for. */
/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // The app has ONE dark "glass" look (no light/dark switch).
        // Background shades: ink-950 is the page, the others are raised surfaces.
        ink: {
          700: "#1A2340",
          800: "#111833",
          900: "#0A0F1F",
          950: "#05070F",
        },
        // Hairline borders of glass panels.
        line: "rgb(255 255 255 / 0.1)",
        // Text: headings, body/secondary, hints.
        fg: {
          DEFAULT: "#F1F5F9",
          2: "#CBD5E1",
          3: "#94A3B8",
        },
        brand: {
          50: "#EEF3FF",
          100: "#DCE6FE",
          200: "#BBCDFC",
          300: "#93B4FF", // links and active text on dark backgrounds
          400: "#6E8FF5",
          500: "#4466E0",
          600: "#2748B5",
          700: "#1E3A8A", // primary
          800: "#182F70",
          900: "#0F1F4D",
        },
        accent: {
          100: "#FEF3C7",
          300: "#FCD34D", // amber text on dark backgrounds
          400: "#FBBF24",
          500: "#F59E0B", // taxi amber
          700: "#B45309", // amber text that passes contrast on white
        },
        // Status colours: the 300 shade is the text/icon colour on the dark
        // background; use the 400 shade at low opacity (e.g. bg-verified-400/10) as a tint.
        verified: { 50: "#ECFDF3", 300: "#6EE7A8", 400: "#34D399", 700: "#15803D" },
        caution: { 50: "#FFF7ED", 300: "#FDBA74", 400: "#FB923C", 700: "#B45309" },
        danger: { 50: "#FEF2F2", 300: "#FCA5A5", 400: "#F87171", 600: "#B91C1C", 700: "#991B1B" },
        info: { 50: "#F0F9FF", 300: "#7DD3FC", 400: "#38BDF8", 700: "#0369A1" },
      },
      borderRadius: {
        btn: "0.75rem",
        card: "1rem",
        "card-lg": "1.5rem",
      },
      boxShadow: {
        // Soft drop shadow + a 1px top highlight: makes a panel look like glass.
        glass: "0 10px 40px -16px rgba(0, 0, 0, 0.7), inset 0 1px 0 0 rgba(255, 255, 255, 0.06)",
        glow: "0 0 0 1px rgba(147, 180, 255, 0.35), 0 8px 30px -8px rgba(68, 102, 224, 0.6)",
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
