/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{html,ts}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#fbf9f6',
          100: '#f5f0e8',
          200: '#e8dcce',
          300: '#d7c2ad',
          400: '#c2a288',
          500: '#b08d57',
          600: '#947242',
          700: '#755833',
          800: '#5b4632',
          900: '#3d2e21',
          950: '#1f1710',
        },
      },
    },
  },
  plugins: [],
}
