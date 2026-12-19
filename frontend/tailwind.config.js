/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ivory: "#FFFBF5",
        forest: {
          50: "#ECFDF5",
          100: "#D1FAE5",
          600: "#0F6B43",
          700: "#0F5132",
          800: "#0B3D26",
          900: "#072A1A",
        },
        saffron: {
          50: "#FFFBEB",
          100: "#FEF3C7",
          600: "#D97706",
          700: "#B45309",
        },
      },
    },
  },
  plugins: [],
};
