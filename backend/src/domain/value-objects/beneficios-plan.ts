/**
 * Beneficios y condiciones de los planes exequiales, transcritos de la hoja
 * "Beneficios y condiciones planes exequiales Funerales Los Trinitarios"
 * (foto enviada por la empresa el 2026-11-20). Las líneas tachadas a mano en
 * la hoja NO se incluyen.
 *
 * Son los valores PREDETERMINADOS: si en el dashboard (Planes) se editan los
 * beneficios de un plan, se guardan en planes_funerarios/{id}.beneficios y
 * esos tienen prioridad. Un plan que no esté aquí muestra en la app "pregunta
 * en tu sede". Integral sale de la foto de su contrato (2026-11-21), sin el
 * auxilio económico de $1.000.000, que hoy no está vigente.
 *
 * ⚠️ Esta lista está copiada en frontend/src/utils/beneficiosPlan.ts (para
 * prellenar el editor). Un test verifica que sean iguales.
 */

/** Lo que tienen los tres planes. */
export const BENEFICIOS_COMUNES: readonly string[] = [
  "1 suscriptor menor de 69 años.",
  "5 beneficiarios menores de 69 años.",
  "2 beneficiarios (padres o suegros) sin límite de edad.",
  "2 beneficiarios mayores de 70 años, pagando $10.000 adicionales por cada uno.",
  "Fotocopia de las cédulas.",
  "Para la prestación del servicio deben estar al día en el pago de sus cuotas.",
  "Para menores de 69 años, cubre a partir de los 91 días.",
  "Para mayores de 69 años, cubre a partir de los 181 días.",
  "Cubrimiento del 50 % antes de esos períodos, estando al día en el pago.",
  "Trámites legales.",
  "Preservación del cuerpo por 24 horas.",
  "Traslado local e intermunicipal.",
  "Velación en casa o funeraria.",
  "Cinta membreteada.",
  "4 cuñas radiales y tarjeta de condolencias por Facebook.",
  "1 kit de cafetería para 1 noche de velación.",
  "Un arreglo floral.",
  "Ceremonia religiosa o ecuménica.",
  "Carroza fúnebre.",
  "Cuota fija sin incremento anual.",
  "Valor de afiliación: $40.000.",
];

/** Lo que cambia según el plan (va primero en la lista). La clave es el nombre normalizado. */
export const BENEFICIOS_PROPIOS: Readonly<Record<string, readonly string[]>> = {
  girasol: [
    "Cofre forrado.",
    "No cubre traslado a nivel nacional.",
    "Bóveda solo para menores de 70 años (por 1 año) y tapada.",
  ],
  alianza: [
    "Cofre tipo plan básico.",
    "Cubre el 20 % del traslado a nivel nacional.",
    "Bóveda solo para menores de 70 años (por 1 año) y tapada.",
  ],
  bendiciones: [
    "Cofre tipo plan especial.",
    "Cubre el 50 % del traslado a nivel nacional.",
    "Bóveda solo para menores de 70 años (por 2 años) y tapada.",
  ],
  integral: [
    "Trámites legales.",
    "Preservación del cuerpo (24 horas).",
    "Un (1) cofre tipo plan especial.",
    "Traslado del cuerpo a nivel nacional.",
    "Adecuación de velación en casa o sala de velación por 24 horas.",
    "Cinta membreteada.",
    "Avisos: 4 cuñas radiales y tarjeta de condolencias por Facebook.",
    "Un (1) kit de cafetería para una noche de velación.",
    "Un (1) arreglo floral.",
    "Ceremonia religiosa o ecuménica.",
    "Carroza fúnebre.",
    "Bóveda en arrendamiento por cuatro (4) años y tapada.",
    "El servicio se prestará a nivel nacional a través de nuestra red de convenios, previa autorización.",
  ],
};

/** Planes cuya hoja ya es completa: no se les agregan los beneficios comunes. */
const PLANES_CON_LISTA_COMPLETA: readonly string[] = ["integral"];

function normalizar(t: string | undefined | null): string {
  return (t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Beneficios de la hoja para un plan, o null si el plan no está en la hoja. */
export function beneficiosPredeterminados(nombrePlan: string | undefined | null): string[] | null {
  const nombre = normalizar(nombrePlan);
  const clave = Object.keys(BENEFICIOS_PROPIOS).find((k) => nombre.includes(k.replace(/es$/, "")));
  if (!clave) return null;
  return PLANES_CON_LISTA_COMPLETA.includes(clave)
    ? [...BENEFICIOS_PROPIOS[clave]]
    : [...BENEFICIOS_PROPIOS[clave], ...BENEFICIOS_COMUNES];
}

/** Los guardados en el plan tienen prioridad; si no hay, los de la hoja; si tampoco, ninguno. */
export function beneficiosDelPlan(nombrePlan: string | undefined | null, guardados: string[] | undefined | null): string[] {
  const limpios = (guardados ?? []).map((b) => b.trim()).filter(Boolean);
  if (limpios.length > 0) return limpios;
  return beneficiosPredeterminados(nombrePlan) ?? [];
}
