/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'base': 'var(--bg-base)',
        'glow': 'var(--bg-glow)',
        'surface': 'var(--surface)',
        'surface-2': 'var(--surface-2)',
        'border': 'var(--border)',
        
        'gold': 'var(--gold)',
        'gold-light': 'var(--gold-light)',
        'gold-dark': 'var(--gold-dark)',
        
        'text': 'var(--text)',
        'text-dim': 'var(--text-dim)',
        
        'profit': 'var(--profit)',
        'profit-bg': 'var(--profit-bg)',
        'loss': 'var(--loss)',
        'loss-bg': 'var(--loss-bg)',
        
        'chart-gold': 'var(--chart-gold)',
        'chart-2': 'var(--chart-2)',
        'chart-3': 'var(--chart-3)',
        'chart-4': 'var(--chart-4)',
        'chart-5': 'var(--chart-5)',
        'chart-6': 'var(--chart-6)',
      },
      fontFamily: {
        serif: ['Fraunces', 'serif'],
        mono: ['JetBrains Mono', 'monospace'],
      }
    },
  },
  plugins: [],
};
