/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['GeneralSans', 'Segoe UI', 'system-ui', 'sans-serif'],
        title: ['BarberChop', 'GeneralSans', 'sans-serif'],
        barber: ['BarberChop', 'sans-serif'],
        kids: ['KidsMagazine', 'sans-serif'],
      },
      colors: {
        brand: {
          light: '#e6f2ff',
          DEFAULT: '#87cefa',
          dark: '#5bb8f5',
          darker: '#3aa0e8',
        },
        primary: {
          50: '#e6f2ff',
          100: '#d0e9ff',
          200: '#a8d5fc',
          300: '#87cefa',
          400: '#5bb8f5',
          500: '#3aa0e8',
          600: '#2188d4',
          700: '#1a6fb8',
          800: '#15589a',
          900: '#0f4280',
        }
      },
    },
  },
  plugins: [],
};