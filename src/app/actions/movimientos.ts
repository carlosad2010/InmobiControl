"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { articulos, historial, movimientos, ubicaciones } from "@/db/schema";
import { exigir, type UsuarioSesion } from "@/lib/dal";
import { puede, tiene, tieneEn } from "@/lib/permisos";
import type { EstadoForm } from "./articulos";

function refrescar(articuloId: number) {
  for (const p of ["/", "/inventario", `/inventario/${articuloId}`, "/traslados", "/aprobaciones"]) revalidatePath(p);
}

/** Aplica al inventario un movimiento aprobado. */
async function aplicar(m: typeof movimientos.$inferSelect, u: UsuarioSesion) {
  if (m.tipo === "traslado" && m.destinoId) {
    const [dest] = await db.select({ nombre: ubicaciones.nombre }).from(ubicaciones).where(eq(ubicaciones.id, m.destinoId));
    await db.update(articulos).set({ ubicacionId: m.destinoId, actualizadoEn: new Date() }).where(eq(articulos.id, m.articuloId));
    await db.insert(historial).values({ articuloId: m.articuloId, usuarioId: u.id, accion: "Traslado", detalle: `A ${dest?.nombre ?? "otra ubicación"}${m.motivo ? ` · ${m.motivo}` : ""}` });
  }
  if (m.tipo === "baja") {
    await db.update(articulos).set({ estado: "baja", actualizadoEn: new Date() }).where(eq(articulos.id, m.articuloId));
    await db.insert(historial).values({ articuloId: m.articuloId, usuarioId: u.id, accion: "Baja", detalle: m.motivo ?? null });
  }
}

export async function solicitarMovimiento(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  try {
    const u = await exigir((x) => tiene(x.rol, "solicitarMovimiento"), "Tu rol no puede solicitar traslados ni bajas");
    const articuloId = Number(fd.get("articuloId"));
    const tipo = fd.get("tipo") === "baja" ? "baja" : "traslado";
    const destinoId = tipo === "traslado" ? Number(fd.get("destinoId")) : null;
    const motivo = String(fd.get("motivo") ?? "").trim() || null;

    const [a] = await db.select().from(articulos).where(eq(articulos.id, articuloId));
    if (!a) return { error: "Elige un artículo" };
    if (a.estado === "baja") return { error: "Ese artículo ya está dado de baja" };
    if (!tieneEn(u, "solicitarMovimiento", a.ubicacionId)) {
      return { error: "Solo puedes mover artículos de tu sala asignada" };
    }
    if (tipo === "traslado") {
      if (!destinoId) return { error: "Elige el destino del traslado" };
      if (destinoId === a.ubicacionId) return { error: "El destino es la misma ubicación donde ya está el artículo" };
    }
    if (tipo === "baja" && !motivo) return { error: "Explica el motivo de la baja" };
    const [abierta] = await db.select({ id: movimientos.id }).from(movimientos)
      .where(and(eq(movimientos.articuloId, articuloId), eq(movimientos.estado, "pendiente"))).limit(1);
    if (abierta) return { error: "Ese artículo ya tiene una solicitud pendiente de aprobación" };

    const directo = tipo === "traslado" ? puede.trasladoDirecto(u.rol) : puede.aprobarBajas(u.rol);
    const [m] = await db
      .insert(movimientos)
      .values({
        articuloId, tipo, origenId: a.ubicacionId, destinoId, motivo, solicitadoPor: u.id,
        estado: directo ? "aprobado" : "pendiente",
        resueltoPor: directo ? u.id : null, resueltoEn: directo ? new Date() : null,
      })
      .returning();
    if (directo) await aplicar(m, u);
    else await db.insert(historial).values({ articuloId, usuarioId: u.id, accion: `Solicitud de ${tipo}`, detalle: motivo });
    refrescar(articuloId);
    return { ok: directo ? (tipo === "baja" ? "Artículo dado de baja" : "Traslado registrado") : "Solicitud enviada a aprobación" };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function resolverMovimiento(id: number, aprobar: boolean): Promise<EstadoForm> {
  const [m] = await db.select().from(movimientos).where(eq(movimientos.id, id));
  if (!m || m.estado !== "pendiente") return { error: "La solicitud ya fue resuelta" };
  let u: UsuarioSesion;
  try {
    u = await exigir(
      (x) => (m.tipo === "baja" ? puede.aprobarBajas(x.rol) : puede.aprobarTraslados(x.rol)),
      m.tipo === "baja" ? "Tu rol no puede aprobar bajas" : "Tu rol no puede aprobar traslados",
    );
  } catch (e) {
    return { error: (e as Error).message };
  }
  // Si el artículo se movió mientras la solicitud esperaba, se rechaza para no trasladar desde un origen equivocado
  const [a] = await db.select({ ubicacionId: articulos.ubicacionId }).from(articulos).where(eq(articulos.id, m.articuloId));
  const vigente = a && a.ubicacionId === m.origenId;
  const ok = aprobar && vigente;
  await db.update(movimientos).set({ estado: ok ? "aprobado" : "rechazado", resueltoPor: u.id, resueltoEn: new Date() }).where(eq(movimientos.id, id));
  if (ok) await aplicar(m, u);
  else await db.insert(historial).values({ articuloId: m.articuloId, usuarioId: u.id, accion: `Solicitud de ${m.tipo} rechazada`, detalle: aprobar && !vigente ? "El artículo ya no estaba en el origen" : null });
  refrescar(m.articuloId);
}
