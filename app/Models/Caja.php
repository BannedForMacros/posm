<?php

namespace App\Models;

use App\Support\TipoComprobante;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Caja física de la empresa. Define de dónde sale el stock, con qué lista se cobra y con qué
 * serie se emite, para que la cajera no lo elija en cada venta. Un dato en NULL es "automático".
 */
class Caja extends Model
{
    protected $table = 'cajas';

    protected $fillable = [
        'ruc', 'nombre', 'almacen_id', 'lista_precios_id', 'serie_boleta', 'serie_factura', 'serie_ticket',
        'comprobante_defecto', 'fondo_sugerido', 'cierre_ciego', 'vender_sin_stock', 'estado',
        'descuento_maximo', 'permite_cambiar_precio', 'ancho_ticket', 'imprimir_ticket',
    ];

    protected $casts = [
        'almacen_id' => 'integer',
        'lista_precios_id' => 'integer',
        'fondo_sugerido' => 'float',
        'cierre_ciego' => 'boolean',
        'vender_sin_stock' => 'boolean',
        'descuento_maximo' => 'float',
        'permite_cambiar_precio' => 'boolean',
        'ancho_ticket' => 'integer',
        'imprimir_ticket' => 'boolean',
        'estado' => 'boolean',
    ];

    public const CAMPO_SERIE = [
        TipoComprobante::BOLETA => 'serie_boleta',
        TipoComprobante::FACTURA => 'serie_factura',
        TipoComprobante::TICKET => 'serie_ticket',
    ];

    /**
     * Cajas activas. Una empresa que nunca configuró ninguna recibe una "Caja principal"
     * automática, para que pueda vender desde el primer día.
     *
     * @return Collection<int, self>
     */
    public static function activasDe(string $ruc): Collection
    {
        if (! self::where('ruc', $ruc)->exists()) {
            self::firstOrCreate(['ruc' => $ruc, 'nombre' => 'Caja principal']);
        }

        return self::where('ruc', $ruc)->where('estado', true)->orderBy('id')->get();
    }

    public function turnoAbierto(): ?CajaTurno
    {
        return CajaTurno::with('user:id,name')->where('caja_id', $this->id)->where('estado', CajaTurno::ABIERTO)->first();
    }

    public function almacen(): ?object
    {
        $almacenes = Almacen::deEmpresa($this->ruc);

        return $this->almacen_id ? $almacenes->firstWhere('id', $this->almacen_id) : $almacenes->first();
    }

    public function listaPrecios(): ?object
    {
        return DB::table('lista_precios')->where('ruc', $this->ruc)->where('estado', 1)
            ->when($this->lista_precios_id, fn ($q, $id) => $q->where('id', $id))
            ->orderBy('id')->first(['id', 'nombre']);
    }

    /** Serie con la que esta caja emite el comprobante; NULL si no puede emitirlo. */
    public function serie(string $codDocumento): ?string
    {
        $activas = SerieDocumento::activas($this->ruc, $codDocumento)->pluck('serie');
        if ($fija = $this->{self::CAMPO_SERIE[$codDocumento]}) {
            return $activas->contains($fija) ? $fija : null;
        }

        // Automático: la que la empresa viene usando, no la primera por orden alfabético.
        return ($activas->count() > 1 ? DB::table('ventas')->where('RUCEMPRESA', $this->ruc)->where('COD_DOCUMENTO', $codDocumento)
            ->whereIn('SERI_VENTA', $activas)->orderByDesc('FEMI_VENTA')->value('SERI_VENTA') : null) ?? $activas->first();
    }
}
