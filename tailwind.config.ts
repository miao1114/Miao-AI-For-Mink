import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#FFF8F3',
        blush: '#F9A8D4',
        lavender: '#C4B5FD',
        ink: '#3F3A45',
      },
    },
  },
  plugins: [],
};

export default config;
