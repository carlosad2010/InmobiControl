import Link from "next/link";
import { alias } from "drizzle-orm/pg-core";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { articulos, movimientos, ubicaciones, usuarios } from "@/db/schema";
import { requerirRol } from "@/lib/dal";
import { fecha } from "@/lib/consultas";
import { puede } from "@/lib/permisos";
import { BotonAccion } from "@/components/BotonAccion";
import { resolverMovimiento } from "@/app/actions/movimientos";

export default async function Aprobaciones() {
  const u = await requerirRol("administrador", "administrativo_financiero");
  const origen = alias(ubicaciones, "origen");
  const destino = alias(ubicaciones, "destino");
  const pendientes = await db
    .select({
      id: movimientos.id, tipo: movimientos.tipo, motivo: movimientos.motivo, creadoEn: movimientos.creadoEn,
      articuloId: articulos.id, codigo: articulos.codigo, articulo: articulos.nombre, imagenId: articulos.imagenId,
      origen: origen.nombre, destino: destino.nombre, solicita: usuarios.nombre,
    })
    .from(movimientos)
    .innerJoin(articulos, eq(movimientos.articuloId, articulos.id))
    .leftJoin(origen, eq(movimientos.origenId, origen.id))
    .leftJoin(destino, eq(movimientos.destinoId, destino.id))
    .leftJoin(usuarios, eq(movimientos.solicitadoPor, usuarios.id))
    .where(eq(movimientos.estado, "pendiente"))
    .orderBy(asc(movimientos.creadoEn));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="eyebrow">Bandeja del aprobador</p>
        <h1 className="h-page">Aprobaciones pendientes</h1>
        <p className="text-muted">Al aprobar, el inventario se actualiza y queda registrado quién lo aprobó.</p>
      </div>
      {pendientes.length === 0 && <p className="card text-muted">No hay solicitudes pendientes.</p>}
      {pendientes.map((m) => {
        const permitido = m.tipo === "baja" ? puede.aprobarBajas(u.rol) : puede.aprobarTraslados(u.rol);
        return (
          <article key={m.id} className="card-shadow flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-4">
              {m.imagenId
                // eslint-disable-next-line @next/next/no-img-element
                ? <img className="thumb" src={`/api/imagenes/${m.imagenId}`} alt="" />
                : <span className="thumb" />}
              <div className="min-w-0">
                <h2 className="font-semibold">
                  {m.tipo === "baja" ? "Baja" : "Traslado"} · <Link href={`/inventario/${m.articuloId}`}>{m.articulo}</Link> <span className="code">{m.codigo}</span>
                </h2>
                <p className="text-sm text-muted">
                  {m.origen}{m.destino ? ` → ${m.destino}` : ""}{m.motivo ? ` · ${m.motivo}` : ""} · solicitó {m.solicita} el {fecha(m.creadoEn)}
                </p>
              </div>
            </div>
            {permitido ? (
              <div className="flex gap-2">
                <BotonAccion accion={resolverMovimiento.bind(null, m.id, true)} className="btn btn-sm btn-ok">Aprobar</BotonAccion>
                <BotonAccion accion={resolverMovimiento.bind(null, m.id, false)} className="btn btn-sm btn-danger">Rechazar</BotonAccion>
              </div>
            ) : <span className="text-xs text-muted">No puedes aprobar este tipo de solicitud</span>}
          </article>
        );
      })}
    </div>
  );
}
