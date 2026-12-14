import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#ecfdf5",
          100: "#d1fae5",
          200: "#a7f3d0",
          300: "#6ee7b7",
          400: "#47ecb5",
          500: "#10b981",
          600: "#059669",
          700: "#059669",
          800: "#047857",
          900: "#065f46",
        },
      },
      fontFamily: {
        sans: ["'IBM Plex Sans Arabic'", "Tajawal", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
