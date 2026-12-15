import type { Config } from 'tailwindcss';

const O = '#ff6a00';
const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    borderRadius: { none: '0', sm: '2px', DEFAULT: '3px', md: '4px', lg: '4px', xl: '4px', '2xl': '6px', '3xl': '6px', full: '9999px' },
    extend: {
      colors: {
        ink: { 950: '#000000', 900: '#070707', 800: '#0d0d0d', 700: '#161616', 600: '#222222' },
        // single-accent palette: every legacy "neon" token resolves to orange / white / red-orange
        neon: { violet: O, pink: O, cyan: '#ff8a1f', lime: O, amber: '#ffa040', red: '#ff3b00', blue: '#ff8a1f' },
      },
      fontFamily: {
        sans: ['Archivo', 'system-ui', 'sans-serif'],
        display: ['Archivo', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: { glow: 'none', 'glow-pink': 'none', 'glow-cyan': 'none', 'glow-lime': 'none' },
      keyframes: {
        float: { '0%,100%': { opacity: '1' }, '50%': { opacity: '.45' } },
        pulseRing: { '0%': { transform: 'scale(.8)', opacity: '.9' }, '100%': { transform: 'scale(2.2)', opacity: '0' } },
        slideUp: { '0%': { transform: 'translateY(12px)', opacity: '0' }, '100%': { transform: 'translateY(0)', opacity: '1' } },
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
      },
      animation: {
        float: 'float 1.4s ease-in-out infinite',
        pulseRing: 'pulseRing 1.8s ease-out infinite',
        slideUp: 'slideUp .3s ease-out backwards',
        fadeIn: 'fadeIn .2s ease backwards',
      },
    },
  },
  plugins: [],
};
export default config;
