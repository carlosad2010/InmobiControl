import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { articulos, proyectos, ubicaciones } from "@/db/schema";
import { requerirUsuario } from "@/lib/dal";
import { cop } from "@/lib/consultas";
import { enlaceMaps, mapaEmbebido, puede, TIPOS_UBICACION } from "@/lib/permisos";
import { alternarUbicacion, crearUbicacion, editarUbicacion, eliminarUbicacion } from "@/app/actions/admin";
import { BotonAccion } from "@/components/BotonAccion";
import { UbicacionForm } from "./ubicacion-form";

export default async function Ubicaciones({ searchParams }: PageProps<"/ubicaciones">) {
  const u = await requerirUsuario();
  const admin = puede.gestionarUbicaciones(u.rol);
  const verValor = puede.verValorizacion(u.rol);
  const sp = await searchParams;
  const fTipo = typeof sp.tipo === "string" && sp.tipo in TIPOS_UBICACION ? (sp.tipo as keyof typeof TIPOS_UBICACION) : "";
  const fDepto = typeof sp.departamento === "string" ? sp.departamento : "";

  const todas = await db
    .select({
      id: ubicaciones.id, nombre: ubicaciones.nombre, tipo: ubicaciones.tipo, departamento: ubicaciones.departamento,
      ciudad: ubicaciones.ciudad, direccion: ubicaciones.direccion, abierta: ubicaciones.abierta,
      proyectoId: ubicaciones.proyectoId, proyecto: proyectos.nombre, etapa: proyectos.etapa,
      n: sql<number>`count(${articulos.id}) filter (where ${articulos.estado} <> 'baja')::int`,
      total: sql<number>`count(${articulos.id})::int`,
      valor: sql<number>`coalesce(sum(${articulos.valorCompra}) filter (where ${articulos.estado} <> 'baja'), 0)::bigint`,
    })
    .from(ubicaciones)
    .leftJoin(articulos, eq(articulos.ubicacionId, ubicaciones.id))
    .leftJoin(proyectos, eq(ubicaciones.proyectoId, proyectos.id))
    .groupBy(ubicaciones.id, proyectos.id)
    .orderBy(asc(ubicaciones.tipo), asc(ubicaciones.nombre));
  const lista = todas.filter((x) => (!fTipo || x.tipo === fTipo) && (!fDepto || x.departamento === fDepto));
  const deptos = [...new Set(todas.map((x) => x.departamento).filter(Boolean))].sort() as string[];
  const listaProyectos = admin
    ? await db.select({ id: proyectos.id, nombre: proyectos.nombre, ciudad: proyectos.ciudad }).from(proyectos).orderBy(asc(proyectos.nombre))
    : [];

  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="eyebrow">Ubicaciones</p>
        <h1 className="h-page">Salas, apartamentos modelo y bodegas</h1>
        <p className="lede mt-2">Dónde está cada espacio y qué tiene. Al cerrar una sala, sus artículos quedan disponibles para reutilizar.</p>
      </div>

      {admin && (
        <details className="card-shadow" style={{ borderTop: "6px solid var(--brand)" }}>
          <summary className="cursor-pointer text-xl font-bold text-brand">+ Nueva ubicación</summary>
          <div className="mt-4">
            <UbicacionForm accion={crearUbicacion} proyectos={listaProyectos} />
          </div>
        </details>
      )}

      <form className="flex flex-wrap items-end gap-3">
        <label className="field">Tipo
          <select className="input" id="f-tipo" name="tipo" defaultValue={fTipo}>
            <option value="">Todos</option>
            {Object.entries(TIPOS_UBICACION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="field">Departamento
          <select className="input" id="f-depto" name="departamento" defaultValue={fDepto}>
            <option value="">Todos</option>
            {deptos.map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
        <button className="btn btn-ghost">Filtrar</button>
        <span className="text-sm text-muted">{lista.length} de {todas.length} ubicaciones</span>
      </form>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {lista.map((x) => (
          <article key={x.id} className="card-shadow flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="eyebrow">{TIPOS_UBICACION[x.tipo]}</p>
                <h2 className="text-xl">{x.nombre}</h2>
              </div>
              <span className={`pill ${x.abierta ? "pill-activo" : "pill-inactivo"}`}>{x.abierta ? "Abierta" : "Cerrada"}</span>
            </div>

            {x.proyecto && (
              <p className="text-sm"><span className="text-muted">Proyecto:</span> <b className="text-brand-ink">{x.proyecto}</b>{x.etapa && <span className="text-muted"> · {x.etapa}</span>}</p>
            )}
            <p className="text-sm">
              {x.direccion && <>{x.direccion}, </>}
              {x.ciudad}{x.departamento && x.departamento !== x.ciudad && <>, {x.departamento}</>}
              {!x.direccion && <span className="text-muted"> · sin dirección registrada</span>}
            </p>

            {x.direccion && (
              <iframe
                title={`Mapa de ${x.nombre}`}
                src={mapaEmbebido(x.direccion, x.ciudad, x.departamento)}
                className="h-44 w-full rounded-xl border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span><b className="text-brand-ink">{x.n}</b> artículos{verValor && <> · {cop(Number(x.valor))}</>}</span>
              <span className="flex gap-2">
                <a className="btn btn-ghost btn-sm" href={enlaceMaps(x.direccion, x.ciudad, x.departamento)} target="_blank" rel="noreferrer">Ver en Google Maps</a>
                <a className="btn btn-ghost btn-sm" href={`/inventario?ubicacion=${x.id}`}>Inventario</a>
              </span>
            </div>

            {admin && (
              <details className="border-t border-line pt-3">
                <summary className="cursor-pointer text-sm font-semibold text-brand">Editar ubicación</summary>
                <div className="mt-3 flex flex-col gap-3">
                  <UbicacionForm
                    accion={editarUbicacion.bind(null, x.id)}
                    valores={{ nombre: x.nombre, tipo: x.tipo, departamento: x.departamento, ciudad: x.ciudad, direccion: x.direccion, proyectoId: x.proyectoId }}
                    proyectos={listaProyectos}
                    textoBoton="Guardar"
                  />
                  <div className="flex flex-wrap gap-2">
                    {x.tipo !== "bodega" && (
                      <BotonAccion accion={alternarUbicacion.bind(null, x.id)} className="btn btn-sm btn-ghost">
                        {x.abierta ? "Cerrar sala" : "Reabrir sala"}
                      </BotonAccion>
                    )}
                    {x.total === 0 && (
                      <BotonAccion accion={eliminarUbicacion.bind(null, x.id)} confirmar="¿Eliminar esta ubicación?" className="btn btn-sm btn-danger">
                        Eliminar
                      </BotonAccion>
                    )}
                  </div>
                </div>
              </details>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
