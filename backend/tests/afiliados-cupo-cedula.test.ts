/** Cédula repetida, categoría "antiguo" y cupo de fallecidos. */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { crearAfiliado, CrearAfiliadoInput } from "../src/application/afiliados/crear-afiliado.usecase";
import { actualizarBeneficiarios } from "../src/application/afiliados/actualizarBeneficiarios.usecase";
import { actualizarAfiliado } from "../src/application/afiliados/actualizarAfiliado.usecase";
import { crearTitularSeguro } from "../src/application/seguros/seguroVida";
import {
  contarBeneficiariosQueOcupanCupo,
  contarUsoDeCupo,
  limiteBeneficiariosDelPlan,
} from "../src/domain/value-objects/cupo-beneficiarios";
import type { Afiliado, Beneficiario } from "../src/domain/entities/afiliado";
import type { AfiliadosRepository } from "../src/application/ports/afiliados.repository";
import type { PagosRepository } from "../src/application/ports/pagos.repository";

const meta = { tipo: "humano", canal: "dashboard-web", identificador: "uid", fecha: new Date() } as const;
const d = (s: string) => new Date(`${s}T00:00:00.000Z`);
const soloDigitos = (c: string) => c.replace(/\D/g, "");

function repoFalso(iniciales: Afiliado[] = []) {
  const docs = new Map(iniciales.map((a) => [a.id, a]));
  let creados = 0;
  const repo = {
    async crear(a: Omit<Afiliado, "id">) {
      const nuevo = { ...a, id: `nuevo${++creados}` } as Afiliado;
      docs.set(nuevo.id, nuevo);
      return nuevo;
    },
    async obtenerPorId(id: string) {
      return docs.get(id) ?? null;
    },
    async actualizar(id: string, cambios: Partial<Afiliado>) {
      const a = { ...docs.get(id)!, ...cambios } as Afiliado;
      docs.set(id, a);
      return a;
    },
    async sincronizarPersonasCubiertas() {},
    async buscarTitularesPorCedula(cedula: string) {
      return [...docs.values()].filter((a) => soloDigitos(a.cedula) === soloDigitos(cedula));
    },
  } as unknown as AfiliadosRepository;
  return { repo, docs, creados: () => creados };
}

function existente(extra: Partial<Afiliado> = {}): Afiliado {
  return {
    id: "a1",
    nombreCompleto: "Ana Pérez",
    cedula: "1.234.567",
    numeroContrato: "55",
    sede: "Pailitas",
    planId: "p1",
    fechaAfiliacion: d("2024-01-01"),
    fechaAfiliacionReal: d("2024-01-01"),
    valorCuotaMensual: 25000,
    estadoPlan: "activo",
    beneficiarios: [],
    ultimoPago: null,
    tieneSeguroVida: false,
    metadata: meta,
    ...extra,
  } as Afiliado;
}

const entrada = (extra: Partial<CrearAfiliadoInput> = {}): CrearAfiliadoInput => ({
  nombreCompleto: "Ana Pérez",
  cedula: "1234567",
  numeroContrato: "99",
  sede: "Pailitas",
  planId: "p2",
  fechaAfiliacionReal: "2026-11-01",
  valorCuotaMensual: 30000,
  beneficiarios: [],
  tieneSeguroVida: false,
  ...extra,
});

const benes = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ nombre: `Persona ${i}`, parentesco: "Hijo", cedula: `90${i}` }));

const seguro = {
  precioMensual: 17000,
  valorIndemnizacion: 10000000,
  fechaInicio: d("2025-02-01"),
  beneficiarios: [{ nombre: "Hija", parentesco: "Hija", porcentaje: 100 }],
  estado: "activo",
  periodoCubiertoHasta: "2026-10",
  ultimoPago: null,
} as unknown as Afiliado["seguroVida"];

describe("cédula repetida", () => {
  it("no crea otro afiliado aunque la cédula venga con otro formato", async () => {
    const { repo, creados } = repoFalso([existente()]);
    await assert.rejects(crearAfiliado(repo, entrada(), meta), /Ya existe un afiliado/);
    assert.equal(creados(), 0);
  });

  it("el mensaje no expone la cédula ni el nombre (va a los logs)", async () => {
    const { repo } = repoFalso([existente()]);
    await assert.rejects(crearAfiliado(repo, entrada(), meta), (e: Error) => !e.message.includes("1234567") && !e.message.includes("Ana"));
  });

  it("sin cédula sí deja crear", async () => {
    const { repo, creados } = repoFalso([existente({ cedula: "" })]);
    await crearAfiliado(repo, entrada({ cedula: "" }), meta);
    assert.equal(creados(), 1);
  });

  it("si solo tenía seguro, le agrega el plan al mismo registro y conserva el seguro", async () => {
    const previo = existente({ soloSeguro: true, numeroContrato: "", planId: "", valorCuotaMensual: 0, estadoPlan: "inactivo", tieneSeguroVida: true, seguroVida: seguro });
    const { repo, docs, creados } = repoFalso([previo]);
    const r = await crearAfiliado(repo, entrada({ tieneSeguroVida: true, beneficiarios: benes(2) }), meta);
    assert.equal(creados(), 0);
    assert.equal(r.yaTeniaSeguro, true);
    const a = docs.get("a1")!;
    assert.equal(a.soloSeguro, false);
    assert.equal(a.planId, "p2");
    assert.equal(a.valorCuotaMensual, 30000);
    assert.equal(a.beneficiarios.length, 2);
    assert.equal(a.seguroVida, seguro);
  });

  it("no convierte un registro de otra sede", async () => {
    const { repo, docs } = repoFalso([existente({ soloSeguro: true, sede: "Pelaya", seguroVida: seguro })]);
    await assert.rejects(crearAfiliado(repo, entrada(), meta), /sede Pelaya/);
    assert.equal(docs.get("a1")!.soloSeguro, true);
  });

  it("no crea un titular de solo seguro con cédula existente", async () => {
    const { repo, creados } = repoFalso([existente()]);
    const seguroEntrada = { precioMensual: 17000, valorIndemnizacion: 10000000, fechaPago: "2026-11-01", beneficiarios: [{ nombre: "Hija", parentesco: "Hija", porcentaje: 100 }] };
    await assert.rejects(
      crearTitularSeguro(repo, {} as PagosRepository, { nombreCompleto: "Ana", cedula: "1234567", sede: "Pailitas", seguroVida: seguroEntrada }, meta),
      /Ya existe un afiliado/
    );
    assert.equal(creados(), 0);
  });
});

describe("afiliados antiguos", () => {
  it("el límite es 20 en cualquier plan y sede", () => {
    assert.equal(limiteBeneficiariosDelPlan("Girasol", "Pailitas", true), 20);
    assert.equal(limiteBeneficiariosDelPlan("Integral", "Pelaya", true), 20);
    assert.equal(limiteBeneficiariosDelPlan("Integral", "Pelaya"), 8);
  });

  it("11 beneficiarios no cambian la cuota aunque llegue marcado adicional", async () => {
    const { repo } = repoFalso();
    const lista = benes(11).map((b) => ({ ...b, adicional: true }));
    const { afiliado } = await crearAfiliado(repo, entrada({ antiguo: true, beneficiarios: lista }), meta, 20);
    assert.equal(afiliado.valorCuotaMensual, 30000);
    assert.ok(afiliado.beneficiarios.every((b) => !b.adicional));
  });

  it("no deja pasar de 20", async () => {
    const { repo } = repoFalso();
    await assert.rejects(crearAfiliado(repo, entrada({ antiguo: true, beneficiarios: benes(21) }), meta, 20), /máximo 20/);
  });

  it("los adicionales que ya pagaba siguen cobrándose y cuentan dentro de los 20", async () => {
    const pagaba: Beneficiario = { nombre: "Adicional", parentesco: "Hijo", cedula: "777", adicional: true, fechaAdicion: d("2024-01-01") };
    const { repo, docs } = repoFalso([existente({ antiguo: true, valorCuotaMensual: 35000, beneficiarios: [pagaba] })]);
    await assert.rejects(
      actualizarBeneficiarios(repo, { afiliadoId: "a1", beneficiarios: [{ nombre: "Adicional", parentesco: "Hijo", cedula: "777" }, ...benes(20)] }, meta, 20),
      /máximo 20/
    );
    await actualizarBeneficiarios(repo, { afiliadoId: "a1", beneficiarios: [{ nombre: "Adicional", parentesco: "Hijo", cedula: "777" }, ...benes(19)] }, meta, 20);
    assert.equal(docs.get("a1")!.valorCuotaMensual, 35000);
    assert.equal(contarUsoDeCupo(docs.get("a1")!.beneficiarios, 2026, true), 20);
  });

  it("no deja quitar la categoría si supera el cupo normal", async () => {
    const lista = benes(11).map((b) => ({ ...b, fechaAdicion: d("2024-01-01") }));
    const { repo, docs } = repoFalso([existente({ antiguo: true, beneficiarios: lista })]);
    await assert.rejects(actualizarAfiliado(repo, { id: "a1", antiguo: false }, meta, 7), /No se puede quitar/);
    assert.equal(docs.get("a1")!.antiguo, true);
  });
});

describe("cupo de fallecidos", () => {
  const fallecido = (fecha: string): Beneficiario => ({
    nombre: "F", parentesco: "Madre", cedula: "", fechaAdicion: d("2020-01-01"), fallecido: true, fechaFallecimiento: d(fecha),
  });

  it("quien falleció en un año anterior no ocupa cupo", () => {
    assert.equal(contarBeneficiariosQueOcupanCupo([fallecido("2024-06-15")], 2026), 0);
  });

  it("quien falleció este año conserva el cupo hasta el año siguiente", () => {
    assert.equal(contarBeneficiariosQueOcupanCupo([fallecido("2026-06-15")], 2026), 1);
    assert.equal(contarBeneficiariosQueOcupanCupo([fallecido("2026-06-15")], 2027), 0);
  });

  it("el 1 de enero cuenta para ese año (se lee en UTC)", () => {
    assert.equal(contarBeneficiariosQueOcupanCupo([fallecido("2026-01-01")], 2026), 1);
  });

  it("con un fallecido de 2024 y 6 activos se puede agregar el séptimo", async () => {
    const activos = benes(6).map((b) => ({ ...b, fechaAdicion: d("2024-01-01") }));
    const { repo, docs } = repoFalso([existente({ beneficiarios: [...activos, fallecido("2024-06-15")] })]);
    await actualizarBeneficiarios(repo, { afiliadoId: "a1", beneficiarios: benes(7) }, meta, 7);
    assert.equal(docs.get("a1")!.beneficiarios.length, 8); // el fallecido se conserva como constancia
  });
});
