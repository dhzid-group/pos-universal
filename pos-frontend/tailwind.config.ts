import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Custom dark theme palette
        dark: {
          bg: '#0b1120',
          card: '#151d2f',
          border: '#1e293b',
          hover: '#1e293b',
          sidebar: '#111827',
          header: 'rgba(17, 24, 39, 0.85)',
        },
        // Accent colors for dark mode
        accent: {
          blue: '#3b82f6',
          blueLight: '#60a5fa',
          green: '#22c55e',
          greenLight: '#4ade80',
          yellow: '#f59e0b',
          yellowLight: '#fbbf24',
          red: '#ef4444',
          redLight: '#f87171',
          purple: '#a855f7',
          purpleLight: '#c084fc',
          pink: '#ec4899',
          pinkLight: '#f472b6',
        },
        // Slate colors for text
        slate: {
          50: '#f8fafc',
          100: '#f1f5f9',
          200: '#e2e8f0',
          300: '#cbd5e1',
          400: '#94a3b8',
          500: '#64748b',
          600: '#475569',
          700: '#334155',
          800: '#1e293b',
          900: '#111827',
          950: '#0b1120',
        },
      },
      borderRadius: {
        DEFAULT: '0.75rem',
        lg: '1rem',
        xl: '1.25rem',
        '2xl': '1.5rem',
      },
      boxShadow: {
        'dark-sm': '0 1px 2px 0 rgba(0, 0, 0, 0.3)',
        'dark-md': '0 4px 6px -1px rgba(0, 0, 0, 0.4), 0 2px 4px -2px rgba(0, 0, 0, 0.3)',
        'dark-lg': '0 10px 15px -3px rgba(0, 0, 0, 0.5), 0 4px 6px -4px rgba(0, 0, 0, 0.4)',
      },
      backgroundImage: {
        'dark-gradient': 'radial-gradient(ellipse at 20% 50%, rgba(59, 130, 246, 0.03) 0%, transparent 50%), radial-gradient(ellipse at 80% 20%, rgba(99, 102, 241, 0.03) 0%, transparent 50%)',
      },
      transitionTimingFunction: {
        'smooth': 'cubic-bezier(0.4, 0, 0.2, 1)',
      },
    },
  },
  plugins: [],
};

export default config;