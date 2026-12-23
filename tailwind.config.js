import defaultTheme from 'tailwindcss/defaultTheme';
import forms from '@tailwindcss/forms';

/** @type {import('tailwindcss').Config} */
export default {
    content: [
        './vendor/laravel/framework/src/Illuminate/Pagination/resources/views/*.blade.php',
        './storage/framework/views/*.php',
        './resources/views/**/*.blade.php',
        './resources/js/**/*.{js,jsx}',
    ],

    theme: {
        extend: {
            // Identidad: azul (marca), plomo (slate), blanco y negro.
            colors: {
                marca: {
                    50: '#eff5ff', 100: '#dbe8fe', 200: '#bfd6fe', 300: '#93bbfd', 400: '#6098fa', 500: '#3b76f6',
                    600: '#1f5ae0', 700: '#1a49bd', 800: '#1b3f98', 900: '#1c3878', 950: '#131f45',
                },
            },
            fontFamily: {
                sans: ['Figtree', ...defaultTheme.fontFamily.sans],
            },
        },
    },

    plugins: [forms],
};
