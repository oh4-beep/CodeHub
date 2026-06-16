import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/renderer/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        background: '#FFFFFF',
        surface: '#F9FAFB',
        border: '#E5E7EB',
        primary: '#111111',
        secondary: '#6B7280',
        muted: '#9CA3AF',
        accent: '#111111',
        'accent-hover': '#374151',
        success: '#10B981',
        warning: '#F59E0B',
        code: {
          bg: '#F7F7F7',
          border: '#E5E5E5',
        },
        rail: {
          active: '#F3F4F6',
          icon: '#9CA3AF',
          'icon-active': '#111111',
        },
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          'SF Pro Text',
          'system-ui',
          'sans-serif',
        ],
        display: [
          '-apple-system',
          'BlinkMacSystemFont',
          'SF Pro Display',
          'system-ui',
          'sans-serif',
        ],
        mono: ['SF Mono', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      width: {
        rail: '56px',
        panel: '280px',
      },
      borderRadius: {
        input: '6px',
        card: '8px',
        code: '4px',
      },
      keyframes: {
        'pulse-dot': {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.5', transform: 'scale(1.15)' },
        },
        typing: {
          '0%, 80%, 100%': { transform: 'scale(0.6)', opacity: '0.35' },
          '40%': { transform: 'scale(1)', opacity: '1' },
        },
      },
      animation: {
        'pulse-dot': 'pulse-dot 1.5s ease-in-out infinite',
        typing: 'typing 1.4s infinite ease-in-out both',
      },
    },
  },
  plugins: [],
} satisfies Config;
