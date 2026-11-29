"use server";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { articulos, historial, imagenes } from "@/db/schema";
import { exigir } from "@/lib/dal";
import { CATEGORIAS, ESTADOS, puede, tiene, tieneEn } from "@/lib/permisos";

export type EstadoForm = { error?: string; ok?: string } | undefined;

const MAX_IMAGEN = 3 * 1024 * 1024; // bytes del base64 ya comprimido

const ArticuloSchema = z.object({
  nombre: z.string().trim().min(2, { error: "El nombre debe tener al menos 2 caracteres" }),
  categoria: z.enum(CATEGORIAS as [string, ...string[]], { error: "Elige una categoría" }),
  descripcion: z.string().trim().max(500).optional(),
  estado: z.enum(["bueno", "regular", "danado"], { error: "Elige un estado" }),
  valorCompra: z.coerce.number().int().min(0, { error: "El valor no puede ser negativo" }),
});

/** Convierte el dataURL que manda el formulario en una fila de `imagenes`. */
async function guardarImagen(dataUrl: string | null) {
  if (!dataUrl) return null;
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) throw new Error("La imagen no tiene un formato válido (usa JPG, PNG o WEBP)");
  if (m[2].length > MAX_IMAGEN) throw new Error("La imagen es demasiado grande");
  const [img] = await db.insert(imagenes).values({ mime: m[1], datos: m[2] }).returning({ id: imagenes.id });
  return img.id;
}

export async function crearArticulo(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  let nuevoId: number;
  try {
    const u = await exigir((x) => tiene(x.rol, "registrarArticulo"), "Tu rol no puede registrar artículos");
    const v = ArticuloSchema.safeParse(Object.fromEntries(fd));
    if (!v.success) return { error: v.error.issues[0].message };

    const ubicacionId = Number(fd.get("ubicacionId"));
    if (!ubicacionId) return { error: "Elige la ubicación del artículo" };
    if (!tieneEn(u, "registrarArticulo", ubicacionId)) {
      return { error: "Solo puedes registrar artículos en tu sala asignada" };
    }

    const imagenId = await guardarImagen((fd.get("imagen") as string) || null);
    const [a] = await db
      .insert(articulos)
      .values({ ...v.data, codigo: `TMP-${randomUUID()}`, ubicacionId, imagenId, creadoPor: u.id })
      .returning({ id: articulos.id });
    await db.update(articulos).set({ codigo: `CNL-${String(a.id).padStart(5, "0")}` }).where(eq(articulos.id, a.id));
    await db.insert(historial).values({ articuloId: a.id, usuarioId: u.id, accion: "Registro", detalle: `Estado: ${ESTADOS[v.data.estado]}` });
    nuevoId = a.id;
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/inventario");
  redirect(`/inventario/${nuevoId}?ok=creado`);
}

export async function editarArticulo(id: number, _: EstadoForm, fd: FormData): Promise<EstadoForm> {
  try {
    const u = await exigir((x) => tiene(x.rol, "editarArticulo"), "Tu rol no puede editar artículos");
    const [actual] = await db.select().from(articulos).where(eq(articulos.id, id));
    if (!actual) return { error: "El artículo ya no existe" };
    if (actual.estado === "baja") return { error: "Un artículo dado de baja no se puede editar" };
    if (!tieneEn(u, "editarArticulo", actual.ubicacionId)) {
      return { error: "Solo puedes editar artículos de tu sala asignada" };
    }
    const v = ArticuloSchema.safeParse(Object.fromEntries(fd));
    if (!v.success) return { error: v.error.issues[0].message };

    const nuevaImagen = await guardarImagen((fd.get("imagen") as string) || null);
    const quitarImagen = fd.get("quitarImagen") === "1";
    const cambios: string[] = [];
    if (v.data.estado !== actual.estado) cambios.push(`Estado: ${ESTADOS[actual.estado]} → ${ESTADOS[v.data.estado]}`);
    if (v.data.nombre !== actual.nombre) cambios.push(`Nombre: ${actual.nombre} → ${v.data.nombre}`);
    if (v.data.valorCompra !== actual.valorCompra) cambios.push("Valor de compra actualizado");
    if (nuevaImagen) cambios.push("Foto nueva");
    else if (quitarImagen && actual.imagenId) cambios.push("Foto eliminada");

    await db
      .update(articulos)
      .set({
        ...v.data,
        imagenId: nuevaImagen ?? (quitarImagen ? null : actual.imagenId),
        verificadoEn: new Date(),
        actualizadoEn: new Date(),
      })
      .where(eq(articulos.id, id));
    if (actual.imagenId && (nuevaImagen || quitarImagen)) {
      await db.delete(imagenes).where(eq(imagenes.id, actual.imagenId));
    }
    await db.insert(historial).values({
      articuloId: id, usuarioId: u.id, accion: "Edición",
      detalle: cambios.length ? cambios.join(" · ") : "Verificado sin cambios",
    });
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/inventario");
  revalidatePath(`/inventario/${id}`);
  return { ok: "Cambios guardados" };
}

/** Reporte de estado o daño (equipo comercial y cualquiera con `reportarEstado`): solo cambia estado, nota y foto. */
export async function reportarEstado(id: number, _: EstadoForm, fd: FormData): Promise<EstadoForm> {
  try {
    const u = await exigir((x) => tiene(x.rol, "reportarEstado"), "Tu rol no puede reportar el estado");
    const [actual] = await db.select().from(articulos).where(eq(articulos.id, id));
    if (!actual || actual.estado === "baja") return { error: "El artículo no está disponible" };
    if (!tieneEn(u, "reportarEstado", actual.ubicacionId)) return { error: "No puedes reportar artículos de otra sala" };
    const estado = z.enum(["bueno", "regular", "danado"]).safeParse(fd.get("estado"));
    if (!estado.success) return { error: "Elige el estado" };
    const nota = String(fd.get("nota") ?? "").trim();
    if (estado.data !== "bueno" && !nota) return { error: "Describe brevemente el problema" };
    const foto = await guardarImagen((fd.get("imagen") as string) || null);

    await db.update(articulos).set({ estado: estado.data, verificadoEn: new Date(), actualizadoEn: new Date() }).where(eq(articulos.id, id));
    await db.insert(historial).values({
      articuloId: id, usuarioId: u.id, accion: "Reporte de estado",
      detalle: [`${ESTADOS[actual.estado]} → ${ESTADOS[estado.data]}`, nota, foto ? `Foto de evidencia #${foto}` : ""].filter(Boolean).join(" · "),
    });
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/inventario");
  revalidatePath(`/inventario/${id}`);
  return { ok: "Reporte registrado. El responsable de la sala lo verá en el historial." };
}

export async function eliminarArticulo(id: number) {
  await exigir((u) => puede.eliminar(u.rol), "Solo el administrador puede eliminar artículos");
  const [a] = await db.select({ imagenId: articulos.imagenId }).from(articulos).where(eq(articulos.id, id));
  await db.delete(articulos).where(eq(articulos.id, id)); // historial y movimientos se borran en cascada
  if (a?.imagenId) await db.delete(imagenes).where(eq(imagenes.id, a.imagenId));
  revalidatePath("/inventario");
  redirect("/inventario?ok=eliminado");
}
