import { Afiliado } from "../../domain/entities/afiliado";
import { MetadataCambio } from "../../domain/value-objects/metadata-cambio";
import { AfiliadosRepository } from "../ports/afiliados.repository";
import { parsearFechaValida } from "../../domain/value-objects/fecha";
import { normalizarCelular } from "../../domain/value-objects/celular";
import { contarBeneficiariosQueOcupanCupo } from "../../domain/value-objects/cupo-beneficiarios";

export interface ActualizarAfiliadoInput {
  id: string;
  nombreCompleto?: string;
  cedula?: string;
  numeroContrato?: string;
  planId?: string;
  fechaAfiliacionReal?: string;
  valorCuotaMensual?: number;
  tieneSeguroVida?: boolean;
  aseguradora?: string;
  fechaNacimiento?: string;
  ubicacion?: string; // "" = quitar (queda la sede)
  observaciones?: string;
  celular?: string; // "" = quitar
  antiguo?: boolean;
}

/** `limiteNormal`: cupo del plan sin la categoría antiguo; se usa al desmarcarla. */
export async function actualizarAfiliado(
  repo: AfiliadosRepository,
  input: ActualizarAfiliadoInput,
  metadata: MetadataCambio,
  limiteNormal?: number
): Promise<Afiliado> {
const { id, fechaAfiliacionReal, fechaNacimiento, celular, antiguo, ...resto } = input;
const cambios: Partial<Omit<Afiliado, "id">> = { ...resto, metadata };
if (antiguo !== undefined) {
  cambios.antiguo = antiguo === true;
  if (!cambios.antiguo && limiteNormal !== undefined) {
    const actual = await repo.obtenerPorId(id);
    const ocupados = contarBeneficiariosQueOcupanCupo(actual?.beneficiarios ?? [], new Date().getUTCFullYear());
    if (ocupados > limiteNormal) {
      throw new Error(`No se puede quitar "Antiguo": tiene ${ocupados} beneficiarios y el cupo normal de su plan es ${limiteNormal}. Retira los que sobran primero.`);
    }
  }
}
if (celular !== undefined) {
  const limpio = celular.trim() === "" ? "" : normalizarCelular(celular);
  if (limpio === null) throw new Error("El celular debe tener 10 números y empezar por 3.");
  cambios.celular = limpio;
}
if (fechaAfiliacionReal) cambios.fechaAfiliacionReal = parsearFechaValida(fechaAfiliacionReal, "fecha de afiliación");
if (fechaNacimiento) cambios.fechaNacimiento = parsearFechaValida(fechaNacimiento, "fecha de nacimiento");

  const actualizado = await repo.actualizar(id, cambios);
  if ((input.nombreCompleto || input.cedula) && !actualizado.soloSeguro) {
    await repo.sincronizarPersonasCubiertas(actualizado);
  }
  return actualizado;
}