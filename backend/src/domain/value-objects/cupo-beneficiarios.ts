import { Beneficiario } from "../entities/afiliado";
import { estaRetirado } from "./estado-beneficiario";

export const LIMITE_BENEFICIARIOS_POR_ANIO = 7;
export const LIMITE_BENEFICIARIOS_PLAN_INTEGRAL = 8;
/** Afiliados "antiguos": conservan su cuota y pueden tener hasta 20 beneficiarios en cualquier plan. */
export const LIMITE_BENEFICIARIOS_ANTIGUOS = 20;
/** Lo que se suma a la cuota mensual por cada beneficiario por encima del cupo. */
export const VALOR_BENEFICIARIO_ADICIONAL = 10000;

/** Las fechas sin hora se guardan en UTC medianoche: el año se lee en UTC para no correrse un día. */
export function contarBeneficiariosQueOcupanCupo(beneficiarios: Beneficiario[], anioReferencia: number): number {
  return beneficiarios.filter((b) => {
    if (b.adicional) return false; // los adicionales pagan aparte, no ocupan cupo
    if (estaRetirado(b)) return false; // el retiro libera el cupo
    if (!b.fallecido) return true;
    return b.fechaFallecimiento?.getUTCFullYear() === anioReferencia; // fallecido: ocupa solo hasta fin de ese año
  }).length;
}

/** Cupos sin costo extra: antiguos 20; el plan integral de la sede Pelaya 8; todo lo demás, 7. */
export function limiteBeneficiariosDelPlan(nombrePlan: string | undefined, sede: string | undefined, antiguo?: boolean): number {
  if (antiguo) return LIMITE_BENEFICIARIOS_ANTIGUOS;
  const sinTildes = (t: string | undefined) => (t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const esIntegralPelaya = sinTildes(nombrePlan).includes("integral") && sinTildes(sede) === "pelaya";
  return esIntegralPelaya ? LIMITE_BENEFICIARIOS_PLAN_INTEGRAL : LIMITE_BENEFICIARIOS_POR_ANIO;
}

/** Adicionales que hoy suman a la cuota (los retirados o fallecidos dejan de cobrarse). */
export function contarAdicionalesActivos(beneficiarios: Beneficiario[]): number {
  return beneficiarios.filter((b) => b.adicional && !b.fallecido && !estaRetirado(b)).length;
}

/**
 * Lo que se compara contra el límite. En un antiguo, los adicionales que ya
 * pagaba también cuentan: su tope de 20 es sobre todos los beneficiarios activos.
 */
export function contarUsoDeCupo(beneficiarios: Beneficiario[], anioReferencia: number, antiguo?: boolean): number {
  const ocupados = contarBeneficiariosQueOcupanCupo(beneficiarios, anioReferencia);
  return antiguo ? ocupados + contarAdicionalesActivos(beneficiarios) : ocupados;
}

/** Cuánto cambia la cuota mensual al pasar de una lista de beneficiarios a otra. */
export function ajusteCuotaPorAdicionales(antes: Beneficiario[], despues: Beneficiario[]): number {
  return (contarAdicionalesActivos(despues) - contarAdicionalesActivos(antes)) * VALOR_BENEFICIARIO_ADICIONAL;
}
