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
          50: "#eefcf7",
          100: "#d6f0ee",
          200: "#a8e6d5",
          300: "#7be5c3",
          400: "#47ecb5",
          500: "#2cd49e",
          600: "#6b4394",
          700: "#5d3882",
          800: "#4e2e6d",
          900: "#361e4d",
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
