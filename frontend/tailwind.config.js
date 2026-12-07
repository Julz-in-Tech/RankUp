/** RankUp design tokens. See frontend/README.md for what each colour is for. */
/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // "Navy, white and a touch of pink" (owner's choice, 2026-12-07): a minimal light look.
        // Navy carries the text and actions, the page is white, and pink is kept for the few
        // things to look at (rank pins, the active tab, the logo, your route).
        // "white" stays the name of the TINT colour used for hairlines and quiet fills
        // (bg-white/5, border-white/10), so on this light page it is navy.
        white: "#14213D",
        black: "#0B1530",
        // Backgrounds: ink-950 is the page, the others are quiet raised fills.
        ink: {
          700: "#E3E7EE",
          800: "#F3F5F9",
          900: "#FFFFFF",
          950: "#FFFFFF",
        },
        // Hairline borders of panels.
        line: "#E3E7EE",
        // Text: headings, secondary, hints (all pass WCAG AA on white).
        fg: {
          DEFAULT: "#14213D",
          2: "#4A5570",
          3: "#677189",
        },
        // Navy: links, active states, primary buttons.
        brand: {
          50: "#EEF1F7",
          100: "#DCE2EE",
          200: "#3A4F7E", // link hover
          300: "#24365F", // links, icons and active text
          400: "#22345C", // primary button hover
          500: "#14213D", // primary button fill (white text)
          600: "#0B1530",
          700: "#0B1530",
          800: "#0B1530",
          900: "#0B1530",
        },
        // Pink: the touch of colour. Rank pins, "show my location", the logo.
        accent: {
          100: "#FDE8F0",
          300: "#C9306A", // pink text and icons on white
          400: "#E5487F",
          500: "#E5487F",
          700: "#9E2350",
        },
        // Status colours. The 300 shade is text/icons on white; the 400 shade is for tints
        // at low opacity (e.g. bg-verified-400/10).
        verified: { 50: "#EEF6F1", 300: "#2F6B4A", 400: "#4E9A6F", 700: "#1F4A33" },
        caution: { 50: "#FBF3E4", 300: "#8A5A0B", 400: "#E0A43A", 700: "#6B4508" },
        danger: { 50: "#FCEDEC", 300: "#B42F27", 400: "#E05A50", 600: "#C0362D", 700: "#9A2A23" },
        info: { 50: "#EFF1F7", 300: "#4A5570", 400: "#8A93AB", 700: "#2E3750" },
      },
      borderRadius: {
        btn: "0.75rem",
        card: "1rem",
        "card-lg": "1.5rem",
      },
      boxShadow: {
        // A barely-there shadow: panels are defined by hairlines, not depth.
        glass: "0 1px 2px rgba(20, 33, 61, 0.06)",
        // Selected chips: a crisp navy outline.
        glow: "0 0 0 1px rgba(20, 33, 61, 0.9)",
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
