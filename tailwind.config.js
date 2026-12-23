import defaultTheme from 'tailwindcss/defaultTheme';
import colors from 'tailwindcss/colors';
import forms from '@tailwindcss/forms';

const ACENTO = {
    50: '#e8faf6', 100: '#c8f4ea', 200: '#97e9d8', 300: '#5eead4', 400: '#22d3b7', 500: '#00c8a8',
    600: '#00a88c', 700: '#007a6a', 800: '#056055', 900: '#074e46', 950: '#032f2b',
};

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
            // Identidad de Data Business (dbperu.com): azul, marino, negro azulado, plomo y turquesa.
            colors: {
                marca: {
                    50: '#eef4fc', 100: '#dae7f8', 200: '#b7d0f1', 300: '#86b0e6', 400: '#4f8ad6', 500: '#266bc4',
                    600: '#1652a8', 700: '#17468f', 800: '#1b3c77', 900: '#1a3566', 950: '#122244',
                },
                // Turquesa del guion del logo. Solo para lo que mueve dinero (Vender, Cobrar) y para "va bien".
                acento: ACENTO,
                emerald: ACENTO, green: ACENTO, teal: ACENTO,
                // Negro azulado: menú, encabezado del punto de venta y bloques oscuros.
                tinta: { 700: '#1a3566', 800: '#16294f', 900: '#0f1c3a', 950: '#0a1428' },
                gray: colors.slate, // un solo gris en todo el sistema (plomo)
                lienzo: '#f0f3f8', // fondo de la aplicación
            },
            fontFamily: {
                sans: ['Mulish', ...defaultTheme.fontFamily.sans],
                titulo: ['Sora', 'Mulish', ...defaultTheme.fontFamily.sans],
                precio: ['"Sofia Sans Condensed"', 'Mulish', ...defaultTheme.fontFamily.sans], // cifras tipo etiqueta de góndola
            },
            borderRadius: { control: '10px', tarjeta: '14px' },
            boxShadow: {
                tarjeta: '0 1px 2px rgb(10 20 40 / 0.05), 0 6px 20px -12px rgb(10 20 40 / 0.14)',
                flotante: '0 2px 6px rgb(10 20 40 / 0.08), 0 24px 48px -16px rgb(10 20 40 / 0.28)',
            },
            transitionTimingFunction: { salida: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        },
    },

    plugins: [forms],
};
