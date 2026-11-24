import { Afiliado, BeneficiarioEntrada } from "../../domain/entities/afiliado";
import { parsearFechaValida } from "../../domain/value-objects/fecha";
import { estadoSegunMora } from "../../domain/value-objects/mora";
import { normalizarCedula } from "../../domain/value-objects/cedula";
import { SeguroVidaEntrada, validarEdadTitularSeguro, validarSeguroVida } from "../seguros/seguroVida";
import { MetadataCambio } from "../../domain/value-objects/metadata-cambio";
import { Sede } from "../../domain/value-objects/rol-usuario";
import { AfiliadosRepository } from "../ports/afiliados.repository";
import {
  LIMITE_BENEFICIARIOS_POR_ANIO,
  VALOR_BENEFICIARIO_ADICIONAL,
  contarAdicionalesActivos,
  contarUsoDeCupo,
} from "../../domain/value-objects/cupo-beneficiarios";
import { Beneficiario } from "../../domain/entities/afiliado";
export interface CrearAfiliadoInput {
  nombreCompleto: string;
  cedula: string;
  numeroContrato: string;
  sede: Sede;
  planId: string;
  fechaAfiliacionReal: string;
  ubicacion?: string;
  fechaNacimiento?: string;
  valorCuotaMensual: number;
  beneficiarios: BeneficiarioEntrada[];
  tieneSeguroVida: boolean;
  /** Obligatorio si tieneSeguroVida; lo guarda guardarSeguroVida después de crear el afiliado. */
  seguroVida?: SeguroVidaEntrada;
  aseguradora?: string;
  observaciones?: string;
  /** Afiliado antiguo: hasta 20 beneficiarios sin cobro adicional. */
  antiguo?: boolean;
}

export interface ResultadoCrearAfiliado {
  afiliado: Afiliado;
  /** true si la persona ya existía con solo seguro: se le agregó el plan a ese mismo registro. */
  yaTeniaSeguro: boolean;
}

/**
 * Busca si la cédula ya está registrada. Lanza un error si ya tiene plan y
 * devuelve el registro de solo seguro si hay que completarlo. Los mensajes no
 * llevan cédula ni nombre porque terminan en los logs.
 */
async function registroSoloSeguroDeLaCedula(repo: AfiliadosRepository, input: CrearAfiliadoInput): Promise<Afiliado | undefined> {
  if (!normalizarCedula(input.cedula)) return undefined; // la cédula es opcional
  const existentes = await repo.buscarTitularesPorCedula(input.cedula);
  const conPlan = existentes.find((a) => !a.soloSeguro);
  if (conPlan) {
    throw new Error(`Ya existe un afiliado con esta cédula (sede ${conPlan.sede}, contrato ${conPlan.numeroContrato || "sin número"}). No se creó uno nuevo.`);
  }
  if (existentes.length > 1) {
    throw new Error("Hay más de un registro de seguro de vida con esta cédula. Revísalos antes de agregar el plan.");
  }
  const soloSeguro = existentes[0];
  if (soloSeguro && soloSeguro.sede !== input.sede) {
    throw new Error(`Esta cédula ya tiene seguro de vida en la sede ${soloSeguro.sede}. El plan debe agregarse en esa misma sede.`);
  }
  return soloSeguro;
}

export async function crearAfiliado(
  repo: AfiliadosRepository,
  input: CrearAfiliadoInput,
  metadata: MetadataCambio,
  limite = LIMITE_BENEFICIARIOS_POR_ANIO
): Promise<ResultadoCrearAfiliado> {
  if (!input.sede) throw new Error("La sede es obligatoria.");
  if (!input.numeroContrato?.trim()) throw new Error("El número de contrato es obligatorio.");
  if (!input.fechaAfiliacionReal) throw new Error("La fecha de afiliación es obligatoria.");
  if (!input.valorCuotaMensual || input.valorCuotaMensual <= 0) throw new Error("Ingresa el valor de la cuota mensual.");

  const soloSeguro = await registroSoloSeguroDeLaCedula(repo, input);
  // Si ya tiene seguro se conserva tal cual: no hay nada nuevo que validar ni un segundo primer pago.
  const yaTeniaSeguro = !!soloSeguro?.seguroVida;
  if (input.tieneSeguroVida && !yaTeniaSeguro) validarSeguroVida(input.seguroVida, true);

  const fechaAfiliacionReal = parsearFechaValida(input.fechaAfiliacionReal, "fecha de afiliación");
  const fechaNacimiento = input.fechaNacimiento ? parsearFechaValida(input.fechaNacimiento, "fecha de nacimiento") : undefined;
  // Se revisa antes de crear, para no dejar el afiliado creado sin el seguro que se pidió.
  if (input.tieneSeguroVida && !yaTeniaSeguro) validarEdadTitularSeguro(fechaNacimiento ?? soloSeguro?.fechaNacimiento);

  const antiguo = input.antiguo === true;
  const ahora = new Date();
  const beneficiariosConFecha: Beneficiario[] = input.beneficiarios.map((b) => ({
    nombre: b.nombre,
    parentesco: b.parentesco,
    cedula: b.cedula,
    fechaNacimiento: b.fechaNacimiento ? parsearFechaValida(b.fechaNacimiento, `fecha de nacimiento de ${b.nombre}`) : undefined,
    adicional: (!antiguo && b.adicional) || undefined, // a los antiguos no se les cobra adicional
    fechaAdicion: ahora,
  }));
  const ocupados = contarUsoDeCupo(beneficiariosConFecha, ahora.getUTCFullYear(), antiguo);
  if (ocupados > limite) {
    throw new Error(
      antiguo
        ? `Un afiliado antiguo puede tener máximo ${limite} beneficiarios.`
        : `El límite de este plan es de ${limite} beneficiarios por año. Para agregar más, marca el pago de $10.000/mes por beneficiario adicional.`
    );
  }

  const valorCuotaMensual = input.valorCuotaMensual + contarAdicionalesActivos(beneficiariosConFecha) * VALOR_BENEFICIARIO_ADICIONAL;
  const estadoPlan = estadoSegunMora(fechaAfiliacionReal); // sin pagos: en mora si la afiliación ya pasó

  if (soloSeguro) {
    // Mismo documento: conserva seguro, pagos del seguro y cuenta de la app.
    const actualizado = await repo.actualizar(soloSeguro.id, {
      nombreCompleto: input.nombreCompleto,
      numeroContrato: input.numeroContrato,
      planId: input.planId,
      fechaAfiliacionReal,
      valorCuotaMensual,
      estadoPlan,
      beneficiarios: beneficiariosConFecha,
      soloSeguro: false,
      ...(antiguo && { antiguo: true }),
      ...(fechaNacimiento && { fechaNacimiento }),
      ...(input.ubicacion && { ubicacion: input.ubicacion }),
      ...(input.observaciones && { observaciones: input.observaciones }),
      ...(input.tieneSeguroVida && yaTeniaSeguro && { tieneSeguroVida: true }),
      metadata,
    });
    await repo.sincronizarPersonasCubiertas(actualizado);
    return { afiliado: actualizado, yaTeniaSeguro };
  }

  const nuevo: Omit<Afiliado, "id"> = {
    nombreCompleto: input.nombreCompleto,
    cedula: input.cedula,
    numeroContrato: input.numeroContrato,
    sede: input.sede,
    planId: input.planId,
    fechaAfiliacionReal,
    valorCuotaMensual,
    estadoPlan,
    fechaAfiliacion: ahora,
    beneficiarios: beneficiariosConFecha,
    fechaNacimiento,
    ultimoPago: null,
    tieneSeguroVida: false, // se activa con guardarSeguroVida, que además registra el primer pago
    aseguradora: input.aseguradora,
    observaciones: input.observaciones,
    ubicacion: input.ubicacion || undefined,
    antiguo: antiguo || undefined,
    metadata,
  };

  const creado = await repo.crear(nuevo);
  await repo.sincronizarPersonasCubiertas(creado);
  return { afiliado: creado, yaTeniaSeguro: false };
}
