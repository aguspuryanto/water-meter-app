/** @type {import('tailwindcss').Config} */
const token = (name) => `rgb(var(--color-${name}) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: token('primary'),
          hover: token('primary-hover'),
          soft: token('primary-soft'),
        },
        navy: token('navy'),
        canvas: token('canvas'),
        surface: token('surface'),
        ink: token('ink'),
        muted: token('muted'),
        subtle: token('subtle'),
        line: token('line'),
        success: { DEFAULT: token('success'), soft: token('success-soft'), text: token('success-text') },
        warning: { DEFAULT: token('warning'), soft: token('warning-soft'), text: token('warning-text') },
        danger: { DEFAULT: token('danger'), soft: token('danger-soft'), text: token('danger-text') },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      borderRadius: {
        card: 'var(--radius-card)',
        control: 'var(--radius-control)',
      },
      boxShadow: {
        card: '0 1px 2px rgb(15 23 42 / 0.04), 0 1px 3px rgb(15 23 42 / 0.05)',
        pop: '0 12px 32px -12px rgb(15 23 42 / 0.28), 0 2px 6px rgb(15 23 42 / 0.06)',
      },
    },
  },
  plugins: [],
}
