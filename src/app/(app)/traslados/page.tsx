import Link from "next/link";
import { alias } from "drizzle-orm/pg-core";
import { and, asc, desc, eq, inArray, ne, or } from "drizzle-orm";
import { db } from "@/db";
import { articulos, movimientos, ubicaciones, usuarios } from "@/db/schema";
import { requerirUsuario } from "@/lib/dal";
import { fecha, ubicacionesVisibles } from "@/lib/consultas";
import { puede, tiene } from "@/lib/permisos";
import { MovimientoForm } from "@/components/MovimientoForm";

export default async function Traslados() {
  const u = await requerirUsuario();
  const ubis = await ubicacionesVisibles(u);
  const ids = ubis.length ? ubis.map((x) => x.id) : [-1];

  const disponibles = await db
    .select({ id: articulos.id, codigo: articulos.codigo, nombre: articulos.nombre, ubicacion: ubicaciones.nombre })
    .from(articulos).innerJoin(ubicaciones, eq(articulos.ubicacionId, ubicaciones.id))
    .where(and(inArray(articulos.ubicacionId, ids), ne(articulos.estado, "baja")))
    .orderBy(asc(articulos.nombre));
  const destinos = await db.select({ id: ubicaciones.id, nombre: ubicaciones.nombre }).from(ubicaciones)
    .where(or(eq(ubicaciones.abierta, true), eq(ubicaciones.tipo, "bodega"))).orderBy(asc(ubicaciones.nombre));

  const origen = alias(ubicaciones, "origen");
  const destino = alias(ubicaciones, "destino");
  const historico = await db
    .select({
      id: movimientos.id, tipo: movimientos.tipo, estado: movimientos.estado, motivo: movimientos.motivo,
      creadoEn: movimientos.creadoEn, articuloId: articulos.id, codigo: articulos.codigo, articulo: articulos.nombre,
      origen: origen.nombre, destino: destino.nombre, solicita: usuarios.nombre,
    })
    .from(movimientos)
    .innerJoin(articulos, eq(movimientos.articuloId, articulos.id))
    .leftJoin(origen, eq(movimientos.origenId, origen.id))
    .leftJoin(destino, eq(movimientos.destinoId, destino.id))
    .leftJoin(usuarios, eq(movimientos.solicitadoPor, usuarios.id))
    .where(puede.verTodasLasUbicaciones(u.rol) ? undefined : or(inArray(movimientos.origenId, ids), inArray(movimientos.destinoId, ids)))
    .orderBy(desc(movimientos.creadoEn)).limit(200);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="eyebrow">Movimientos</p>
        <h1 className="h-page">Traslados y bajas</h1>
        <p className="text-muted">
          {puede.trasladoDirecto(u.rol)
            ? "Tus traslados se aplican de inmediato. Las bajas las aprueba el área administrativa y financiera."
            : "Tus traslados y bajas quedan pendientes hasta que el área administrativa y financiera los apruebe."}
        </p>
      </div>
      {tiene(u.rol, "solicitarMovimiento") && (
      <section className="card-shadow">
        <h2 className="mb-3 text-xl">Nuevo movimiento</h2>
        {disponibles.length ? (
          <MovimientoForm
            articulos={disponibles.map((a) => ({ id: a.id, nombre: `${a.codigo} · ${a.nombre} (${a.ubicacion})` }))}
            destinos={destinos}
            directo={puede.trasladoDirecto(u.rol)}
            bajaDirecta={puede.aprobarBajas(u.rol)}
          />
        ) : <p className="text-sm text-muted">No hay artículos para mover.</p>}
      </section>
      )}
      <div className="tbl-box">
        <table className="tbl">
          <thead><tr><th>Fecha</th><th>Artículo</th><th>Tipo</th><th>Origen</th><th>Destino</th><th>Motivo</th><th>Solicitó</th><th>Estado</th></tr></thead>
          <tbody>
            {historico.map((m) => (
              <tr key={m.id}>
                <td className="whitespace-nowrap">{fecha(m.creadoEn)}</td>
                <td><Link href={`/inventario/${m.articuloId}`}><span className="code">{m.codigo}</span> {m.articulo}</Link></td>
                <td>{m.tipo === "baja" ? "Baja" : "Traslado"}</td>
                <td>{m.origen ?? "—"}</td>
                <td>{m.destino ?? "—"}</td>
                <td className="text-muted">{m.motivo ?? ""}</td>
                <td>{m.solicita}</td>
                <td><span className={`pill pill-${m.estado}`}>{m.estado[0].toUpperCase() + m.estado.slice(1)}</span></td>
              </tr>
            ))}
            {historico.length === 0 && <tr><td colSpan={8} className="py-8 text-center text-muted">Aún no hay movimientos registrados.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
