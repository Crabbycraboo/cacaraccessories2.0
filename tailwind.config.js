/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Barlow', 'system-ui', 'sans-serif'],
        display: ['"Barlow Condensed"', 'Barlow', 'system-ui', 'sans-serif'],
      },
      colors: {
        // graphite surfaces (instrument-cluster dark)
        ink: {
          950: '#090b0e',
          900: '#0e1115',
          800: '#141920',
          700: '#1b212a',
          600: '#262d38',
          500: '#363f4d',
          400: '#5b6678',
        },
        // headlight beam: the single brand accent
        beam: { 300: '#8fdcf7', 400: '#5fd0f4', 500: '#38bdf0', 600: '#1ea3d8' },
      },
    },
  },
  plugins: [],
};
