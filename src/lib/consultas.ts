import "server-only";
import { asc, inArray } from "drizzle-orm";
import { db } from "@/db";
import { ubicaciones } from "@/db/schema";
import type { UsuarioSesion } from "./dal";
import { puede } from "./permisos";

/** Ubicaciones que el usuario puede ver: todas, o solo las salas a su cargo. */
export async function ubicacionesVisibles(u: UsuarioSesion) {
  if (puede.verTodasLasUbicaciones(u.rol)) return db.select().from(ubicaciones).orderBy(asc(ubicaciones.nombre));
  if (u.ubicacionIds.length === 0) return [];
  return db.select().from(ubicaciones).where(inArray(ubicaciones.id, u.ubicacionIds)).orderBy(asc(ubicaciones.nombre));
}

export const cop = (n: number) => "$" + Math.round(n).toLocaleString("es-CO");
export const fecha = (d: Date | null) =>
  d ? new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeZone: "America/Bogota" }).format(d) : "—";
