// Tipos de TypeScript con la forma EXACTA del JSON que responde la API.
// Cada uno corresponde a un datos_publicos() del servidor (app/entidades y app/servicios).
//
// El dinero llega como TEXTO ("130000.00"), nunca como número: así no se pierden
// centavos (RNF-08). Para mostrarlo se usa formatearDinero (src/util/formato.ts).
// Las fechas llegan como texto "AAAA-MM-DD".

/** Texto con un valor de dinero, por ejemplo "130000.00" o "-50000.00". */
export type Dinero = string;

export interface Usuario {
  id_usuario: number;
  nombre: string;
  correo: string;
}

export interface RespuestaUsuario {
  usuario: Usuario;
  token?: string;   // v2 (D-43): solo en la app de Android, al iniciar sesión o registrarse
}

/** RN-60 a RN-63. */
export interface Indicadores {
  saldo_total: Dinero;
  total_reservado: Dinero;
  disponible: Dinero;
  disponible_negativo: boolean;
}

/** Un porcentaje calculado por la API, con un decimal: "55.1". La interfaz no lo calcula. */
export type Porcentaje = string;

export interface TotalSubcategoria {
  id_categoria: number;
  nombre: string;
  total: Dinero;
  porcentaje: Porcentaje;   // sobre el total de su tipo (no sobre su raíz)
}

/** Una categoría raíz con su total consolidado (RN-27): total = directo + subcategorías. */
export interface TotalCategoria {
  id_categoria: number;
  nombre: string;
  total: Dinero;
  porcentaje: Porcentaje;          // sobre el total de su tipo (ingresos o egresos)
  directo: Dinero;
  porcentaje_directo: Porcentaje;
  subcategorias: TotalSubcategoria[];
}

export interface ResumenPeriodo {
  desde: string;
  hasta: string;
  ingresos: Dinero;
  egresos: Dinero;
  balance: Dinero;
  ajustes: { aumentos: Dinero; disminuciones: Dinero };
  categorias: { ingresos: TotalCategoria[]; egresos: TotalCategoria[] };
}

export interface RespuestaResumen {
  indicadores: Indicadores;
  periodo: ResumenPeriodo;
}

/** Un mes del resumen mensual (GET /api/resumen/mensual). mes: "2026-06". */
export interface TotalMes {
  mes: string;
  ingresos: Dinero;
  egresos: Dinero;
  balance: Dinero;
}

/** Valores permitidos por la base (ck_cuenta_tipo, D-16). */
export type TipoCuenta = "EFECTIVO" | "AHORROS" | "CORRIENTE" | "BILLETERA_DIGITAL" | "OTRA";

/** Una cuenta con su saldo ya calculado por la API (RN-11). */
export interface Cuenta {
  id_cuenta: number;
  nombre: string;
  tipo: TipoCuenta;
  saldo_inicial: Dinero;
  saldo: Dinero;
  saldo_negativo: boolean;   // RN-14: se avisa, no se bloquea
  activa: boolean;           // false = archivada (RN-12)
  creado_en: string;
}

/** Lo que se envía para crear o editar una cuenta. */
export interface DatosCuenta {
  nombre: string;
  tipo: TipoCuenta;
  saldo_inicial: Dinero;
}

/** RN-20. */
export type TipoCategoria = "INGRESO" | "EGRESO";

/** v2 (D-27): a qué límite cuenta un egreso. NINGUNA = a ninguno. */
export type NaturalezaGasto = "NECESIDAD" | "OCIO" | "NINGUNA";

export interface Categoria {
  id_categoria: number;
  id_padre: number | null;   // null = categoría raíz
  nombre: string;
  tipo: TipoCategoria;
  activa: boolean;           // false = desactivada (RN-25)
  se_reparte: boolean;       // v2 (D-24): solo raíces de ingreso; las subcategorías heredan
  naturaleza: NaturalezaGasto | null;   // v2 (D-27): solo raíces de egreso; las subcategorías heredan
  id_bolsillo: number | null;   // v2 (D-39): solo NINGUNA («Ahorro»): con qué bolsillo se paga
}

/** Una categoría raíz con sus subcategorías: el árbol tiene solo dos niveles (RN-21). */
export interface RamaCategoria extends Categoria {
  subcategorias: Categoria[];
}

export type TipoMovimiento = "INGRESO" | "EGRESO" | "TRANSFERENCIA" | "AJUSTE_AUMENTO" | "AJUSTE_DISMINUCION";

/** Solo VIGENTE cuenta en saldos y totales (RN-70). */
export type EstadoMovimiento = "VIGENTE" | "ANULADO";

/** Un movimiento del historial, con los nombres de su cuenta y categoría. */
export interface Movimiento {
  id_movimiento: number;
  tipo: TipoMovimiento;
  estado: EstadoMovimiento;
  fecha: string;
  monto: Dinero;
  descripcion: string | null;
  id_cuenta: number;
  nombre_cuenta: string;
  id_cuenta_destino: number | null;       // solo en una TRANSFERENCIA
  nombre_cuenta_destino: string | null;
  id_categoria: number | null;            // null en transferencias y ajustes
  nombre_categoria: string | null;
  id_transferencia: number | null;        // en un EGRESO: es un cargo de esa transferencia (RN-34)
  aplicar_plan: boolean;                  // v2 (D-30): solo INGRESO; true = se reparte con el plan en uso
  id_bolsillo: number | null;             // v2 (D-35): solo EGRESO; el bolsillo con el que se pagó
  nombre_bolsillo: string | null;
  creado_en: string;
  actualizado_en: string;
}

/** Lo que se envía para registrar o corregir un ingreso o egreso. */
export interface DatosMovimiento {
  id_cuenta: number;
  id_categoria: number;
  monto: Dinero;
  fecha: string;
  descripcion: string;
  aplicar_plan?: boolean;   // v2 (D-30): solo ingresos. Sin enviarlo, decide la categoría
  id_bolsillo?: number | null;   // v2 (D-35): solo egresos. null = sale del presupuesto del mes
}

/** Filtros opcionales del historial (RF-14). */
export interface FiltroHistorial {
  desde?: string;
  hasta?: string;
  id_cuenta?: number;
  tipo?: TipoMovimiento;
  id_categoria?: number;
  estado?: EstadoMovimiento;
}

/** Una transferencia con sus cargos (RN-34): el usuario la ve como UNA operación. */
export interface Transferencia extends Movimiento {
  cargos: Movimiento[];
  total_cargos: Dinero;   // suma de los cargos VIGENTES, calculada por la API
}

/** Un cargo: valor real que cobró el banco (RN-36), categoría de egreso y descripción opcional. */
export interface DatosCargo {
  monto: Dinero;
  id_categoria: number;
  descripcion: string;
}

export interface DatosTransferencia {
  id_cuenta_origen: number;
  id_cuenta_destino: number;
  monto: Dinero;
  fecha: string;
  descripcion: string;
}

/** Lo que responde la API al ajustar un saldo (RF-17). ajuste es null si el saldo ya coincidía (RN-51). */
export interface ResultadoAjuste {
  saldo_anterior: Dinero;
  cuenta: Cuenta;
  ajuste: Movimiento | null;
}

/** Un bolsillo: reserva virtual, sin cuenta (D-10). Es meta si tiene monto objetivo (D-08). */
export interface Bolsillo {
  id_bolsillo: number;
  nombre: string;
  descripcion: string | null;
  es_meta: boolean;
  monto_objetivo: Dinero | null;
  fecha_objetivo: string | null;
  valor_actual: Dinero;                 // el registro más reciente del historial (D-09)
  progreso_porcentaje: string | null;   // "35.00", calculado por la API (RN-48); null si no es meta
  activo: boolean;                      // false = archivado (RN-49)
  creado_en: string;
  valor_total: Dinero;                  // v2 (D-29): propio + subbolsillos activos
  id_padre: number | null;              // v2 (D-29): null = bolsillo principal
  porcentaje: string | null;            // v2 (D-29): parte de lo que llega al padre
  aporte_mensual: Dinero | null;        // v2 (D-29): monto fijo que se aparta cada mes
}

/** Un cambio de valor del historial (RN-44). */
export interface ValorBolsillo {
  valor: Dinero;
  registrado_en: string;
}

/** Lo que se envía al crear o editar. Sin monto_objetivo (null): bolsillo genérico. */
export interface DatosBolsillo {
  nombre: string;
  descripcion: string;
  monto_objetivo: Dinero | null;
  fecha_objetivo: string | null;
  aporte_mensual: Dinero | null;   // v2 (D-29)
  id_padre?: number | null;        // v2 (D-29): solo al crear
}

// ---------------------------------------------------------------------------
// Planes de distribución (v2, etapa 1: app/rutas/planes.py, D-22 y D-23)
// ---------------------------------------------------------------------------

/** NECESIDAD y OCIO: dinero para gastar en el mes. RESERVA: dinero que se guarda en un bolsillo. */
export type Naturaleza = "NECESIDAD" | "OCIO" | "RESERVA";

export interface Porcion {
  id_porcion: number;
  nombre: string;
  naturaleza: Naturaleza;
  porcentaje: string;   // "55.00": texto, igual que el dinero
  id_bolsillo: number | null;       // solo RESERVA: dónde se guarda (D-25)
  nombre_bolsillo: string | null;
}

export interface Plan {
  id_plan: number;
  nombre: string;
  en_uso: boolean;        // el plan con el que se reparte (máximo uno)
  activo: boolean;        // false = archivado
  creado_en: string;
  porciones: Porcion[];   // solo las activas, de mayor a menor porcentaje
  aviso: string | null;   // texto si las necesidades pasan del 55 % (no bloquea)
}

/** Un plan listo de la aplicación (6 jarras, 50/30/20...), para partir de él. */
export interface Plantilla {
  codigo: string;
  nombre: string;
  porciones: { nombre: string; naturaleza: Naturaleza; porcentaje: string }[];
}

/** Una porción como se envía. Sin id_porcion: porción nueva. */
export interface DatosPorcion {
  id_porcion?: number;
  nombre: string;
  naturaleza: Naturaleza;
  porcentaje: string;
  id_bolsillo?: number | null;   // solo RESERVA; sin él se enlaza solo al usar el plan
}

/** Lo que recibió una porción del plan de un ingreso (v2, D-25). */
export interface Reparto {
  id_porcion: number;
  nombre_porcion: string;
  naturaleza: Naturaleza;
  id_bolsillo: number | null;
  nombre_bolsillo: string | null;
  porcentaje: string;
  monto: Dinero;
  aplicado: boolean;   // false = se deshizo (ingreso anulado o en una categoría que no se reparte)
}

/** Respuesta de registrar, ver, corregir, anular o reactivar un movimiento (v2). */
export interface RespuestaMovimiento {
  movimiento: Movimiento;
  reparto: Reparto[];
  avisos: string[];
}

/** Necesidades y ocio del mes con el plan (GET /api/distribucion, v2 D-28). */
export interface MesConPlan {
  mes: string;            // "2026-12"
  tiene_plan: boolean;
  repartido: Dinero;
  necesidades: { asignado: Dinero; gastado: Dinero; apartado: Dinero; tomado: Dinero; queda: Dinero };   // tomado: D-32
  apartados: { id_bolsillo: number; nombre: string; aporte_mensual: Dinero; monto: Dinero }[];   // D-29
  ocio: {
    asignado: Dinero;
    deuda_anterior: Dinero;   // lo que se pasó el mes anterior y «Me lo gané» no cubrió
    tomado: Dinero;           // D-32: lo que se pasó de aquí a bolsillos
    limite: Dinero;
    gastado: Dinero;
    queda: Dinero;
    porcentaje_usado: Porcentaje | null;
    aviso: string | null;
  };
  gustos: Dinero | null;  // valor del bolsillo «Me lo gané» (antes Gustos; null si no existe)
  me_lo_gane: {           // D-33: la recompensa por controlar el ocio
    id_bolsillo: number | null;
    valor: Dinero | null;
    objetivo: Dinero | null;            // su meta, si tiene
    progreso_porcentaje: Porcentaje | null;
    ganado_mes_anterior: Dinero;        // lo que sobró del ocio el mes pasado
    cubierto_mes_anterior: Dinero;      // lo que cubrió porque el mes pasado se pasó
    racha: number;                      // meses seguidos en que sobró ocio
  };
  sin_asignar: Dinero;    // D-32: libre que no es del presupuesto del mes (puede ser negativo)
}

/** v2 (D-32): de dónde sale el dinero que se agrega a un bolsillo. */
export type OrigenAporte = "SIN_ASIGNAR" | "NECESIDAD" | "OCIO";
