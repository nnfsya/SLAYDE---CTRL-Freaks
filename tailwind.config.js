/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx}",
    "./components/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        baby: "#F8BBD0",
        pastel: "#FCE4EC",
        blush: "#FADADD",
        cream: "#FFF8FA",
        rose: "#D9A6B5",
        ink: "#51434A",
      },
      fontFamily: {
        display: ["var(--font-playfair)", "serif"],
        body: ["var(--font-poppins)", "sans-serif"],
      },
      boxShadow: {
        soft: "0 10px 40px -12px rgba(217, 166, 181, 0.35)",
        card: "0 4px 24px rgba(217, 166, 181, 0.25)",
      },
      borderRadius: {
        "4xl": "2rem",
      },
    },
  },
  plugins: [],
};
