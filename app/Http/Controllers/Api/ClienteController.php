<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cliente;
use App\Services\ConsultaDocumentoService;
use App\Support\DocumentoIdentidad;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;
use RuntimeException;

class ClienteController extends Controller
{
    // GET /api/clientes — clientes de la empresa con sus compras, su límite de crédito y lo que deben.
    public function index(Request $request): JsonResponse
    {
        $ruc = $request->user()->ruc;
        $compras = DB::table('ventas')->where('RUCEMPRESA', $ruc)->whereNotNull('ID_CLIENTE')
            ->selectRaw('"ID_CLIENTE" as id, COUNT(*) as total, MAX("FEMI_VENTA") as ultima')
            ->groupBy('ID_CLIENTE')->get()->keyBy('id');
        $deudas = DB::table('cuentas_cobrar')->where('ruc', $ruc)->where('estado', 'pendiente')
            ->groupBy('cliente_id')->selectRaw('cliente_id, SUM(saldo) as deuda')->pluck('deuda', 'cliente_id');

        return response()->json(Cliente::deEmpresa($ruc)->orderBy('razon_social')->get()->map(fn (Cliente $c) => [
            'id' => $c->id,
            'tipo_documento' => $c->tipo_documento,
            'numero_documento' => $c->numero_documento,
            'razon_social' => $c->razon_social,
            'direccion' => $c->direccion,
            'correo' => $c->correo,
            'telefono' => $c->telefono,
            'fuente' => $c->fuente,
            'limite_credito' => $c->limite_credito,
            'deuda' => round((float) ($deudas[$c->id] ?? 0), 2),
            'compras' => (int) ($compras[$c->id]->total ?? 0),
            'ultima_compra' => $compras[$c->id]->ultima ?? null,
        ])->values());
    }

    // POST /api/clientes
    public function store(Request $request): JsonResponse
    {
        $ruc = $request->user()->ruc;
        $datos = $this->validar($request, $ruc);

        $cliente = Cliente::create($datos + ['ruc_empresa' => $ruc]);

        return response()->json(['message' => 'Cliente registrado', 'data' => $cliente], 201);
    }

    // PUT /api/clientes/{id}
    public function update(Request $request, $id): JsonResponse
    {
        $ruc = $request->user()->ruc;
        $cliente = $this->buscarPropio($id, $ruc);
        if (! $cliente) {
            return response()->json(['message' => 'Cliente no encontrado.'], 404);
        }

        $datos = $this->validar($request, $ruc, $cliente->id);
        // El crédito es de una persona: cambiarle el documento sería pasárselo a otra.
        if (! $request->user()->administraEmpresaActiva()
            && ($datos['numero_documento'] !== $cliente->numero_documento || $datos['razon_social'] !== $cliente->razon_social)
            && ($cliente->limite_credito !== null || DB::table('cuentas_cobrar')->where('ruc', $ruc)->where('cliente_id', $cliente->id)->exists())) {
            $msg = 'Este cliente compra al crédito: solo quien administra cambia su nombre o documento.';

            return response()->json(['message' => $msg, 'errors' => ['numero_documento' => [$msg]]], 422);
        }
        $cliente->update($datos);

        return response()->json(['message' => 'Cliente actualizado', 'data' => $cliente->fresh()]);
    }

    // DELETE /api/clientes/{id} — solo si no tiene ventas (las ventas lo referencian por ID_CLIENTE).
    public function destroy(Request $request, $id): JsonResponse
    {
        $ruc = $request->user()->ruc;
        $cliente = $this->buscarPropio($id, $ruc);
        if (! $cliente) {
            return response()->json(['message' => 'Cliente no encontrado.'], 404);
        }

        $ventas = DB::table('ventas')->where('RUCEMPRESA', $ruc)->where('ID_CLIENTE', $cliente->id)->count();
        if ($ventas > 0) {
            return response()->json(['message' => "No se puede eliminar: tiene ".($ventas === 1 ? 'una venta registrada' : "{$ventas} ventas registradas")."."], 422);
        }

        $cliente->delete();

        return response()->json(['message' => 'Cliente eliminado']);
    }

    /**
     * GET /api/clientes/buscar?documento=20100070970
     *
     * 1) Si el cliente ya está guardado en la empresa, devuelve esos datos (fuente "local").
     * 2) Si no, consulta SUNAT/RENIEC en la API de DBPeru (fuente "consulta"). Se guarda al registrar la venta.
     */
    public function buscar(Request $request, ConsultaDocumentoService $consulta): JsonResponse
    {
        $numero = DocumentoIdentidad::limpiar($request->query('documento'));
        if ($error = DocumentoIdentidad::error($numero)) {
            return response()->json(['message' => $error, 'errors' => ['documento' => [$error]]], 422);
        }

        $cliente = Cliente::deEmpresa($request->user()->ruc)->where('numero_documento', $numero)->first();
        if ($cliente) {
            return response()->json(['fuente' => 'local', 'cliente' => $this->formato($cliente->toArray())]);
        }

        try {
            $datos = $consulta->consultar($numero);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage(), 'manual' => true], 503);
        }

        if (! $datos) {
            $tipo = strlen($numero) === 11 ? 'RUC' : 'DNI';

            return response()->json(['message' => "No se encontró el {$tipo} {$numero}. Ingresa los datos manualmente.", 'manual' => true], 404);
        }

        return response()->json(['fuente' => 'consulta', 'cliente' => $this->formato($datos)]);
    }

    private function validar(Request $request, ?string $ruc, ?int $ignorar = null): array
    {
        $administra = $request->user()->administraEmpresaActiva();
        $texto = fn ($v) => trim(preg_replace('/\s+/u', ' ', (string) $v));
        $request->merge([
            'numero_documento' => DocumentoIdentidad::limpiar($request->numero_documento),
            'razon_social' => mb_strtoupper($texto($request->razon_social)),
            'direccion' => $texto($request->direccion) ?: null,
            'correo' => mb_strtolower(trim((string) $request->correo)) ?: null,
            'telefono' => preg_replace('/[^\d+]/', '', (string) $request->telefono) ?: null,
        ]);

        $validator = validator($request->all(), [
            'numero_documento' => [
                'required', 'string',
                Rule::unique('clientes', 'numero_documento')->where('ruc_empresa', $ruc)->ignore($ignorar),
            ],
            'razon_social' => 'required|string|min:2|max:150',
            'direccion' => 'nullable|string|max:150',
            'correo' => 'nullable|email|max:150',
            'telefono' => ['nullable', 'regex:/^\+?\d{6,15}$/'],
            'fuente' => 'nullable|in:manual,consulta',
            // Fiar es decisión de quien administra: lo que mande otra persona se ignora, no se guarda.
            'limite_credito' => $administra ? 'sometimes|nullable|numeric|min:0|max:9999999|decimal:0,2' : 'exclude',
        ], [
            'limite_credito.numeric' => 'El límite debe ser un número.',
            'limite_credito.min' => 'El límite no puede ser negativo.',
            'limite_credito.max' => 'El límite es demasiado grande.',
            'limite_credito.decimal' => 'Usa como máximo 2 decimales.',
            'numero_documento.required' => 'Ingresa el DNI (8 dígitos) o RUC (11 dígitos).',
            'numero_documento.unique' => 'Ya hay un cliente registrado con ese documento.',
            'razon_social.required' => 'Ingresa el nombre o razón social.',
            'razon_social.min' => 'El nombre debe tener al menos 2 caracteres.',
            'correo.email' => 'El correo no es válido.',
            'telefono.regex' => 'El teléfono debe tener entre 6 y 15 dígitos.',
        ]);

        $validator->after(function (Validator $v) use ($request) {
            if (! $v->errors()->has('numero_documento') && ($error = DocumentoIdentidad::error($request->numero_documento))) {
                $v->errors()->add('numero_documento', $error);
            }
        });

        $datos = $validator->validate();
        $datos['tipo_documento'] = DocumentoIdentidad::tipo($datos['numero_documento']);
        $datos['fuente'] = $datos['fuente'] ?? 'manual';

        return $datos;
    }

    private function buscarPropio($id, ?string $ruc): ?Cliente
    {
        return ctype_digit((string) $id) ? Cliente::deEmpresa($ruc)->find((int) $id) : null;
    }

    private function formato(array $c): array
    {
        return [
            'tipo_documento' => $c['tipo_documento'],
            'numero_documento' => $c['numero_documento'],
            'razon_social' => $c['razon_social'],
            'direccion' => $c['direccion'] ?? null,
            'correo' => $c['correo'] ?? null,
            'estado' => $c['estado'] ?? null,
            'condicion' => $c['condicion'] ?? null,
        ];
    }
}
