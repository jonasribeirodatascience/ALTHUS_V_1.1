/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        althus: {
          navy: '#0A1128',
          'navy-light': '#0D2344',
          blue: '#0056B3',
          'blue-hover': '#004494',
          'blue-bright': '#0066FF',
          cyan: '#00A2E8',
          'cyan-bright': '#00D2FF',
          green: '#10B981',
          'green-brand': '#39B54A',
          'green-dark': '#047857',
          'green-bg': '#D1FAE5',
          amber: '#F59E0B',
          'amber-dark': '#B45309',
          'amber-bg': '#FEF3C7',
          red: '#EF4444',
          'red-dark': '#B91C1C',
          'red-bg': '#FEE2E2',
          purple: '#6D28D9',
          'purple-bg': '#EDE9FE',
          teal: '#0E7490',
          canvas: '#F4F6F9',
          surface: '#FFFFFF',
          border: '#E2E8F0',
          divider: '#EDF2F7',
          text: '#1E293B',
          muted: '#64748B',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Roboto', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(0, 0, 0, 0.06)',
      },
    },
  },
  plugins: [],
}
