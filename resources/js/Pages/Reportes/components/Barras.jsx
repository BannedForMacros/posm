// Columnas de una sola serie: la magnitud va en un solo azul y el título dice qué se mide.
import React from 'react';
import { BarElement, CategoryScale, Chart as ChartJS, LinearScale, Tooltip } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { useReducedMotion } from 'framer-motion';
import { numero, soles } from '../utils/reportes';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

const TEXTO = '#475569'; // slate-600
const fuente = { family: 'Figtree, sans-serif', size: 14 };

/** @param {{puntos: {nombre:string, detalle?:string, valor:number, ventas?:number}[], descripcion: string}} props */
const Barras = ({ puntos, descripcion }) => {
  const quieto = useReducedMotion();
  return (
    <div className="relative h-64 w-full sm:h-72">
      <Bar
        role="img"
        aria-label={descripcion}
        data={{
          labels: puntos.map((p) => p.nombre),
          datasets: [{
            data: puntos.map((p) => p.valor),
            backgroundColor: '#1f5ae0', hoverBackgroundColor: '#1b3f98', // marca-600 / marca-800
            borderRadius: 4, maxBarThickness: 24, categoryPercentage: 0.9, barPercentage: 0.85,
          }],
        }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          animation: quieto ? false : { duration: 250, easing: 'easeOutQuad' },
          interaction: { mode: 'index', intersect: false },
          scales: {
            x: { grid: { display: false }, border: { color: '#cbd5e1' }, ticks: { color: TEXTO, font: fuente, maxRotation: 0, autoSkipPadding: 14 } },
            y: { beginAtZero: true, border: { display: false }, grid: { color: '#e2e8f0' }, ticks: { color: TEXTO, font: fuente, maxTicksLimit: 6, callback: (v) => numero(v, 2) } },
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              displayColors: false, backgroundColor: '#020617', padding: 12, cornerRadius: 8,
              titleFont: { ...fuente, size: 15 }, bodyFont: { ...fuente, size: 15 },
              callbacks: {
                title: ([i]) => puntos[i.dataIndex].detalle ?? puntos[i.dataIndex].nombre,
                label: (i) => soles(i.raw),
                afterLabel: (i) => { const n = puntos[i.dataIndex].ventas; return n === undefined ? '' : `${numero(n)} ${n === 1 ? 'venta' : 'ventas'}`; },
              },
            },
          },
        }}
      />
    </div>
  );
};

export default Barras;
