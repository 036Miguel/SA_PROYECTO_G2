/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          950: '#17293A',
          900: '#1E3A52',
          800: '#264A66',
          700: '#2F5876',
          600: '#3C6A8C',
          500: '#4F82A6',
          300: '#9EC3DB',
          100: '#EAF4FB',
        },
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        xl2: '1.25rem',
      },
    },
  },
  plugins: [],
};
