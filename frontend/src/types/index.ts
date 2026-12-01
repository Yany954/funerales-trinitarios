// Espejo (simplificado) de backend/src/domain/entities — mantener sincronizado
// a mano por ahora; si el proyecto crece, mover a un paquete compartido.

// ============================================================
// Sedes / navegación
// ============================================================

export type Sede = "Pailitas" | "Tamalameque" | "Pelaya" | "Curumaní";

/**
 * Ubicaciones (veredas, corregimientos u otros municipios) que atiende cada sede.
 * Si un afiliado no tiene ubicación elegida, se entiende que es la misma sede.
 */
export const UBICACIONES_POR_SEDE: Record<string, string[]> = {
  Pailitas: ["Las Vegas", "Palestina", "Floresta"],
  Curumaní: ["Sabana Grande", "San Roque"],
  Pelaya: [
    "Floresta",
    "Costilla",
    "San Bernardo",
    "Ayacucho",
    "Simaña",
    "La Sabana",
    "Pueblo Nuevo",
    "Mundo al revés",
    "Las Palmas",
    "Los Naranjos",
    "La Gloria",
    "La Mata",
    "Simaña",
  ],
  Tamalameque: ["Antequera", "Brisas", "Pasacorriendo", "La Boca"],
};

/** Ubicación que se muestra: la elegida, la vereda de registros viejos, o la sede por defecto. */
export function ubicacionDe(a: { ubicacion?: string; vereda?: string; sede: string }): string {
  return a.ubicacion || a.vereda || a.sede;
}

export interface NavItem {
  label: string;
  path: string;
  icon: string; // nombre del ícono de lucide-react
}

// ============================================================
// Afiliados y beneficiarios
// ============================================================

/** Beneficiario tal como se LEE de un afiliado (incluye historial). */
export interface Beneficiario {
  nombre: string;
  parentesco: string;
  cedula: string;
  fechaNacimiento?: unknown; // Timestamp de Firestore o string ISO, según de dónde llegue
  fechaAdicion?: unknown;
  fallecido?: boolean;
  fechaFallecimiento?: unknown;
  certificadoDefuncionURL?: string;
  adicional?: boolean; // pagó $10.000/mes aparte por superar el cupo
  novedades?: { tipo: "ingreso" | "retiro"; fecha: unknown; motivo?: string }[];
}

/** Beneficiario tal como se ENVÍA desde un formulario — sin campos que solo maneja el backend. */
export interface BeneficiarioEntrada {
  nombre: string;
  parentesco: string;
  cedula: string;
  fechaNacimiento?: string; // "yyyy-mm-dd"
  adicional?: boolean;
}

export interface Afiliado {
  id: string;
  nombreCompleto: string;
  cedula: string;
  numeroContrato: string;
  sede: Sede;
  ubicacion?: string;
  /** @deprecated nombre viejo de `ubicacion`; solo se lee en registros antiguos. */
  vereda?: string;
  planId: string;
  fechaNacimiento?: unknown;
  fechaAfiliacionReal: unknown;
  valorCuotaMensual: number;
  estadoPlan: "activo" | "inactivo" | "en mora";
  beneficiarios: Beneficiario[];
  tieneSeguroVida: boolean;
  seguroVida?: SeguroVida;
  /** Titular que solo tiene seguro de vida, sin plan exequial. */
  soloSeguro?: boolean;
  /** Afiliado antiguo: conserva su cuota y puede tener hasta 20 beneficiarios sin cobro adicional. */
  antiguo?: boolean;
  /** Celular de contacto (lo puede agregar el titular desde la app). */
  celular?: string;
  /** Foto que sube el titular desde la app. */
  fotoPerfilURL?: string;
}

// ============================================================
// Seguro de vida (lo paga el titular, aparte de la cuota del plan)
// ============================================================

/** El titular no puede tener más de esta edad al activar el seguro (los beneficiarios no tienen límite). */
export const EDAD_MAXIMA_TITULAR_SEGURO = 80;
export const MAXIMO_BENEFICIARIOS_SEGURO = 10;

export interface BeneficiarioSeguro {
  nombre: string;
  parentesco: string;
  cedula?: string;
  edad?: number; // opcional, sin límite
  porcentaje: number; // parte de la indemnización; entre todos suman 100
}

export interface SeguroVida {
  precioMensual: number;
  valorIndemnizacion: number;
  beneficiarios?: BeneficiarioSeguro[];
  /** @deprecated formato viejo (un solo beneficiario); usar beneficiariosDelSeguro(). */
  beneficiario?: Omit<BeneficiarioSeguro, "porcentaje">;
  fechaInicio: unknown; // fecha de inicio de vigencia
  estado: "activo" | "en mora";
  periodoCubiertoHasta?: string | null;
}

/** Lee los beneficiarios del seguro, incluido el formato viejo de un solo beneficiario (100 %). */
export function beneficiariosDelSeguro(s?: SeguroVida): BeneficiarioSeguro[] {
  if (!s) return [];
  if (Array.isArray(s.beneficiarios)) return s.beneficiarios;
  return s.beneficiario ? [{ ...s.beneficiario, porcentaje: 100 }] : [];
}

/** Datos del seguro que se envían desde un formulario. fechaPago solo al activarlo. */
export interface SeguroVidaEntrada {
  precioMensual: number;
  valorIndemnizacion: number;
  beneficiarios: BeneficiarioSeguro[];
  fechaPago?: string; // al activarlo: fecha de inicio de vigencia (y del primer pago)
  fechaInicio?: string; // solo al editar: fecha de inicio de vigencia
}

export interface GuardarSeguroVidaInput extends SeguroVidaEntrada {
  afiliadoId: string;
}

/** Titular que solo tiene seguro de vida (sin plan exequial). */
export interface CrearTitularSeguroInput {
  nombreCompleto: string;
  cedula?: string;
  fechaNacimiento?: string;
  sede: Sede;
  ubicacion?: string;
  seguroVida: SeguroVidaEntrada;
}

export interface CrearAfiliadoInput {
  nombreCompleto: string;
  cedula: string;
  numeroContrato: string;
  sede: Sede;
  ubicacion?: string;
  planId: string;
  fechaNacimiento?: string;
  fechaAfiliacionReal: string;
  valorCuotaMensual: number;
  beneficiarios: BeneficiarioEntrada[];
  tieneSeguroVida: boolean;
  seguroVida?: SeguroVidaEntrada;
  aseguradora?: string;
  observaciones?: string;
  antiguo?: boolean;
}

export interface ActualizarAfiliadoInput {
  id: string;
  nombreCompleto?: string;
  cedula?: string;
  numeroContrato?: string;
  planId?: string;
  fechaNacimiento?: string;
  fechaAfiliacionReal?: string;
  valorCuotaMensual?: number;
  tieneSeguroVida?: boolean;
  aseguradora?: string;
  observaciones?: string;
  ubicacion?: string;
  celular?: string; // "" = quitar
  antiguo?: boolean;
}

export interface ActualizarBeneficiariosInput {
  afiliadoId: string;
  beneficiarios: BeneficiarioEntrada[];
}

export interface IdentificadorBeneficiario {
  afiliadoId: string;
  cedulaBeneficiario: string;
  nombreBeneficiario?: string;
}
export interface RegistrarFallecimientoBeneficiarioInput extends IdentificadorBeneficiario {
  fechaFallecimiento: string;
  certificadoDefuncionURL: string;
}
export interface RegistrarNovedadBeneficiarioInput extends IdentificadorBeneficiario {
  tipo: "ingreso" | "retiro";
  fecha: string;
  motivo?: string;
}
export interface DeshacerNovedadBeneficiarioInput extends IdentificadorBeneficiario {
  quitar: "fallecimiento" | "novedad";
}

export interface PersonaCubierta {
  id: string;
  nombreCompleto: string;
  cedula: string;
  esTitular: boolean;
  parentesco?: string;
  afiliadoId: string;
}

export interface ResultadoBusquedaAfiliado {
  persona: PersonaCubierta;
  afiliado: Afiliado;
}

// ============================================================
// Planes funerarios
// ============================================================

export interface PlanFunerario {
  id: string;
  nombre: string;
  valorMensual: number;
  /** Editados en el dashboard; vacío = los de la hoja (utils/beneficiosPlan.ts). */
  beneficios?: string[];
}

export interface CrearPlanInput {
  nombre: string;
  valorMensual: number;
}

export interface ActualizarPlanInput {
  id: string;
  nombre?: string;
  /** Un beneficio por elemento. [] = volver a los de la hoja. */
  beneficios?: string[];
}

export interface HistorialPrecioPlan {
  planId: string;
  anio: string;
  valorMensual: number;
}

export interface GuardarPrecioAnioInput {
  planId: string;
  anio: string;
  valorMensual: number;
}

// ============================================================
// Convenios y tarifas
// ============================================================

export type TipoConvenio = "empresa_exequial" | "alcaldia" | "interno";

export interface Convenio {
  id: string;
  nombre: string;
  tipo: TipoConvenio;
  numeroContrato?: string;
  coberturaGeografica: string[];
}

export interface CrearConvenioInput {
  nombre: string;
  tipo: TipoConvenio;
  numeroContrato?: string;
  coberturaGeografica: string[];
}

export interface ActualizarConvenioInput {
  id: string;
  nombre?: string;
  tipo?: TipoConvenio;
  numeroContrato?: string;
  coberturaGeografica?: string[];
}

export interface TarifaConvenio {
  anio: string;
  servicioCompletoBasico?: number;
  servicioCompletoSemilujo?: number;
  servicioCompletoLujo?: number;
  iniciales?: number;
  finales?: number;
  trasladoLocal?: number;
  trasladoFluvial?: number;
  precioCofre?: number;
  precioBoveda?: number;
}

export interface GuardarTarifaInput extends TarifaConvenio {
  convenioId: string;
}

export interface DuplicarTarifaInput {
  convenioId: string;
  anioOrigen: string;
  anioDestino: string;
}

// ============================================================
// Cofres
// ============================================================

export type NivelCofre = "basico" | "semilujo" | "lujo";
export type CategoriaCofre = "estandar" | "ancho" | "infantil";

export interface TipoCofre {
  id: string;
  categoria: CategoriaCofre;
  nivel?: NivelCofre;
  tamanoCm?: number;
  referencia: string;
  precio: number;
  fotoURL?: string;
  descripcion?: string;
}

export interface CrearTipoCofreInput {
  categoria: CategoriaCofre;
  nivel?: NivelCofre;
  tamanoCm?: number;
  referencia: string;
  precio: number;
  fotoURL?: string;
  descripcion?: string;
}

export interface ActualizarTipoCofreInput {
  id: string;
  categoria?: CategoriaCofre;
  nivel?: NivelCofre;
  tamanoCm?: number;
  referencia?: string;
  precio?: number;
  fotoURL?: string;
  descripcion?: string;
}

// ============================================================
// Flores
// ============================================================

export interface Flor {
  id: string;
  nombre: string;
  fotoURL?: string;
  precioCosto: number;
  precioPublico: number;
}

export interface CrearFlorInput {
  nombre: string;
  precioCosto: number;
  precioPublico: number;
  fotoURL?: string;
}

export interface ActualizarFlorInput {
  id: string;
  nombre?: string;
  precioCosto?: number;
  precioPublico?: number;
  fotoURL?: string;
}

// ============================================================
// Inventario
// ============================================================

export interface InventarioCofre {
  id: string;
  sede: string;
  tipoCofreId: string;
  cantidadDisponible: number;
}

export interface ActualizarInventarioInput {
  sede: string;
  tipoCofreId: string;
  cantidadDisponible: number;
}

// ============================================================
// Bóvedas
// ============================================================

export type EstadoBoveda = "vigente" | "por vencer" | "vencida";

export interface Boveda {
  id: string;
  sede: Sede;
  servicioId?: string;
  zona: string;
  fechaInicio: string; // yyyy-mm-dd
  fechaLimite: string; // yyyy-mm-dd, calculada por el backend
  valorArriendo: number;
  incluyeExhumacion: boolean;
  estado: EstadoBoveda;
}

export interface RegistrarBovedaInput {
  sede: Sede;
  servicioId?: string;
  zona?: string;
  itemBovedaId?: string;
  valorArriendo?: number;
  fechaInicio: string;
  incluyeExhumacion: boolean;
}

/** Catálogo de precios para bóvedas alquiladas SIN servicio asociado. */
export interface ItemBoveda {
  id: string;
  nombre: string;
  zona: string;
  precio: number;
}

export interface CrearItemBovedaInput {
  nombre: string;
  zona: string;
  precio: number;
}

export interface ActualizarItemBovedaInput {
  id: string;
  nombre?: string;
  zona?: string;
  precio?: number;
}

// ============================================================
// Servicios
// ============================================================

export type TipoServicio = "traslado" | "servicio completo" | "traslado + servicio completo";
export type TipoTraslado = "local" | "fluvial" | "ninguno";
export type EstadoFacturacion = "pendiente por facturar" | "facturado" | "pagado";
export type TipoPago = "pendiente" | "convenio_alcaldia" | "afiliado";

export interface ItemServicio {
  concepto: string;
  cantidad: number;
  valorUnitario: number;
  valorTotal: number;
}

export interface Servicio {
  id: string;
  fechaServicio: string; // Timestamp serializado -> string al leer de Firestore en el frontend
  sede: Sede;
  convenioId: string;
  afiliadoId?: string;
  esAfiliado: boolean;
  cedulaTitular?: string;
  fallecido: { nombreCompleto: string; cedula?: string };
  tipoServicio: TipoServicio;
  tipoTraslado: TipoTraslado;
  usoBoveda: { usada: boolean };
  tuvoMisaOCulto: "misa" | "culto" | "ninguno";
  itemsServicio: ItemServicio[];
  valorTotal: number;
  estadoFacturacion: EstadoFacturacion;
  tipoPago?: TipoPago;
  documentosAdjuntos: string[];
  facturaURL?: string;
  comprobantePagoURL?: string;
}

/** Versión liviana de Servicio, usada en el historial dentro de la ficha del afiliado. */
export interface ServicioResumen {
  id: string;
  fechaServicio: string;
  sede: string;
  tipoServicio: string;
  valorTotal: number;
  estadoFacturacion: string;
  facturaURL?: string;
  comprobantePagoURL?: string;
}

export interface RegistrarServicioInput {
  fechaServicio: string;
  sede: Sede;
  convenioId: string;
  afiliadoId?: string;
  esAfiliado: boolean;
  cedulaTitular?: string;
  fallecido: { nombreCompleto: string; cedula?: string };
  tipoServicio: TipoServicio;
  tipoTraslado: TipoTraslado;
  usaBoveda: boolean;
  valorBoveda?: number;
  tuvoMisaOCulto: "misa" | "culto" | "ninguno";
  itemsServicio: ItemServicio[];
  observaciones?: string;
}

export interface ActualizarServicioInput {
  id: string;
  fechaServicio?: string;
  convenioId?: string;
  esAfiliado?: boolean;
  cedulaTitular?: string;
  fallecido?: { nombreCompleto: string; cedula?: string };
  tipoServicio?: TipoServicio;
  tipoTraslado?: TipoTraslado;
  usaBoveda?: boolean;
  valorBoveda?: number;
  tuvoMisaOCulto?: "misa" | "culto" | "ninguno";
  itemsServicio?: ItemServicio[];
  documentosAdjuntos?: string[];
  observaciones?: string;
}

// ============================================================
// Facturación
// ============================================================

export interface CambiarEstadoFacturacionInput {
  servicioId: string;
  nuevoEstado: EstadoFacturacion;
  facturaURL?: string;
  comprobantePagoURL?: string;
}

export interface ActualizarTipoPagoInput {
  servicioId: string;
  tipoPago: TipoPago;
}

// ============================================================
// Pagos (mensualidad de afiliados)
// ============================================================

export interface Pago {
  id: string;
  afiliadoId: string;
  sede: Sede;
  fecha: string;
  valor: number;
  periodoCubierto: string;
  comprobanteURL?: string;
  numeroRecibo?: string;
}

export interface RegistrarPagoInput {
  afiliadoId: string;
  sede: Sede;
  fecha: string;
  valor: number;
  periodoCubierto: string;
  comprobanteURL?: string;
  numeroRecibo?: string;
}
export interface ActualizarPagoInput {
  id: string;
  fecha?: string;
  valor?: number;
  periodoCubierto?: string;
  comprobanteURL?: string;
  numeroRecibo?: string;
}

// ============================================================
// Reportes
// ============================================================

export type TipoFiltroReporte = "alcaldia" | "convenio" | "sede";

export interface FilaReporte {
  fecha: string;
  fallecido: string;
  valor: number;
  descripcion: string;
  usoBoveda: boolean;
}

export interface GenerarReporteInput {
  filtroTipo: TipoFiltroReporte;
  filtroValor: string;
  fechaInicio: string;
  fechaFin: string;
}

export type FiltroReporteMensual = "todos" | "convenioPendienteFacturar" | "facturado" | "facturadoAlcaldia";

export interface FilaReporteMensual {
  id: string;
  fecha: string;
  sede: string;
  convenio: string;
  fallecido: string;
  servicioPrestado: string;
  boveda: boolean;
  valorTotal: number;
  estadoFacturacion: string;
}

export interface GenerarReporteMensualInput {
  sede?: string;
  filtro: FiltroReporteMensual;
  fechaInicio: string;
  fechaFin: string;
}

// ============================================================
// Usuarios
// ============================================================

export interface UsuarioListado {
  uid: string;
  email: string;
  nombre: string;
  rol: "admin" | "empleado";
  sede: string;
  deshabilitado: boolean;
}

export interface CrearUsuarioInput {
  nombre: string;
  email: string;
  rol: "admin" | "empleado";
  sede: string;
}