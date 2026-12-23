<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Almacen;
use App\Models\Caja;
use App\Models\SerieDocumento;
use App\Support\TipoComprobante;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Configuración de las cajas de la empresa. Solo quien administra. */
class CajaConfiguracionController extends Controller
{
    // GET /api/cajas
    public function index(Request $request): JsonResponse
    {
        $ruc = $this->rucAdministrado($request);
        Caja::activasDe($ruc); // crea la caja principal si aún no hay ninguna

        return response()->json([
            'cajas' => Caja::where('ruc', $ruc)->orderBy('id')->get()->map(fn (Caja $c) => $this->formato($c)),
            'almacenes' => Almacen::deEmpresa($ruc),
            'listas_precios' => DB::table('lista_precios')->where('ruc', $ruc)->where('estado', 1)->orderBy('id')->get(['id', 'nombre']),
            'series' => SerieDocumento::activas($ruc)->get(['cod_documento', 'serie'])->groupBy('cod_documento')->map->pluck('serie'),
            'series_automaticas' => collect(TipoComprobante::codigos())->mapWithKeys(fn ($cod) => [$cod => (new Caja(['ruc' => $ruc]))->serie($cod)]),
            'tipos' => TipoComprobante::catalogo(),
        ]);
    }

    // POST /api/cajas
    public function store(Request $request): JsonResponse
    {
        $ruc = $this->rucAdministrado($request);
        $caja = Caja::create([...$this->validar($request, $ruc), 'ruc' => $ruc]);

        return response()->json(['message' => 'Caja creada', 'caja' => $this->formato($caja->fresh())], 201);
    }

    // PUT /api/cajas/{id}
    public function update(Request $request, int $id): JsonResponse
    {
        $ruc = $this->rucAdministrado($request);
        abort_unless(Caja::where('ruc', $ruc)->whereKey($id)->exists(), 404);
        $datos = $this->validar($request, $ruc, $id);

        $caja = DB::transaction(function () use ($ruc, $id, $datos) {
            // Todas las de la empresa, en orden: nadie abre esta caja ni desactiva la última mientras tanto.
            $cajas = Caja::where('ruc', $ruc)->orderBy('id')->lockForUpdate()->get();
            $caja = $cajas->firstWhere('id', $id);

            // Con un turno en curso no se cambia lo que alteraría sus ventas o su arqueo.
            $caja->fill($datos);
            if ($caja->isDirty(['almacen_id', 'lista_precios_id', 'cierre_ciego', 'estado']) && ($turno = $caja->turnoAbierto())) {
                throw ValidationException::withMessages(['general' => "{$caja->nombre} está abierta por {$turno->user?->name}. Cierra ese turno para cambiar el almacén, la lista, el cierre a ciegas o el estado."]);
            }
            if (! $caja->estado && $cajas->where('id', '!=', $id)->where('estado', true)->isEmpty()) {
                throw ValidationException::withMessages(['estado' => 'Tiene que quedar al menos una caja activa.']);
            }
            $caja->save();

            return $caja;
        });

        return response()->json(['message' => 'Caja actualizada', 'caja' => $this->formato($caja->fresh())]);
    }

    private function validar(Request $request, string $ruc, ?int $id = null): array
    {
        $request->merge(['nombre' => trim(preg_replace('/\s+/u', ' ', (string) $request->nombre))]);
        $serie = fn (string $cod) => ['nullable', 'string', Rule::exists('series_documento', 'serie')
            ->where('ruc', $ruc)->where('cod_documento', $cod)->where('estado', true)];

        return $request->validate([
            'nombre' => ['required', 'string', 'max:60', Rule::unique('cajas', 'nombre')->where('ruc', $ruc)->ignore($id)],
            'almacen_id' => ['nullable', 'integer', Rule::in(Almacen::deEmpresa($ruc)->pluck('id')->all())],
            'lista_precios_id' => ['nullable', 'integer', Rule::exists('lista_precios', 'id')->where('ruc', $ruc)->where('estado', 1)],
            'serie_boleta' => $serie(TipoComprobante::BOLETA),
            'serie_factura' => $serie(TipoComprobante::FACTURA),
            'serie_ticket' => $serie(TipoComprobante::TICKET),
            'comprobante_defecto' => ['required', Rule::in(TipoComprobante::codigos())],
            'fondo_sugerido' => 'nullable|numeric|min:0|max:999999',
            'cierre_ciego' => 'required|boolean',
            'vender_sin_stock' => 'required|boolean',
            'estado' => 'required|boolean',
            'descuento_maximo' => 'sometimes|required|numeric|min:0|max:100|decimal:0,2',
            'permite_cambiar_precio' => 'sometimes|required|boolean',
            'ancho_ticket' => ['sometimes', 'required', 'integer', Rule::in([80, 58])],
            'imprimir_ticket' => 'sometimes|required|boolean',
        ], [
            'nombre.required' => 'Ponle un nombre a la caja.',
            'nombre.unique' => 'Ya hay una caja con ese nombre.',
            'nombre.max' => 'Máximo 60 caracteres.',
            'almacen_id.in' => 'Ese almacén no es de la empresa.',
            'lista_precios_id.exists' => 'Esa lista de precios no está activa.',
            'serie_boleta.exists' => 'Esa serie no está registrada.',
            'serie_factura.exists' => 'Esa serie no está registrada.',
            'serie_ticket.exists' => 'Esa serie no está registrada.',
            'fondo_sugerido.numeric' => 'El fondo debe ser un número.',
            'fondo_sugerido.min' => 'El fondo no puede ser negativo.',
            'descuento_maximo.required' => 'Escribe el descuento máximo. Con 0 siempre se pide el PIN.',
            'descuento_maximo.numeric' => 'El descuento debe ser un número.',
            'descuento_maximo.*' => 'El descuento va de 0 a 100 %, con 2 decimales como máximo.',
            'ancho_ticket.*' => 'Elige papel de 80 mm o de 58 mm.',
        ]);
    }

    private function rucAdministrado(Request $request): string
    {
        abort_unless($request->user()->administraEmpresaActiva(), 403, 'Solo quien administra configura las cajas.');

        return $request->user()->ruc;
    }

    private function formato(Caja $c): array
    {
        return [
            ...$c->only(['id', 'nombre', 'almacen_id', 'lista_precios_id', 'serie_boleta', 'serie_factura', 'serie_ticket',
                'comprobante_defecto', 'fondo_sugerido', 'cierre_ciego', 'vender_sin_stock', 'estado',
                'descuento_maximo', 'permite_cambiar_precio', 'ancho_ticket', 'imprimir_ticket']),
            'almacen' => $c->almacen()?->nombre,
            'lista_precios' => $c->listaPrecios()?->nombre,
            'series' => collect(TipoComprobante::codigos())->mapWithKeys(fn ($cod) => [$cod => $c->serie($cod)]),
            'abierta_por' => $c->turnoAbierto()?->user?->name,
        ];
    }
}
