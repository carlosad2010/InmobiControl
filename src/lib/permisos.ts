import type { Rol } from "@/db/schema";

/**
 * Roles alineados con los actores de la arquitectura inicial.
 * Migración de los roles anteriores: auxiliar_sala → coordinador_sala, bodeguero → logistica.
 */
export const ROLES: Record<Rol, string> = {
  administrador: "Administrador del sistema",
  coordinador_sala: "Coordinador de sala",
  logistica: "Logística",
  mercadeo: "Mercadeo",
  administrativo_financiero: "Administrativa y financiera",
  comercial: "Equipo comercial",
};

export const DESCRIPCION_ROL: Record<Rol, string> = {
  administrador: "Control total: usuarios, ubicaciones, eliminar y aprobar todo.",
  coordinador_sala: "Responde por su sala: registra, fotografía, reporta estado y solicita traslados.",
  logistica: "Montajes, desmontajes y traslados: los ejecuta directamente entre salas y bodegas.",
  mercadeo: "Define la dotación y la imagen: registra artículos y consulta qué se puede reutilizar.",
  administrativo_financiero: "Controla activos y costos: aprueba traslados y bajas y ve la valorización.",
  comercial: "Usa las salas con clientes: consulta el inventario y reporta daños.",
};

export const ESTADOS = {
  bueno: "Bueno",
  regular: "Regular",
  danado: "Dañado",
  baja: "De baja",
} as const;

export const TIPOS_UBICACION = {
  sala_ventas: "Sala de ventas",
  apto_modelo: "Apartamento modelo",
  bodega: "Bodega",
} as const;

export const CATEGORIAS = [
  "Mobiliario",
  "Decoración",
  "Electrodomésticos",
  "Tecnología",
  "Material publicitario",
  "Otros",
];

/** Alcance de una capacidad: `true` en todas las ubicaciones, `"propia"` solo en la sala asignada. */
export type Alcance = boolean | "propia";
export type Capacidad =
  | "verInventario" | "registrarArticulo" | "editarArticulo" | "reportarEstado"
  | "solicitarMovimiento" | "trasladoDirecto" | "aprobarTraslados" | "aprobarBajas"
  | "verValorizacion" | "eliminar" | "gestionarUsuarios" | "gestionarUbicaciones";

export const CAPACIDADES: Record<Capacidad, string> = {
  verInventario: "Ver inventario",
  registrarArticulo: "Registrar artículos",
  editarArticulo: "Editar artículos y fotos",
  reportarEstado: "Reportar estado o daño",
  solicitarMovimiento: "Solicitar traslado o baja",
  trasladoDirecto: "Trasladar sin aprobación",
  aprobarTraslados: "Aprobar traslados",
  aprobarBajas: "Aprobar bajas",
  verValorizacion: "Ver valorización",
  eliminar: "Eliminar registros",
  gestionarUsuarios: "Gestionar usuarios",
  gestionarUbicaciones: "Gestionar salas y bodegas",
};

const NADA: Record<Capacidad, Alcance> = {
  verInventario: false, registrarArticulo: false, editarArticulo: false, reportarEstado: false,
  solicitarMovimiento: false, trasladoDirecto: false, aprobarTraslados: false, aprobarBajas: false,
  verValorizacion: false, eliminar: false, gestionarUsuarios: false, gestionarUbicaciones: false,
};

/** Matriz de permisos: única fuente de verdad para las acciones del servidor y las pantallas. */
export const MATRIZ: Record<Rol, Record<Capacidad, Alcance>> = {
  administrador: Object.fromEntries(Object.keys(NADA).map((k) => [k, true])) as Record<Capacidad, Alcance>,
  coordinador_sala: {
    ...NADA,
    verInventario: "propia", registrarArticulo: "propia", editarArticulo: "propia",
    reportarEstado: "propia", solicitarMovimiento: "propia",
  },
  logistica: {
    ...NADA,
    verInventario: true, registrarArticulo: true, editarArticulo: true, reportarEstado: true,
    solicitarMovimiento: true, trasladoDirecto: true,
  },
  mercadeo: {
    ...NADA,
    verInventario: true, registrarArticulo: true, editarArticulo: true, reportarEstado: true,
    solicitarMovimiento: true, verValorizacion: true,
  },
  administrativo_financiero: {
    ...NADA,
    verInventario: true, editarArticulo: true, reportarEstado: true, solicitarMovimiento: true,
    aprobarTraslados: true, aprobarBajas: true, verValorizacion: true,
  },
  comercial: {
    ...NADA,
    verInventario: true, reportarEstado: true,
  },
};

/** Roles que deben tener una sala asignada (alguna capacidad limitada a "su" sala). */
export const requiereSala = (r: Rol) => Object.values(MATRIZ[r]).includes("propia");

type Sujeto = { rol: Rol; ubicacionIds: number[] };

/** ¿Tiene la capacidad en alguna ubicación? */
export function tiene(r: Rol, c: Capacidad) {
  return MATRIZ[r][c] !== false;
}

/** ¿Tiene la capacidad sobre una ubicación concreta? */
export function tieneEn(u: Sujeto, c: Capacidad, ubicacionId: number | null | undefined) {
  const a = MATRIZ[u.rol][c];
  if (a === "propia") return ubicacionId != null && u.ubicacionIds.includes(ubicacionId);
  return a;
}

/** Atajos de capacidades globales. */
export const puede = {
  gestionarUsuarios: (r: Rol) => MATRIZ[r].gestionarUsuarios === true,
  gestionarUbicaciones: (r: Rol) => MATRIZ[r].gestionarUbicaciones === true,
  eliminar: (r: Rol) => MATRIZ[r].eliminar === true,
  verTodasLasUbicaciones: (r: Rol) => MATRIZ[r].verInventario === true,
  trasladoDirecto: (r: Rol) => MATRIZ[r].trasladoDirecto === true,
  aprobarTraslados: (r: Rol) => MATRIZ[r].aprobarTraslados === true,
  aprobarBajas: (r: Rol) => MATRIZ[r].aprobarBajas === true,
  aprobarAlgo: (r: Rol) => MATRIZ[r].aprobarTraslados === true || MATRIZ[r].aprobarBajas === true,
  verValorizacion: (r: Rol) => MATRIZ[r].verValorizacion === true,
};

const consultaMaps = (direccion: string | null, ciudad: string, departamento?: string | null) =>
  [direccion, ciudad, departamento && !ciudad.includes(departamento) ? departamento : null, "Colombia"].filter(Boolean).join(", ");

/** Enlace a Google Maps a partir de la dirección, el municipio y el departamento. */
export function enlaceMaps(direccion: string | null, ciudad: string, departamento?: string | null) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(consultaMaps(direccion, ciudad, departamento))}`;
}

/** Mapa embebible de Google Maps (no requiere API key). */
export function mapaEmbebido(direccion: string | null, ciudad: string, departamento?: string | null) {
  return `https://maps.google.com/maps?q=${encodeURIComponent(consultaMaps(direccion, ciudad, departamento))}&z=16&output=embed`;
}
