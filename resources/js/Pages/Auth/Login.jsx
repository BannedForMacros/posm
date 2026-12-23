import React from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { Barcode, Boxes, Store, Wallet } from 'lucide-react';
import { Input } from '@/Components/ui/Input';
import { Button } from '@/Components/ui/Button';
import { Checkbox } from '@/Components/ui/Checkbox';
import { AuthLayout } from '@/Components/ui/AuthLayout';

const FUNCIONES = [
    { icono: Barcode, titulo: 'Vende rápido', texto: 'Toca el producto o pásalo por el lector y cobra.' },
    { icono: Wallet, titulo: 'Caja cuadrada', texto: 'Apertura, ingresos, retiros y cierre con conteo.' },
    { icono: Boxes, titulo: 'Stock al día', texto: 'Cada venta y cada compra mueven el inventario.' },
    { icono: Store, titulo: 'Todos tus locales', texto: 'Varias empresas y sucursales en un solo sistema.' },
];

export default function Login({ status, canResetPassword }) {
    const { data, setData, post, processing, errors } = useForm({ email: '', password: '', remember: false });

    const submit = (e) => {
        e.preventDefault();
        post(route('login'));
    };

    return (
        <AuthLayout>
            <Head title="Iniciar sesión" />

            <div className="flex w-full max-w-5xl overflow-hidden rounded-2xl bg-white shadow-xl shadow-slate-900/10">
                <div className="w-full p-8 md:w-1/2 md:p-12">
                    <h1 className="text-3xl font-bold tracking-tight text-slate-950">Bienvenido a POS.M</h1>
                    <p className="mb-8 mt-2 text-base text-slate-600">Ingresa para empezar a vender.</p>

                    {status && (
                        <div role="status" className="mb-6 rounded-lg bg-green-50 p-4 text-sm text-green-800">{status}</div>
                    )}

                    <form onSubmit={submit} className="space-y-6">
                        <Input type="email" label="Correo electrónico" value={data.email} autoComplete="email" autoFocus
                            onChange={(e) => setData('email', e.target.value)} error={errors.email} />
                        <Input type="password" label="Contraseña" value={data.password} autoComplete="current-password"
                            onChange={(e) => setData('password', e.target.value)} error={errors.password} />

                        <div className="flex items-center justify-between">
                            <Checkbox label="Recordarme" checked={data.remember} onChange={(e) => setData('remember', e.target.checked)} />
                            {canResetPassword && (
                                <Link href={route('password.request')} className="text-sm font-medium text-marca-700 hover:underline">
                                    ¿Olvidaste tu contraseña?
                                </Link>
                            )}
                        </div>

                        <Button type="submit" className="w-full" isLoading={processing}>Iniciar sesión</Button>
                    </form>
                </div>

                <div className="hidden w-1/2 flex-col justify-center bg-slate-950 p-12 text-white md:flex">
                    <p className="text-2xl font-bold leading-snug">Tu punto de venta, claro y rápido.</p>
                    <ul className="mt-8 space-y-6">
                        {FUNCIONES.map(({ icono: Icono, titulo, texto }) => (
                            <li key={titulo} className="flex gap-4">
                                <Icono className="mt-0.5 h-6 w-6 shrink-0 text-marca-400" aria-hidden="true" />
                                <div>
                                    <p className="font-semibold">{titulo}</p>
                                    <p className="text-[15px] text-slate-300">{texto}</p>
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </AuthLayout>
    );
}
