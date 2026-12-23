import defaultTheme from 'tailwindcss/defaultTheme';
import colors from 'tailwindcss/colors';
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
                // Negro azulado: menú, encabezado del punto de venta y bloques oscuros.
                tinta: { 700: '#24304f', 800: '#172241', 900: '#0f1830', 950: '#0a1022' },
                gray: colors.slate, // un solo gris en todo el sistema (plomo)
                lienzo: '#eef1f6', // fondo de la aplicación
            },
            fontFamily: {
                sans: ['Geist', ...defaultTheme.fontFamily.sans],
                precio: ['"Sofia Sans Condensed"', 'Geist', ...defaultTheme.fontFamily.sans], // cifras tipo etiqueta de góndola
            },
            borderRadius: { control: '10px', tarjeta: '14px' },
            boxShadow: {
                tarjeta: '0 1px 2px rgb(15 24 48 / 0.05), 0 6px 20px -12px rgb(15 24 48 / 0.14)',
                flotante: '0 2px 6px rgb(15 24 48 / 0.08), 0 24px 48px -16px rgb(15 24 48 / 0.28)',
            },
            transitionTimingFunction: { salida: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        },
    },

    plugins: [forms],
};
