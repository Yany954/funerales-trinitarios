import { Afiliado, Beneficiario, BeneficiarioEntrada } from "../../domain/entities/afiliado";
import { MetadataCambio } from "../../domain/value-objects/metadata-cambio";
import { claveBeneficiario } from "../../domain/value-objects/beneficiario-clave";
import {
  LIMITE_BENEFICIARIOS_POR_ANIO,
  ajusteCuotaPorAdicionales,
  contarUsoDeCupo,
} from "../../domain/value-objects/cupo-beneficiarios";
import { AfiliadosRepository } from "../ports/afiliados.repository";
import { parsearFechaValida } from "../../domain/value-objects/fecha";
import { estaRetirado } from "../../domain/value-objects/estado-beneficiario";
export interface ActualizarBeneficiariosInput {
  afiliadoId: string;
  beneficiarios: BeneficiarioEntrada[];
}

function parsearFecha(valor: string | undefined): Date | undefined {
  if (!valor) return undefined;
  return parsearFechaValida(valor, "fecha de nacimiento");
}

export async function actualizarBeneficiarios(
  repo: AfiliadosRepository,
  input: ActualizarBeneficiariosInput,
  metadata: MetadataCambio,
  limite = LIMITE_BENEFICIARIOS_POR_ANIO
): Promise<Afiliado> {
  const actual = await repo.obtenerPorId(input.afiliadoId);
  if (!actual) throw new Error("Ese afiliado no existe.");

  const ahora = new Date();
  const usados = new Set<Beneficiario>();

  // Primero por cédula/clave; si no, por nombre (así corregir una cédula
  // mal digitada no borra la fecha de alta ni las novedades).
  function buscarExistente(entrada: { cedula?: string; nombre: string }): Beneficiario | undefined {
    const porClave = actual!.beneficiarios.find((b) => !usados.has(b) && claveBeneficiario(b) === claveBeneficiario(entrada));
    const encontrado =
      porClave ??
      actual!.beneficiarios.find((b) => !usados.has(b) && b.nombre.trim().toLowerCase() === entrada.nombre.trim().toLowerCase());
    if (encontrado) usados.add(encontrado);
    return encontrado;
  }

  const nuevos: Beneficiario[] = input.beneficiarios.map((entrada) => {
    const existente = buscarExistente(entrada);
    const fechaNacimiento = parsearFecha(entrada.fechaNacimiento) ?? existente?.fechaNacimiento;

    if (existente) {
      return { ...existente, nombre: entrada.nombre, parentesco: entrada.parentesco, cedula: entrada.cedula ?? "", fechaNacimiento };
    }
    // Solo los nuevos pueden marcarse como adicionales; los existentes conservan lo que tenían.
    return {
      nombre: entrada.nombre,
      parentesco: entrada.parentesco,
      cedula: entrada.cedula ?? "",
      fechaNacimiento,
      adicional: (!actual.antiguo && entrada.adicional) || undefined, // a los antiguos no se les cobra adicional
      fechaAdicion: ahora,
    };
  });

  // El historial (fallecidos y retirados/inactivos) nunca se pierde,
  // aunque la lista que llegue no lo incluya.
  const conservados = actual.beneficiarios.filter((b) => !usados.has(b) && (b.fallecido || estaRetirado(b)));
  const beneficiariosNuevos = [...nuevos, ...conservados];

  const ocupados = contarUsoDeCupo(beneficiariosNuevos, ahora.getUTCFullYear(), actual.antiguo);
  if (ocupados > limite) {
    throw new Error(
      actual.antiguo
        ? `Un afiliado antiguo puede tener máximo ${limite} beneficiarios. Esta lista tendría ${ocupados}.`
        : `El límite de este plan es de ${limite} beneficiarios por año. Esta lista tendría ${ocupados}. Para agregar más, marca el pago de $10.000/mes por beneficiario adicional.`
    );
  }

  const ajuste = ajusteCuotaPorAdicionales(actual.beneficiarios, beneficiariosNuevos);
  const actualizado = await repo.actualizar(input.afiliadoId, {
    beneficiarios: beneficiariosNuevos,
    ...(ajuste !== 0 && { valorCuotaMensual: actual.valorCuotaMensual + ajuste }),
    metadata,
  });
  await repo.sincronizarPersonasCubiertas(actualizado);
  return actualizado;
}