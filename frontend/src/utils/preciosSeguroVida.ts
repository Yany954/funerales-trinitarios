/** Precios del seguro de vida según el año de la fecha de inicio de vigencia. */

export interface PlanSeguro {
  indemnizacion: number;
  precio: number;
}

export interface ListaPreciosSeguro {
  desde: number;
  hasta: number;
  planes: PlanSeguro[];
}

const MILLON = 1_000_000;

export const LISTAS_PRECIOS_SEGURO: readonly ListaPreciosSeguro[] = [
  {
    desde: 2022,
    hasta: 2025,
    planes: [
      { indemnizacion: 5 * MILLON, precio: 6000 },
      { indemnizacion: 10 * MILLON, precio: 13000 },
      { indemnizacion: 20 * MILLON, precio: 27000 },
      { indemnizacion: 50 * MILLON, precio: 39000 },
      { indemnizacion: 80 * MILLON, precio: 55000 },
      { indemnizacion: 100 * MILLON, precio: 67000 },
    ],
  },
  {
    desde: 2026,
    hasta: 2028,
    planes: [
      { indemnizacion: 5 * MILLON, precio: 6000 },
      { indemnizacion: 10 * MILLON, precio: 17000 },
      { indemnizacion: 20 * MILLON, precio: 35000 },
      { indemnizacion: 50 * MILLON, precio: 45000 },
      { indemnizacion: 80 * MILLON, precio: 62000 },
      { indemnizacion: 100 * MILLON, precio: 74000 },
    ],
  },
];

/** Lista que aplica a una fecha "yyyy-mm-dd", o null si no hay fecha o el año está fuera de las listas. */
export function listaPreciosParaFecha(fecha: string): ListaPreciosSeguro | null {
  const anio = Number(fecha.slice(0, 4));
  if (!anio) return null;
  return LISTAS_PRECIOS_SEGURO.find((l) => anio >= l.desde && anio <= l.hasta) ?? null;
}
