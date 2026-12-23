<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Las gráficas del dashboard unían detalle y pagos a `ventas` solo por tipo, serie y número: con dos
 * empresas en la misma B001-15, cada una veía lo de la otra. Ahora también se une por RUC.
 * Las filas sin atribuir (RUCEMPRESA NULL, ver 000002) se siguen leyendo como antes.
 */
return new class extends Migration
{
    public function up(): void
    {
        $this->recrear(true);
    }

    public function down(): void
    {
        $this->recrear(false);
    }

    private function recrear(bool $porEmpresa): void
    {
        // Las funciones no nacen en migraciones: en SQLite (tests) o en una base nueva no existen.
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }
        foreach ($this->funciones($porEmpresa) as $firma => $sql) {
            if (DB::selectOne('SELECT to_regprocedure(?) IS NOT NULL AS existe', [$firma])->existe) {
                DB::unprepared($sql);
            }
        }
    }

    /** @return array<string, string> firma => CREATE OR REPLACE */
    private function funciones(bool $porEmpresa): array
    {
        $empresa = fn (string $alias) => $porEmpresa
            ? "\n     AND ({$alias}.\"RUCEMPRESA\" = v.\"RUCEMPRESA\" OR {$alias}.\"RUCEMPRESA\" IS NULL)"
            : '';

        return [
            '"sp_GraficaVentasPorArticulo"(integer, integer, character varying)' => <<<SQL
CREATE OR REPLACE FUNCTION "sp_GraficaVentasPorArticulo"(pmes integer, panio integer, pruc character varying)
 RETURNS TABLE("Articulo" text, "MontoTotal" numeric)
 LANGUAGE plpgsql
AS \$function\$
BEGIN
  RETURN QUERY
    SELECT vd."COD_ARTICULO" AS "Articulo",
           SUM(vd."CANT_VENTASD" * vd."PUNI_VENTASD") AS "MontoTotal"
    FROM ventas v
    JOIN ventasdetalle vd ON v."COD_DOCUMENTO" = vd."COD_DOCUMENTO"
                         AND v."SERI_VENTA"    = vd."SERI_VENTA"
                         AND v."NUME_VENTA"    = vd."NUME_VENTA"{$empresa('vd')}
    WHERE v."RUCEMPRESA" = pRuc
      AND (pMes  IS NULL OR EXTRACT(MONTH FROM femi_to_date(v."FEMI_VENTA"))::int = pMes)
      AND (pAnio IS NULL OR EXTRACT(YEAR  FROM femi_to_date(v."FEMI_VENTA"))::int = pAnio)
    GROUP BY vd."COD_ARTICULO"
    ORDER BY "MontoTotal" DESC;
END;
\$function\$
SQL,
            '"sp_GraficaVentasPorFormaPago"(integer, integer, character varying)' => <<<SQL
CREATE OR REPLACE FUNCTION "sp_GraficaVentasPorFormaPago"(pmes integer, panio integer, pruc character varying)
 RETURNS TABLE("FormaPago" character varying, "MontoTotal" numeric)
 LANGUAGE plpgsql
AS \$function\$
BEGIN
  RETURN QUERY
    SELECT mfp.descripcion AS "FormaPago", SUM(v."TOTAL_VENTA") AS "MontoTotal"
    FROM ventas v
    JOIN ventaformapago fp ON v."COD_DOCUMENTO" = fp."COD_DOCUMENTO"
                          AND v."SERI_VENTA"    = fp."SERI_VENTA"
                          AND v."NUME_VENTA"    = fp."NUME_VENTAS"{$empresa('fp')}
    JOIN maestroformapago mfp ON mfp.codformapago::text = fp."ID_FPAGO"
    WHERE v."RUCEMPRESA" = pRuc
      AND (pMes  IS NULL OR EXTRACT(MONTH FROM femi_to_date(v."FEMI_VENTA"))::int = pMes)
      AND (pAnio IS NULL OR EXTRACT(YEAR  FROM femi_to_date(v."FEMI_VENTA"))::int = pAnio)
    GROUP BY mfp.descripcion
    ORDER BY "MontoTotal" DESC;
END;
\$function\$
SQL,
            '"sp_GraficaTopArticulos"(integer, integer, integer, character varying)' => <<<SQL
CREATE OR REPLACE FUNCTION "sp_GraficaTopArticulos"(pmes integer, panio integer, plimite integer, pruc character varying)
 RETURNS TABLE("Articulo" character varying, "CantidadVendida" numeric)
 LANGUAGE plpgsql
AS \$function\$
BEGIN
  RETURN QUERY
    SELECT a.nombrearticulo AS "Articulo", SUM(vd."CANT_VENTASD") AS "CantidadVendida"
    FROM ventas v
    JOIN ventasdetalle vd ON v."COD_DOCUMENTO" = vd."COD_DOCUMENTO"
                         AND v."SERI_VENTA"    = vd."SERI_VENTA"
                         AND v."NUME_VENTA"    = vd."NUME_VENTA"{$empresa('vd')}
    JOIN articulos a ON a.codarticulo::text = vd."COD_ARTICULO"
    WHERE v."RUCEMPRESA" = pRuc
      AND (pMes  IS NULL OR EXTRACT(MONTH FROM femi_to_date(v."FEMI_VENTA"))::int = pMes)
      AND (pAnio IS NULL OR EXTRACT(YEAR  FROM femi_to_date(v."FEMI_VENTA"))::int = pAnio)
    GROUP BY a.nombrearticulo
    ORDER BY "CantidadVendida" DESC
    LIMIT pLimite;
END;
\$function\$
SQL,
        ];
    }
};
