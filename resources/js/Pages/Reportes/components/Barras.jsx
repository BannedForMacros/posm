// Columnas en los azules del sistema. Una serie, o dos cuando se compara con otro periodo (`antes`).
import React from 'react';
import { BarElement, CategoryScale, Chart as ChartJS, LinearScale, Tooltip } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { numero, soles } from '../utils/reportes';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

const fuente = { family: 'Mulish, sans-serif', size: 13 };
// Los tonos del sistema (ver DESIGN.md). El turquesa es solo para hoy.
const CLARO = { texto: '#475569', eje: '#cbd5e1', guia: '#e8edf4', barra: '#1652a8', encima: '#1b3c77', hoy: '#00c8a8', antes: '#b7d0f1', activo: '#0a1428' };
const OSCURO = { texto: '#cbd5e1', eje: '#475569', guia: 'rgb(148 163 184 / 0.16)', barra: '#86b0e6', encima: '#b7d0f1', hoy: '#00c8a8', antes: 'rgb(134 176 230 / 0.55)', activo: '#ffffff' };

/**
 * @param {{puntos: {nombre:string, detalle?:string, valor:number|null, ventas?:number, antes?:number}[], descripcion: string,
 *   resaltar?: number, oscuro?: boolean, nombreAntes?: string, className?: string}} props
 *   `resaltar` = índice que va en turquesa (hoy). Con `antes`, la serie principal es la de hoy.
 */
const Barras = ({ puntos, descripcion, resaltar = -1, oscuro = false, nombreAntes = 'Antes', className }) => {
  const quieto = useReducedMotion();
  const c = oscuro ? OSCURO : CLARO;
  const compara = puntos.some((p) => p.antes !== undefined);
  const color = (i) => (compara || i === resaltar ? c.hoy : c.barra);
  const barra = { borderRadius: 4, borderSkipped: 'bottom', maxBarThickness: compara ? 14 : 28, categoryPercentage: compara ? 0.7 : 0.88, barPercentage: compara ? 0.95 : 0.86 };
  return (
    <div className={cn('relative w-full', className ?? 'h-64 sm:h-72')}>
      <Bar
        role="img"
        aria-label={descripcion}
        data={{
          labels: puntos.map((p) => p.nombre),
          datasets: [
            ...(compara ? [{ ...barra, label: nombreAntes, data: puntos.map((p) => p.antes ?? 0), backgroundColor: c.antes, hoverBackgroundColor: c.antes }] : []),
            { ...barra, label: 'Hoy', data: puntos.map((p) => p.valor), backgroundColor: puntos.map((_, i) => color(i)), hoverBackgroundColor: puntos.map((_, i) => (color(i) === c.hoy ? c.hoy : c.encima)) },
          ],
        }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          animation: quieto ? false : { duration: 250, easing: 'easeOutQuad' },
          interaction: { mode: 'index', intersect: false },
          scales: {
            x: {
              grid: { display: false }, border: { color: c.eje },
              ticks: { color: (t) => (t.index === resaltar ? c.activo : c.texto), font: (t) => ({ ...fuente, weight: t.index === resaltar ? 700 : 400 }), maxRotation: 0, autoSkipPadding: 10 },
            },
            y: { beginAtZero: true, border: { display: false }, grid: { color: c.guia }, ticks: { color: c.texto, font: fuente, maxTicksLimit: 5, padding: 8, callback: (v) => numero(v, 2) } },
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              displayColors: compara, boxWidth: 10, boxHeight: 10, boxPadding: 6, backgroundColor: oscuro ? '#1a3566' : '#0f1c3a', padding: 12, cornerRadius: 10,
              titleFont: { ...fuente, size: 14 }, bodyFont: { ...fuente, size: 14 },
              filter: (i) => i.raw !== null,
              callbacks: {
                title: ([i]) => (i ? puntos[i.dataIndex].detalle ?? puntos[i.dataIndex].nombre : ''),
                label: (i) => (compara ? `${i.dataset.label}: ${soles(i.raw)}` : soles(i.raw)),
                afterLabel: (i) => { const n = puntos[i.dataIndex].ventas; return n === undefined || compara ? '' : `${numero(n)} ${n === 1 ? 'venta' : 'ventas'}`; },
              },
            },
          },
        }}
      />
    </div>
  );
};

export default Barras;
