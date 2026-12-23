<?php

namespace Tests\Unit;

use App\Support\MontoEnLetras;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class MontoEnLetrasTest extends TestCase
{
    public static function montos(): array
    {
        return [
            [0, 'CERO CON 00/100 SOLES'],
            [0.5, 'CERO CON 50/100 SOLES'],
            [1, 'UNO CON 00/100 SOLES'],
            [16.05, 'DIECISÉIS CON 05/100 SOLES'],
            [21, 'VEINTIUNO CON 00/100 SOLES'],
            [31.9, 'TREINTA Y UNO CON 90/100 SOLES'],
            [100, 'CIEN CON 00/100 SOLES'],
            [101, 'CIENTO UNO CON 00/100 SOLES'],
            [500, 'QUINIENTOS CON 00/100 SOLES'],
            [1000, 'MIL CON 00/100 SOLES'],
            ['1521.50', 'MIL QUINIENTOS VEINTIUNO CON 50/100 SOLES'],
            [21000, 'VEINTIÚN MIL CON 00/100 SOLES'],
            [101000, 'CIENTO UN MIL CON 00/100 SOLES'],
            [731716.99, 'SETECIENTOS TREINTA Y UN MIL SETECIENTOS DIECISÉIS CON 99/100 SOLES'],
            [1000000, 'UN MILLÓN CON 00/100 SOLES'],
            [21001001, 'VEINTIÚN MILLONES MIL UNO CON 00/100 SOLES'],
        ];
    }

    #[DataProvider('montos')]
    public function test_escribe_el_monto(float|int|string $monto, string $letras): void
    {
        $this->assertSame($letras, MontoEnLetras::soles($monto));
    }
}
