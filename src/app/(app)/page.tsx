import Link from "next/link";
import { and, desc, eq, inArray, lt, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { articulos, movimientos, ubicaciones } from "@/db/schema";
import { requerirUsuario } from "@/lib/dal";
import { cop, ubicacionesVisibles } from "@/lib/consultas";
import { ESTADOS, puede, ROLES, tiene } from "@/lib/permisos";

type Item = { id: number; codigo: string; nombre: string; estado: keyof typeof ESTADOS; ubicacion: string };

function Lista({ items, vacio }: { items: Item[]; vacio: string }) {
  if (!items.length) return <p className="py-4 text-sm text-muted">{vacio}</p>;
  return (
    <ul className="divide-y divide-line">
      {items.map((a) => (
        <li key={a.id} className="flex items-center justify-between gap-3 py-2">
          <Link href={`/inventario/${a.id}`} className="min-w-0">
            <span className="code">{a.codigo}</span> <span className="font-medium">{a.nombre}</span>
            <span className="block truncate text-xs text-muted">{a.ubicacion}</span>
          </Link>
          <span className={`pill pill-${a.estado}`}>{ESTADOS[a.estado]}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function Resumen({ searchParams }: PageProps<"/">) {
  const u = await requerirUsuario();
  const { error } = await searchParams;
  const ubis = await ubicacionesVisibles(u);
  const ids = ubis.map((x) => x.id);
  if (ids.length === 0) {
    return <p className="card">Aún no tienes una sala asignada. Pide al administrador que te asigne una.</p>;
  }
  const visibles = and(inArray(articulos.ubicacionId, ids), ne(articulos.estado, "baja"));

  const [tot] = await db
    .select({ n: sql<number>`count(*)::int`, valor: sql<number>`coalesce(sum(${articulos.valorCompra}),0)::bigint` })
    .from(articulos).where(visibles);
  const [dan] = await db.select({ n: sql<number>`count(*)::int` }).from(articulos).where(and(visibles, eq(articulos.estado, "danado")));
  const [pend] = await db.select({ n: sql<number>`count(*)::int` }).from(movimientos)
    .where(and(eq(movimientos.estado, "pendiente"), inArray(movimientos.origenId, ids)));

  // Reutilizables: en bodega o en sala cerrada, y no dañados
  const condReutilizable = and(visibles, ne(articulos.estado, "danado"), or(eq(ubicaciones.tipo, "bodega"), eq(ubicaciones.abierta, false)));
  const [totReu] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(articulos).innerJoin(ubicaciones, eq(articulos.ubicacionId, ubicaciones.id))
    .where(condReutilizable);
  const reutilizables = await db
    .select({ id: articulos.id, codigo: articulos.codigo, nombre: articulos.nombre, estado: articulos.estado, valor: articulos.valorCompra, ubicacion: ubicaciones.nombre })
    .from(articulos).innerJoin(ubicaciones, eq(articulos.ubicacionId, ubicaciones.id))
    .where(condReutilizable)
    .orderBy(desc(articulos.valorCompra)).limit(8);

  const hace90 = sql`now() - interval '90 days'`;
  const condAtencion = and(visibles, or(eq(articulos.estado, "danado"), lt(articulos.verificadoEn, hace90)));
  const [totAte] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(articulos).where(condAtencion);
  const atencion = await db
    .select({ id: articulos.id, codigo: articulos.codigo, nombre: articulos.nombre, estado: articulos.estado, ubicacion: ubicaciones.nombre })
    .from(articulos).innerJoin(ubicaciones, eq(articulos.ubicacionId, ubicaciones.id))
    .where(condAtencion)
    .orderBy(desc(sql`${articulos.estado} = 'danado'`), articulos.verificadoEn)
    .limit(8);

  const kpis = [
    { v: tot.n, l: "artículos activos" },
    ...(puede.verValorizacion(u.rol) ? [{ v: cop(Number(tot.valor)), l: "valor de compra registrado" }] : []),
    { v: totReu.n, l: "disponibles para reutilizar", hl: true },
    { v: pend.n, l: "solicitudes pendientes" },
    { v: dan.n, l: "artículos dañados" },
  ];

  return (
    <div className="flex flex-col gap-8">
      {error === "permiso" && <p className="alert-error">No tienes permiso para abrir esa sección.</p>}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">{ROLES[u.rol]}</p>
          <h1 className="h-page">Hola, {u.nombre.split(" ")[0]}</h1>
          <p className="lede">{puede.verTodasLasUbicaciones(u.rol) ? `${ubis.length} ubicaciones registradas` : `A tu cargo: ${ubis.map((x) => x.nombre).join(" · ")}`}</p>
        </div>
        {tiene(u.rol, "registrarArticulo") && <Link href="/inventario/nuevo" className="btn">Registrar artículo</Link>}
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {kpis.map((k) => (
          <div key={k.l} className={`min-w-0 ${k.hl ? "panel-brand" : "card-shadow"}`}>
            <b className="block text-[clamp(1.1rem,1.6vw,1.875rem)] leading-tight tabular-nums whitespace-nowrap" style={{ color: k.hl ? "#fff" : "var(--brand)" }}>{k.v}</b>
            <span className="text-sm" style={{ color: k.hl ? "var(--leaf-light)" : "var(--muted)" }}>{k.l}</span>
          </div>
        ))}
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <section className="band">
          <h2 className="text-xl">Disponible para reutilizar</h2>
          <p className="mb-2 text-sm text-muted">
            En bodega o en salas cerradas. Revísalo antes de comprar dotación.
            {totReu.n > reutilizables.length && <> Los {reutilizables.length} de mayor valor de {totReu.n}.</>}
          </p>
          <Lista items={reutilizables} vacio="No hay artículos disponibles en bodega ni en salas cerradas." />
        </section>
        <section className="band">
          <h2 className="text-xl">Requieren atención</h2>
          <p className="mb-2 text-sm text-muted">
            Dañados o sin verificar hace más de 90 días.
            {totAte.n > atencion.length && <> Primeros {atencion.length} de {totAte.n}.</>}
          </p>
          <Lista items={atencion} vacio="Todo está verificado y en buen estado." />
        </section>
      </div>
    </div>
  );
}
