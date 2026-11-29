"use server";
import bcrypt from "bcryptjs";
import { and, count, eq, inArray, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { articulos, rolEnum, ubicaciones, usuarioUbicaciones, usuarios, type Rol } from "@/db/schema";
import { exigir } from "@/lib/dal";
import { puede, requiereSala } from "@/lib/permisos";
import type { EstadoForm } from "./articulos";
import divipola from "@/data/divipola.json";

const soloAdmin = () => exigir((u) => puede.gestionarUsuarios(u.rol), "Solo el administrador puede hacer esto");

const UsuarioSchema = z.object({
  nombre: z.string().trim().min(2, { error: "Escribe el nombre completo" }),
  email: z.email({ error: "Escribe un correo válido" }).trim().toLowerCase(),
  rol: z.enum(rolEnum.enumValues, { error: "Elige un rol" }),
});
const Password = z.string().min(8, { error: "La contraseña debe tener al menos 8 caracteres" });

/**
 * Salas marcadas en el formulario (casillas `ubicacionIds`).
 * Los roles con alcance "su sala" necesitan al menos una; los demás ven todo y no guardan salas.
 */
async function salasPara(rol: Rol, fd: FormData) {
  if (!requiereSala(rol)) return [];
  const ids = [...new Set(fd.getAll("ubicacionIds").map(Number).filter((n) => Number.isInteger(n) && n > 0))];
  if (ids.length === 0) throw new Error("Marca al menos una sala a cargo del coordinador");
  const existen = await db.select({ id: ubicaciones.id }).from(ubicaciones).where(inArray(ubicaciones.id, ids));
  if (existen.length !== ids.length) throw new Error("Una de las salas marcadas ya no existe. Recarga la página.");
  return ids;
}

async function quedaOtroAdmin(excluirId: number) {
  const [r] = await db
    .select({ n: count() })
    .from(usuarios)
    .where(and(eq(usuarios.rol, "administrador"), eq(usuarios.activo, true), ne(usuarios.id, excluirId)));
  return r.n > 0;
}

export async function crearUsuario(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  try {
    await soloAdmin();
    const v = UsuarioSchema.safeParse(Object.fromEntries(fd));
    if (!v.success) return { error: v.error.issues[0].message };
    const p = Password.safeParse(fd.get("password"));
    if (!p.success) return { error: p.error.issues[0].message };
    const [existe] = await db.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.email, v.data.email));
    if (existe) return { error: "Ya existe un usuario con ese correo" };
    const salas = await salasPara(v.data.rol, fd);

    const [nuevo] = await db
      .insert(usuarios)
      .values({ nombre: v.data.nombre, email: v.data.email, rol: v.data.rol, passwordHash: await bcrypt.hash(p.data, 10) })
      .returning({ id: usuarios.id });
    if (salas.length) {
      try {
        await db.insert(usuarioUbicaciones).values(salas.map((ubicacionId) => ({ usuarioId: nuevo.id, ubicacionId })));
      } catch {
        // Sin salas el coordinador quedaría inservible: se deshace la creación
        await db.delete(usuarios).where(eq(usuarios.id, nuevo.id));
        return { error: "No se pudieron asignar las salas. Intenta de nuevo." };
      }
    }
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/admin/usuarios");
  return { ok: "Usuario creado. Comparte la contraseña inicial por un canal seguro." };
}

export async function editarUsuario(id: number, _: EstadoForm, fd: FormData): Promise<EstadoForm> {
  try {
    const yo = await soloAdmin();
    const v = UsuarioSchema.safeParse(Object.fromEntries(fd));
    if (!v.success) return { error: v.error.issues[0].message };
    const activo = fd.get("activo") === "on";
    if ((v.data.rol !== "administrador" || !activo) && !(await quedaOtroAdmin(id))) {
      return { error: "Debe quedar al menos un administrador activo" };
    }
    if (id === yo.id && !activo) return { error: "No puedes desactivar tu propio usuario" };
    const [dup] = await db.select({ id: usuarios.id }).from(usuarios).where(and(eq(usuarios.email, v.data.email), ne(usuarios.id, id)));
    if (dup) return { error: "Ese correo ya lo usa otro usuario" };

    const password = String(fd.get("password") ?? "");
    let passwordHash: string | undefined;
    if (password) {
      const p = Password.safeParse(password);
      if (!p.success) return { error: p.error.issues[0].message };
      passwordHash = await bcrypt.hash(p.data, 10);
    }
    const salas = await salasPara(v.data.rol, fd);

    // Una sola transacción: datos del usuario + reemplazo completo de sus salas
    const actualizar = db
      .update(usuarios)
      .set({ nombre: v.data.nombre, email: v.data.email, rol: v.data.rol, activo, ...(passwordHash ? { passwordHash } : {}) })
      .where(eq(usuarios.id, id));
    const limpiar = db.delete(usuarioUbicaciones).where(eq(usuarioUbicaciones.usuarioId, id));
    if (salas.length) {
      await db.batch([actualizar, limpiar, db.insert(usuarioUbicaciones).values(salas.map((ubicacionId) => ({ usuarioId: id, ubicacionId })))]);
    } else {
      await db.batch([actualizar, limpiar]);
    }
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/admin/usuarios");
  return { ok: "Usuario actualizado" };
}

export async function eliminarUsuario(id: number): Promise<EstadoForm> {
  try {
    const yo = await soloAdmin();
    if (id === yo.id) return { error: "No puedes eliminar tu propio usuario" };
    if (!(await quedaOtroAdmin(id))) return { error: "Debe quedar al menos un administrador activo" };
    try {
      await db.delete(usuarios).where(eq(usuarios.id, id));
    } catch {
      // Tiene artículos o movimientos a su nombre: se desactiva para conservar la trazabilidad
      await db.update(usuarios).set({ activo: false }).where(eq(usuarios.id, id));
    }
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/admin/usuarios");
}

const DEPTOS = divipola as { nombre: string; municipios: { nombre: string }[] }[];

const UbicacionSchema = z
  .object({
    nombre: z.string().trim().min(3, { error: "Escribe el nombre de la ubicación" }),
    tipo: z.enum(["sala_ventas", "apto_modelo", "bodega"], { error: "Elige el tipo" }),
    departamento: z.string().trim().min(2, { error: "Elige el departamento" }),
    ciudad: z.string().trim().min(2, { error: "Elige el municipio" }),
    direccion: z.string().trim().max(200).optional().transform((d) => d || null),
    proyectoId: z.coerce.number().int().positive().optional().or(z.literal("").transform(() => undefined)),
  })
  .refine((x) => DEPTOS.find((d) => d.nombre === x.departamento)?.municipios.some((m) => m.nombre === x.ciudad), {
    error: "El municipio no pertenece al departamento elegido",
  })
  .transform(({ proyectoId, ...x }) => ({ ...x, proyectoId: proyectoId ?? null }));

export async function crearUbicacion(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  try {
    await exigir((u) => puede.gestionarUbicaciones(u.rol), "Solo el administrador gestiona ubicaciones");
    const v = UbicacionSchema.safeParse(Object.fromEntries(fd));
    if (!v.success) return { error: v.error.issues[0].message };
    await db.insert(ubicaciones).values(v.data);
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/ubicaciones");
  return { ok: "Ubicación creada" };
}

export async function editarUbicacion(id: number, _: EstadoForm, fd: FormData): Promise<EstadoForm> {
  try {
    await exigir((u) => puede.gestionarUbicaciones(u.rol), "Solo el administrador gestiona ubicaciones");
    const v = UbicacionSchema.safeParse(Object.fromEntries(fd));
    if (!v.success) return { error: v.error.issues[0].message };
    await db.update(ubicaciones).set(v.data).where(eq(ubicaciones.id, id));
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/ubicaciones");
  revalidatePath("/ubicaciones");
  return { ok: "Ubicación actualizada" };
}

export async function alternarUbicacion(id: number): Promise<EstadoForm> {
  try {
    await exigir((u) => puede.gestionarUbicaciones(u.rol), "Solo el administrador gestiona ubicaciones");
    const [x] = await db.select({ abierta: ubicaciones.abierta }).from(ubicaciones).where(eq(ubicaciones.id, id));
    if (x) await db.update(ubicaciones).set({ abierta: !x.abierta }).where(eq(ubicaciones.id, id));
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/ubicaciones");
  revalidatePath("/");
}

export async function eliminarUbicacion(id: number): Promise<EstadoForm> {
  try {
    await exigir((u) => puede.eliminar(u.rol), "Solo el administrador puede eliminar");
    const [r] = await db.select({ n: count() }).from(articulos).where(eq(articulos.ubicacionId, id));
    if (r.n > 0) return { error: "La ubicación tiene artículos. Trasládalos antes de eliminarla." };
    try {
      await db.delete(ubicaciones).where(eq(ubicaciones.id, id));
    } catch {
      return { error: "La ubicación aparece en traslados o usuarios. Ciérrala en lugar de eliminarla." };
    }
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/ubicaciones");
}
