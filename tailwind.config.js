/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ivory: {
          DEFAULT: '#F7F5F0',
          50: '#FDFCFB',
          100: '#F7F5F0',
          200: '#EFECE4',
          300: '#EAE5DC',
        },
        beige: {
          DEFAULT: '#EAE5DC',
          50: '#FAF8F5',
          100: '#F4F0E9',
          200: '#EAE5DC',
          300: '#DED7CB',
          400: '#CEC4B3',
        },
        charcoal: {
          DEFAULT: '#252522',
          light: '#3C3C37',
          muted: '#63635D',
          border: '#D8D4CC',
        },
        olive: {
          DEFAULT: '#879078',
          50: '#F4F5F2',
          100: '#E5E8E0',
          200: '#CCD3C2',
          300: '#B0BBA2',
          400: '#9CA78D',
          500: '#879078',
          600: '#6E7660',
          700: '#545B4A',
          800: '#3D4236',
        }
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Inter"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      boxShadow: {
        'soft': '0 4px 20px -2px rgba(37, 37, 34, 0.05)',
        'luxury': '0 10px 30px -4px rgba(37, 37, 34, 0.08), 0 4px 6px -2px rgba(37, 37, 34, 0.03)',
        'floating': '0 20px 40px -6px rgba(37, 37, 34, 0.12), 0 8px 16px -4px rgba(37, 37, 34, 0.06)',
      }
    },
  },
  plugins: [],
}
