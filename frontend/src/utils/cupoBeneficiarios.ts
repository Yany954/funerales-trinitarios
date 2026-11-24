import type { Beneficiario } from "../types";

export const LIMITE_BENEFICIARIOS_POR_ANIO = 7;
export const LIMITE_BENEFICIARIOS_PLAN_INTEGRAL = 8;
/** Afiliados "antiguos": conservan su cuota y pueden tener hasta 20 beneficiarios en cualquier plan. */
export const LIMITE_BENEFICIARIOS_ANTIGUOS = 20;
export const VALOR_BENEFICIARIO_ADICIONAL = 10000;

/** Cupos sin costo extra: antiguos 20; el plan integral de la sede Pelaya 8; todo lo demás, 7. */
export function limiteBeneficiariosDelPlan(nombrePlan: string | undefined, sede: string | undefined, antiguo?: boolean): number {
  if (antiguo) return LIMITE_BENEFICIARIOS_ANTIGUOS;
  const sinTildes = (t: string | undefined) => (t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const esIntegralPelaya = sinTildes(nombrePlan).includes("integral") && sinTildes(sede) === "pelaya";
  return esIntegralPelaya ? LIMITE_BENEFICIARIOS_PLAN_INTEGRAL : LIMITE_BENEFICIARIOS_POR_ANIO;
}

/** Las fechas sin hora se guardan en UTC medianoche: leerlas en hora local las corre un día. */
function anioDe(valor: unknown): number | undefined {
  if (!valor) return undefined;
  const conToDate = valor as { toDate?: () => Date };
  const fecha = conToDate.toDate ? conToDate.toDate() : new Date(valor as string);
  return isNaN(fecha.getTime()) ? undefined : fecha.getUTCFullYear();
}

export function contarBeneficiariosQueOcupanCupo(beneficiarios: Beneficiario[], anioReferencia: number): number {
  return beneficiarios.filter((b) => {
  if (b.adicional) return false;
  if (estaRetirado(b)) return false;
  return !b.fallecido || anioDe(b.fechaFallecimiento) === anioReferencia;
}).length;
}
export function contarAdicionalesActivos(beneficiarios: Beneficiario[]): number {
  return beneficiarios.filter((b) => b.adicional && !b.fallecido && !estaRetirado(b)).length;
}
/** Lo que se compara contra el límite. En un antiguo, los adicionales que ya pagaba cuentan dentro de los 20. */
export function contarUsoDeCupo(beneficiarios: Beneficiario[], anioReferencia: number, antiguo?: boolean): number {
  const ocupados = contarBeneficiariosQueOcupanCupo(beneficiarios, anioReferencia);
  return antiguo ? ocupados + contarAdicionalesActivos(beneficiarios) : ocupados;
}
/** Personas cubiertas hoy: sin fallecidos ni retirados (ellos quedan solo como constancia). */
export function contarBeneficiariosActivos(beneficiarios: Beneficiario[] | undefined): number {
  return (beneficiarios ?? []).filter((b) => !b.fallecido && !estaRetirado(b)).length;
}
export function estaRetirado(b: Beneficiario): boolean {
  const ultima = b.novedades?.[b.novedades.length - 1];
  return ultima?.tipo === "retiro";
}
