import React from 'react';
import { claseTarjeta } from '@/Components/kit/base';
import { cn } from '@/lib/utils';

export default function StatCard({ title, value, icon: Icon, description }) {
  return (
    <div className={cn(claseTarjeta, 'p-5')}>
      <div className="flex items-center justify-between gap-3">
        <p className="font-medium text-slate-600">{title}</p>
        {Icon && <Icon className="h-5 w-5 text-marca-600" aria-hidden="true" />}
      </div>
      <p className="mt-2 text-3xl font-bold tabular-nums tracking-tight text-slate-950">{value}</p>
      {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
    </div>
  );
}
