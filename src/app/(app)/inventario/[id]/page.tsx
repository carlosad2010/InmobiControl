import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { articulos, historial, movimientos, ubicaciones, usuarios } from "@/db/schema";
import { requerirUsuario } from "@/lib/dal";
import { cop, fecha } from "@/lib/consultas";
import { ESTADOS, puede, tieneEn } from "@/lib/permisos";
import { ArticuloForm } from "@/components/ArticuloForm";
import { MovimientoForm } from "@/components/MovimientoForm";
import { ReporteEstadoForm } from "@/components/ReporteEstadoForm";
import { BotonAccion } from "@/components/BotonAccion";
import { editarArticulo, eliminarArticulo, reportarEstado } from "@/app/actions/articulos";

export default async function DetalleArticulo({ params, searchParams }: PageProps<"/inventario/[id]">) {
  const u = await requerirUsuario();
  const id = Number((await params).id);
  const { ok } = await searchParams;
  if (!Number.isInteger(id)) notFound();

  const [a] = await db.select().from(articulos).where(eq(articulos.id, id));
  if (!a || !tieneEn(u, "verInventario", a.ubicacionId)) notFound();

  const todas = await db
    .select({ id: ubicaciones.id, nombre: ubicaciones.nombre, abierta: ubicaciones.abierta, tipo: ubicaciones.tipo })
    .from(ubicaciones).orderBy(asc(ubicaciones.nombre));
  const ubicacion = todas.find((x) => x.id === a.ubicacionId);
  const destinos = todas.filter((x) => x.id !== a.ubicacionId && (x.abierta || x.tipo === "bodega"));

  const eventos = await db
    .select({ id: historial.id, accion: historial.accion, detalle: historial.detalle, creadoEn: historial.creadoEn, usuario: usuarios.nombre })
    .from(historial).leftJoin(usuarios, eq(historial.usuarioId, usuarios.id))
    .where(eq(historial.articuloId, id)).orderBy(desc(historial.creadoEn));

  const [pendiente] = await db
    .select({ id: movimientos.id }).from(movimientos)
    .where(and(eq(movimientos.articuloId, id), eq(movimientos.estado, "pendiente"))).limit(1);

  const deBaja = a.estado === "baja";
  const puedeEditar = tieneEn(u, "editarArticulo", a.ubicacionId);
  const puedeReportar = tieneEn(u, "reportarEstado", a.ubicacionId);
  const puedeMover = tieneEn(u, "solicitarMovimiento", a.ubicacionId);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/inventario" className="text-sm text-brand">← Inventario</Link>
          <p className="code mt-2">{a.codigo}</p>
          <h1 className="h-page">{a.nombre}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2">
            <span>{ubicacion?.nombre}</span>
            <span className={`pill pill-${a.estado}`}>{ESTADOS[a.estado]}</span>
            <span className="text-muted">{a.categoria}</span>
            {puede.verValorizacion(u.rol) && <span className="font-semibold text-brand-ink">{cop(a.valorCompra)}</span>}
          </p>
        </div>
        {puede.eliminar(u.rol) && (
          <BotonAccion accion={eliminarArticulo.bind(null, id)} confirmar="¿Eliminar el artículo y su historial? No se puede deshacer." className="btn btn-sm btn-danger">
            Eliminar artículo
          </BotonAccion>
        )}
      </div>
      {ok === "creado" && <p className="alert-ok">Artículo registrado.</p>}

      {deBaja ? (
        <p className="band text-muted">Este artículo está dado de baja. Se conserva solo como registro histórico.</p>
      ) : (
        <>
          {puedeEditar ? (
            <section className="card-shadow">
              <h2 className="mb-5 text-xl">Datos del artículo</h2>
              <ArticuloForm
                accion={editarArticulo.bind(null, id)}
                ubicaciones={todas.map(({ id, nombre }) => ({ id, nombre }))}
                valores={{ nombre: a.nombre, categoria: a.categoria, descripcion: a.descripcion, estado: a.estado, valorCompra: a.valorCompra, ubicacionId: a.ubicacionId, imagenId: a.imagenId }}
                textoBoton="Guardar cambios"
              />
            </section>
          ) : (
            <section className="grid gap-6 md:grid-cols-[minmax(240px,360px)_1fr]">
              <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-[20px] bg-band text-sm text-muted">
                {a.imagenId
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={`/api/imagenes/${a.imagenId}`} alt={a.nombre} className="h-full w-full object-cover" />
                  : "Sin foto"}
              </div>
              <div className="band">
                <h2 className="text-xl">Descripción</h2>
                <p className="mt-2">{a.descripcion || "Sin notas."}</p>
              </div>
            </section>
          )}

          {puedeReportar && !puedeEditar && (
            <section className="card-shadow">
              <h2 className="mb-1 text-xl">Reportar estado o daño</h2>
              <p className="mb-5 text-sm text-muted">Tu reporte cambia el estado del artículo y queda en el historial para el responsable de la sala.</p>
              <ReporteEstadoForm accion={reportarEstado.bind(null, id)} estadoActual={a.estado} />
            </section>
          )}

          {puedeMover && (
            <section className="card-shadow">
              <h2 className="mb-4 text-xl">Trasladar o dar de baja</h2>
              {pendiente ? (
                <p className="text-sm text-muted">Hay una solicitud pendiente de aprobación para este artículo.</p>
              ) : (
                <MovimientoForm articuloFijo={id} destinos={destinos} directo={puede.trasladoDirecto(u.rol)} bajaDirecta={puede.aprobarBajas(u.rol)} />
              )}
            </section>
          )}
        </>
      )}

      <section className="band">
        <h2 className="mb-4 text-xl">Historial</h2>
        <ol className="flex flex-col gap-3">
          {eventos.map((e) => (
            <li key={e.id} className="flex flex-wrap gap-x-4 border-l-4 pl-3 text-sm" style={{ borderColor: "var(--leaf)" }}>
              <span className="w-28 shrink-0 text-muted">{fecha(e.creadoEn)}</span>
              <span className="font-semibold text-brand">{e.accion}</span>
              <span className="min-w-0 flex-1">{e.detalle}</span>
              <span className="text-muted">{e.usuario ?? "—"}</span>
            </li>
          ))}
          {eventos.length === 0 && <li className="text-sm text-muted">Sin eventos todavía.</li>}
        </ol>
      </section>
    </div>
  );
}
