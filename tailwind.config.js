/** Paleta corporativa de La Gabriela (documento de identidad visual) */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        turquesa: { DEFAULT: '#08718A', 50: '#E6F3F6', 100: '#C5E3EA', 600: '#08718A', 700: '#065C70', 800: '#054858', 900: '#033441' },
        oro: { DEFAULT: '#F5CC32', 100: '#FDF3CC', 300: '#F8DB6B', 500: '#F5CC32', 600: '#DDB21A' },
        marfil: '#FFFDF5',
        carbon: '#202C30',
        niebla: '#E7EFF0',
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['Manrope', 'system-ui', 'sans-serif'],
      },
      screens: { xs: '360px' },
    },
  },
  plugins: [],
};
