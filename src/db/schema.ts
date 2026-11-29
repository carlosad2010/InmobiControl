import {
  pgTable, pgEnum, serial, integer, text, boolean, timestamp, bigint, index, primaryKey,
} from "drizzle-orm/pg-core";

// El orden coincide con el del tipo en Postgres tras scripts/migrar-roles.ts
export const rolEnum = pgEnum("rol", [
  "administrador",
  "coordinador_sala",
  "logistica",
  "mercadeo",
  "administrativo_financiero",
  "comercial",
]);
export const tipoUbicacionEnum = pgEnum("tipo_ubicacion", ["sala_ventas", "apto_modelo", "bodega"]);
export const estadoArticuloEnum = pgEnum("estado_articulo", ["bueno", "regular", "danado", "baja"]);
export const tipoMovimientoEnum = pgEnum("tipo_movimiento", ["ingreso", "traslado", "baja"]);
export const estadoMovimientoEnum = pgEnum("estado_movimiento", ["pendiente", "aprobado", "rechazado"]);

export const proyectos = pgTable("proyectos", {
  id: serial("id").primaryKey(),
  nombre: text("nombre").notNull(),
  departamento: text("departamento"),
  ciudad: text("ciudad").notNull(),
  // Estado comercial tal como lo publica conaltura.com (lanzamiento, en construcción, entrega inmediata…)
  etapa: text("etapa"),
  creadoEn: timestamp("creado_en", { withTimezone: true }).defaultNow().notNull(),
});

export const ubicaciones = pgTable("ubicaciones", {
  id: serial("id").primaryKey(),
  proyectoId: integer("proyecto_id").references(() => proyectos.id),
  nombre: text("nombre").notNull(),
  tipo: tipoUbicacionEnum("tipo").notNull(),
  departamento: text("departamento"),
  // Municipio según DIVIPOLA (src/data/divipola.json)
  ciudad: text("ciudad").notNull(),
  direccion: text("direccion"),
  abierta: boolean("abierta").default(true).notNull(),
  creadoEn: timestamp("creado_en", { withTimezone: true }).defaultNow().notNull(),
});

export const usuarios = pgTable("usuarios", {
  id: serial("id").primaryKey(),
  nombre: text("nombre").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  rol: rolEnum("rol").notNull(),
  // Las salas a cargo están en usuario_ubicaciones (un usuario puede tener varias)
  activo: boolean("activo").default(true).notNull(),
  creadoEn: timestamp("creado_en", { withTimezone: true }).defaultNow().notNull(),
});

/** Salas o bodegas a cargo de un usuario (muchos a muchos). Solo aplica a roles con alcance "su sala". */
export const usuarioUbicaciones = pgTable("usuario_ubicaciones", {
  usuarioId: integer("usuario_id").references(() => usuarios.id, { onDelete: "cascade" }).notNull(),
  ubicacionId: integer("ubicacion_id").references(() => ubicaciones.id, { onDelete: "cascade" }).notNull(),
}, (t) => [primaryKey({ columns: [t.usuarioId, t.ubicacionId] }), index("usuario_ubicaciones_ubicacion_idx").on(t.ubicacionId)]);

export const imagenes = pgTable("imagenes", {
  id: serial("id").primaryKey(),
  mime: text("mime").notNull(),
  // JPEG comprimido en el navegador, guardado en base64 (MVP; luego Vercel Blob o S3)
  datos: text("datos").notNull(),
  creadoEn: timestamp("creado_en", { withTimezone: true }).defaultNow().notNull(),
});

export const articulos = pgTable("articulos", {
  id: serial("id").primaryKey(),
  codigo: text("codigo").notNull().unique(),
  nombre: text("nombre").notNull(),
  categoria: text("categoria").notNull(),
  descripcion: text("descripcion"),
  ubicacionId: integer("ubicacion_id").references(() => ubicaciones.id).notNull(),
  estado: estadoArticuloEnum("estado").default("bueno").notNull(),
  valorCompra: bigint("valor_compra", { mode: "number" }).default(0).notNull(),
  imagenId: integer("imagen_id").references(() => imagenes.id),
  verificadoEn: timestamp("verificado_en", { withTimezone: true }).defaultNow().notNull(),
  creadoPor: integer("creado_por").references(() => usuarios.id),
  creadoEn: timestamp("creado_en", { withTimezone: true }).defaultNow().notNull(),
  actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("articulos_ubicacion_idx").on(t.ubicacionId)]);

export const movimientos = pgTable("movimientos", {
  id: serial("id").primaryKey(),
  articuloId: integer("articulo_id").references(() => articulos.id, { onDelete: "cascade" }).notNull(),
  tipo: tipoMovimientoEnum("tipo").notNull(),
  origenId: integer("origen_id").references(() => ubicaciones.id),
  destinoId: integer("destino_id").references(() => ubicaciones.id),
  motivo: text("motivo"),
  estado: estadoMovimientoEnum("estado").default("pendiente").notNull(),
  solicitadoPor: integer("solicitado_por").references(() => usuarios.id).notNull(),
  resueltoPor: integer("resuelto_por").references(() => usuarios.id),
  creadoEn: timestamp("creado_en", { withTimezone: true }).defaultNow().notNull(),
  resueltoEn: timestamp("resuelto_en", { withTimezone: true }),
});

export const historial = pgTable("historial", {
  id: serial("id").primaryKey(),
  articuloId: integer("articulo_id").references(() => articulos.id, { onDelete: "cascade" }).notNull(),
  accion: text("accion").notNull(),
  detalle: text("detalle"),
  usuarioId: integer("usuario_id").references(() => usuarios.id),
  creadoEn: timestamp("creado_en", { withTimezone: true }).defaultNow().notNull(),
});

export type Usuario = typeof usuarios.$inferSelect;
export type Rol = (typeof rolEnum.enumValues)[number];
export type EstadoArticulo = (typeof estadoArticuloEnum.enumValues)[number];
