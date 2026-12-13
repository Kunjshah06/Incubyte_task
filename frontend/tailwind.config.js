/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Plus Jakarta Sans',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'sans-serif',
        ],
        display: ['Fraunces', 'Georgia', 'serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        canvas: '#F6F4EF',
        ink: '#141413',
        brand: {
          50: '#FFF3EF',
          100: '#FFE4DB',
          200: '#FFC5B3',
          500: '#E85D3F',
          600: '#D94326',
          700: '#B83218',
          900: '#6E1D0E',
        },
      },
    },
  },
  plugins: [],
};
