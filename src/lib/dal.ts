import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { usuarioUbicaciones, usuarios, type Rol } from "@/db/schema";
import { leerSesion } from "./session";

/** Usuario de la sesión actual, leído de la base en cada request (así un usuario desactivado pierde acceso de inmediato). */
export const usuarioActual = cache(async () => {
  const s = await leerSesion();
  if (!s) return null;
  const [u] = await db
    .select({ id: usuarios.id, nombre: usuarios.nombre, email: usuarios.email, rol: usuarios.rol, activo: usuarios.activo })
    .from(usuarios)
    .where(eq(usuarios.id, s.uid));
  if (!u || !u.activo) return null;
  // Salas a cargo (solo cuentan para roles con alcance "su sala")
  const salas = await db
    .select({ id: usuarioUbicaciones.ubicacionId })
    .from(usuarioUbicaciones)
    .where(eq(usuarioUbicaciones.usuarioId, u.id));
  return { ...u, ubicacionIds: salas.map((x) => x.id) };
});

export type UsuarioSesion = NonNullable<Awaited<ReturnType<typeof usuarioActual>>>;

export async function requerirUsuario() {
  const u = await usuarioActual();
  if (!u) redirect("/login");
  return u;
}

export async function requerirRol(...roles: Rol[]) {
  const u = await requerirUsuario();
  if (!roles.includes(u.rol)) redirect("/?error=permiso");
  return u;
}

/** Para server actions: lanza un error en vez de redirigir. */
export async function exigir(cond: (u: UsuarioSesion) => boolean, mensaje = "No tienes permiso para esta acción") {
  const u = await usuarioActual();
  if (!u) throw new Error("Tu sesión terminó. Ingresa de nuevo.");
  if (!cond(u)) throw new Error(mensaje);
  return u;
}
