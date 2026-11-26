/** RankUp design tokens. See frontend/README.md for what each colour is for. */
/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // "Aubergine & Sand" (owner's choice, 2026-11-26): dark plum, soft mauve accent,
        // clay-coloured rank pins, warm sand text. No blue, no bright green, no pure white.
        // "white" is redefined as the warm sand off-white, so every bg-white/x tint,
        // border-white/x hairline and text-white follows the palette automatically.
        white: "#ECE4DA",
        black: "#0B080C",
        // Background shades: ink-950 is the page, the others are raised surfaces.
        ink: {
          700: "#2C2430",
          800: "#211B24",
          900: "#131015",
          950: "#19151B",
        },
        // Hairline borders of panels.
        line: "rgb(236 228 218 / 0.09)",
        // Text: headings, body/secondary, hints. Warm sand, never pure white.
        fg: {
          DEFAULT: "#ECE4DA",
          2: "#B5AAA3",
          3: "#8F8480",
        },
        // Mauve: links, active states, primary buttons.
        brand: {
          50: "#F8EEF3",
          100: "#EFDDE7",
          200: "#E2C3D4",
          300: "#D3A2BD", // links and active text on the dark background
          400: "#BF87A6",
          500: "#A7708F", // primary button fill (with dark text)
          600: "#8A5A75",
          700: "#6F475E",
          800: "#553647",
          900: "#3A2531",
        },
        // Clay: taxi ranks, "show my location", the logo's chevrons.
        accent: {
          100: "#F5E6D8",
          300: "#E0B48F",
          400: "#D49C70",
          500: "#C98C62",
          700: "#8F5A36",
        },
        // Status colours, muted to suit the palette. The 300 shade is the text/icon colour
        // on the dark background; use the 400 shade at low opacity (e.g. bg-verified-400/10) as a tint.
        verified: { 50: "#F4F3E6", 300: "#C9C59A", 400: "#B8B48C", 700: "#6B6A45" },
        caution: { 50: "#FBF2E2", 300: "#E6C07C", 400: "#DCAE63", 700: "#8A6424" },
        danger: { 50: "#FBEDEB", 300: "#E39087", 400: "#CF6A5F", 600: "#AC3D36", 700: "#8A2F29" },
        info: { 50: "#F2EFF6", 300: "#C4BBD3", 400: "#9C92B0", 700: "#5E5670" },
      },
      borderRadius: {
        btn: "0.75rem",
        card: "1rem",
        "card-lg": "1.5rem",
      },
      boxShadow: {
        // Soft drop shadow + a 1px top highlight: a quiet raised panel.
        glass: "0 10px 32px -18px rgba(5, 3, 6, 0.8), inset 0 1px 0 0 rgba(236, 228, 218, 0.05)",
        // Selected chips and pins: a thin mauve outline, no neon glow.
        glow: "0 0 0 1px rgba(211, 162, 189, 0.45), 0 6px 18px -10px rgba(5, 3, 6, 0.9)",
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
