/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // Dark, low-glare palette meant to be readable under gym lighting
        // and easy on the eyes late at night. Graphite base, chalk text,
        // an iron-blue accent for structure, and a warm gold reserved
        // specifically for personal records / achievements.
        graphite: {
          950: "#0f1113",
          900: "#16181b",
          800: "#1f2226",
          700: "#2a2e33",
        },
        chalk: {
          100: "#f2f1ed",
          300: "#c9c7c1",
          500: "#8f8d89",
        },
        iron: {
          400: "#7f9cb8",
          500: "#5c7fa0",
          600: "#456180",
        },
        pr: {
          DEFAULT: "#e0a530",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};
