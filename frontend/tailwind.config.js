module.exports = {
  content: [
    "./public/**/*.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
    // "./node_modules/flowbite/**/*.js",
  ],
  darkMode: "class",
  theme: {
    extend: {
      width: {
        sidebar: "280px",
        search: "400px",
      },
      rotate: {
        137: "137deg",
      },
      backgroundColor: {
        packed: "#EEF6FF",
        // packed: "#f2f2f2", you can use this color if you like
      },
      colors: {
        primary: "rgba(var(--color-primary-rgb, 79, 70, 229), <alpha-value>)",
        "dark-surface": "#131b2e",
        // Tailwind 3.2 da 950 yo'q, tungi rejim uchun 3.3 dagi qiymatlar
        gray: { 950: "#030712" },
        red: { 950: "#450a0a" },
        amber: { 950: "#451a03" },
        green: { 950: "#052e16" },
        emerald: { 950: "#022c22" },
        cyan: { 950: "#083344" },
        blue: { 950: "#172554" },
        indigo: { 950: "#1e1b4b" },
        purple: { 950: "#3b0764" },
        rose: { 950: "#4c0519" },
      },
      fontFamily: {
        lexend: "'Lexend', sans-serif",
      },
    },
  },
  plugins: [],
};
