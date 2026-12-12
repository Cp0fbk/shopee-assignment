/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#fff5f2',
          100: '#ffe8e0',
          500: '#ee4d2d',
          600: '#d7381a',
          700: '#b52b11',
        },
      },
    },
  },
  plugins: [],
};
