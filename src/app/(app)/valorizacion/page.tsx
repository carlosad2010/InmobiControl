import { asc } from "drizzle-orm";
import { db } from "@/db";
import { ubicaciones } from "@/db/schema";
import { requerirUsuario } from "@/lib/dal";
import { redirect } from "next/navigation";
import { cop } from "@/lib/consultas";
import { CATEGORIAS, ESTADOS, puede, TIPOS_UBICACION } from "@/lib/permisos";
import { agrupar, consultarValor, leerFiltros } from "@/lib/valorizacion";

function Barras({ items, total }: { items: { k: string; n: number; valor: number }[]; total: number }) {
  if (!items.length) return <p className="text-sm text-muted">Sin datos con estos filtros.</p>;
  const max = items[0].valor || 1;
  return (
    <ul className="flex flex-col gap-3">
      {items.map((i) => (
        <li key={i.k} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 text-sm">
          <span className="truncate font-medium">{i.k}</span>
          <span className="num font-semibold text-brand-ink">{cop(i.valor)}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-chip">
            <span className="block h-full rounded-full" style={{ width: `${(i.valor / max) * 100}%`, background: "var(--brand)" }} />
          </span>
          <span className="num text-xs text-muted">{i.n} art. · {total ? Math.round((i.valor / total) * 100) : 0}%</span>
        </li>
      ))}
    </ul>
  );
}

export default async function Valorizacion({ searchParams }: PageProps<"/valorizacion">) {
  const u = await requerirUsuario();
  if (!puede.verValorizacion(u.rol)) redirect("/?error=permiso");

  const sp = await searchParams;
  const f = leerFiltros(sp);
  const todas = await db.select({ id: ubicaciones.id, nombre: ubicaciones.nombre, tipo: ubicaciones.tipo }).from(ubicaciones).orderBy(asc(ubicaciones.nombre));
  const opcionesUbi = f.tipo ? todas.filter((x) => x.tipo === f.tipo) : todas;
  const filas = await consultarValor(f);

  const total = filas.reduce((s, x) => s + Number(x.valor), 0);
  const cantidad = filas.reduce((s, x) => s + x.n, 0);
  const porCategoria = agrupar(filas, (x) => x.categoria);
  const porUbicacion = agrupar(filas, (x) => x.ubicacion);
  const porEstado = agrupar(filas, (x) => ESTADOS[x.estado]);
  const reutilizable = filas.filter((x) => (x.tipo === "bodega" || !x.abierta) && x.estado !== "danado").reduce((s, x) => s + Number(x.valor), 0);

  // Tabla cruzada ubicación × categoría
  const cats = CATEGORIAS.filter((c) => porCategoria.some((p) => p.k === c));
  const celda = new Map(filas.map((x) => [`${x.ubicacion}|${x.categoria}`, 0]));
  for (const x of filas) celda.set(`${x.ubicacion}|${x.categoria}`, (celda.get(`${x.ubicacion}|${x.categoria}`) ?? 0) + Number(x.valor));

  const qs = new URLSearchParams();
  if (f.tipo) qs.set("tipo", f.tipo);
  if (f.ubicacion) qs.set("ubicacion", String(f.ubicacion));
  f.categorias.forEach((c) => qs.append("categoria", c));
  if (!f.incluirDanados) qs.set("danados", "no");
  const conTipo = (t: string) => {
    const q = new URLSearchParams(qs);
    q.delete("ubicacion");
    if (t) q.set("tipo", t); else q.delete("tipo");
    return `/valorizacion?${q}`;
  };

  const kpis = [
    { v: cop(total), l: "valor total del inventario filtrado", hl: true },
    { v: cantidad.toLocaleString("es-CO"), l: "artículos" },
    { v: cop(cantidad ? total / cantidad : 0), l: "valor promedio por artículo" },
    { v: cop(reutilizable), l: "en bodegas y salas cerradas (reutilizable)" },
  ];

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Activos</p>
          <h1 className="h-page">Valorización del inventario</h1>
          <p className="lede mt-2">Valor de compra registrado, sin artículos dados de baja. Combina los filtros para ver el total, una bodega o sala, una categoría o cualquier combinación.</p>
        </div>
        <a className="btn btn-ghost" href={`/api/valorizacion?${qs}`}>Descargar CSV</a>
      </div>

      <nav className="flex flex-wrap gap-2" aria-label="Tipo de ubicación">
        <a className={`chip ${!f.tipo ? "chip-on" : ""}`} href={conTipo("")}>Todo el inventario</a>
        {Object.entries(TIPOS_UBICACION).map(([k, v]) => (
          <a key={k} className={`chip ${f.tipo === k ? "chip-on" : ""}`} href={conTipo(k)}>{v === "Bodega" ? "Bodegas" : v === "Sala de ventas" ? "Salas de ventas" : "Apartamentos modelo"}</a>
        ))}
      </nav>

      <form className="panel-brand grid gap-4 md:grid-cols-[1fr_2fr_auto]">
        {f.tipo && <input type="hidden" name="tipo" value={f.tipo} />}
        <label className="field">Bodega o sala
          <select className="input" id="val-ubicacion" name="ubicacion" defaultValue={f.ubicacion ?? ""}>
            <option value="">{f.tipo ? `Todas (${TIPOS_UBICACION[f.tipo]})` : "Todas las ubicaciones"}</option>
            {opcionesUbi.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
          </select>
        </label>
        <fieldset className="field">
          <legend className="mb-1">Categorías (ninguna marcada = todas)</legend>
          <div className="flex flex-wrap gap-2">
            {CATEGORIAS.map((c) => (
              <label key={c} className="flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-sm text-white">
                <input type="checkbox" name="categoria" value={c} defaultChecked={f.categorias.includes(c)} /> {c}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-col justify-end gap-2">
          <label className="flex items-center gap-2 text-sm text-white">
            <input type="checkbox" name="danados" value="no" defaultChecked={!f.incluirDanados} /> Excluir dañados
          </label>
          <button className="btn btn-ok">Aplicar filtros</button>
          <a className="text-center text-xs text-white underline" href="/valorizacion">Limpiar</a>
        </div>
      </form>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.l} className={k.hl ? "panel-brand" : "card-shadow"}>
            <b className="block text-2xl tabular-nums md:text-3xl" style={{ color: k.hl ? "#fff" : "var(--brand)" }}>{k.v}</b>
            <span className="text-sm" style={{ color: k.hl ? "var(--leaf-light)" : "var(--muted)" }}>{k.l}</span>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="band"><h2 className="mb-4 text-xl">Por categoría</h2><Barras items={porCategoria} total={total} /></section>
        <section className="band"><h2 className="mb-4 text-xl">Por ubicación</h2><Barras items={porUbicacion} total={total} /></section>
        <section className="band"><h2 className="mb-4 text-xl">Por estado</h2><Barras items={porEstado} total={total} /></section>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl">Detalle por ubicación y categoría</h2>
        <div className="tbl-box">
          <table className="tbl">
            <thead>
              <tr>
                <th>Ubicación</th>
                {cats.map((c) => <th key={c} className="num">{c}</th>)}
                <th className="num">Total</th>
              </tr>
            </thead>
            <tbody>
              {porUbicacion.map((r) => (
                <tr key={r.k}>
                  <td className="font-medium">{r.k}</td>
                  {cats.map((c) => <td key={c} className="num">{celda.get(`${r.k}|${c}`) ? cop(celda.get(`${r.k}|${c}`)!) : <span className="text-muted">—</span>}</td>)}
                  <td className="num font-semibold text-brand-ink">{cop(r.valor)}</td>
                </tr>
              ))}
              {porUbicacion.length === 0 && <tr><td colSpan={cats.length + 2} className="py-8 text-center text-muted">No hay artículos con estos filtros.</td></tr>}
            </tbody>
            {porUbicacion.length > 0 && (
              <tfoot>
                <tr>
                  <td>Total</td>
                  {cats.map((c) => <td key={c} className="num">{cop(porCategoria.find((p) => p.k === c)?.valor ?? 0)}</td>)}
                  <td className="num">{cop(total)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>
    </div>
  );
}
