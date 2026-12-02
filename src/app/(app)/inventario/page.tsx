import Link from "next/link";
import { and, asc, eq, ilike, inArray, or, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { articulos, ubicaciones } from "@/db/schema";
import { requerirUsuario } from "@/lib/dal";
import { cop, fecha, ubicacionesVisibles } from "@/lib/consultas";
import { CATEGORIAS, ESTADOS, puede, tiene, tieneEn } from "@/lib/permisos";

export default async function Inventario({ searchParams }: PageProps<"/inventario">) {
  const u = await requerirUsuario();
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const q = str("q"), ubi = str("ubicacion"), cat = str("categoria"), est = str("estado");

  const verValor = puede.verValorizacion(u.rol);
  const ubis = await ubicacionesVisibles(u);
  const ids = ubis.map((x) => x.id);
  const filtros: SQL[] = [inArray(articulos.ubicacionId, ids.length ? ids : [-1])];
  if (q) filtros.push(or(ilike(articulos.nombre, `%${q}%`), ilike(articulos.codigo, `%${q}%`))!);
  if (ubi) filtros.push(eq(articulos.ubicacionId, Number(ubi)));
  if (cat) filtros.push(eq(articulos.categoria, cat));
  if (est && est in ESTADOS) filtros.push(eq(articulos.estado, est as keyof typeof ESTADOS));

  const filas = await db
    .select({
      id: articulos.id, codigo: articulos.codigo, nombre: articulos.nombre, categoria: articulos.categoria,
      estado: articulos.estado, valor: articulos.valorCompra, imagenId: articulos.imagenId,
      verificado: articulos.verificadoEn, ubicacion: ubicaciones.nombre, ubicacionId: articulos.ubicacionId,
    })
    .from(articulos).innerJoin(ubicaciones, eq(articulos.ubicacionId, ubicaciones.id))
    .where(and(...filtros)).orderBy(asc(articulos.nombre)).limit(500);

  return (
    <div className="flex flex-col gap-6">
      {sp.ok === "eliminado" && <p className="alert-ok">Artículo eliminado.</p>}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="eyebrow">Artículos</p><h1 className="h-page">Inventario</h1></div>
        {tiene(u.rol, "registrarArticulo") && <Link href="/inventario/nuevo" className="btn">Registrar artículo</Link>}
      </div>

      <form className="panel-brand flex flex-wrap gap-3">
        <input className="input min-w-52 flex-1" id="q" name="q" defaultValue={q} placeholder="Buscar por nombre o código" />
        <select className="input" id="ubicacion" name="ubicacion" defaultValue={ubi}>
          <option value="">Todas las ubicaciones</option>
          {ubis.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
        </select>
        <select className="input" id="categoria" name="categoria" defaultValue={cat}>
          <option value="">Todas las categorías</option>
          {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="input" id="estado" name="estado" defaultValue={est}>
          <option value="">Todos los estados</option>
          {Object.entries(ESTADOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn btn-ok">Buscar</button>
      </form>

      <div className="tbl-box">
        <table className="tbl">
          <thead><tr><th></th><th>Código</th><th>Artículo</th><th>Categoría</th><th>Ubicación</th><th>Estado</th><th>Verificado</th>{verValor && <th className="num">Valor</th>}<th></th></tr></thead>
          <tbody>
            {filas.map((a) => (
              <tr key={a.id}>
                <td>
                  {a.imagenId
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img className="thumb" src={`/api/imagenes/${a.imagenId}`} alt="" loading="lazy" />
                    : <span className="thumb inline-flex items-center justify-center text-[10px] text-muted">sin foto</span>}
                </td>
                <td className="code whitespace-nowrap">{a.codigo}</td>
                <td className="font-medium">{a.nombre}</td>
                <td>{a.categoria}</td>
                <td>{a.ubicacion}</td>
                <td><span className={`pill pill-${a.estado}`}>{ESTADOS[a.estado]}</span></td>
                <td className="whitespace-nowrap text-muted">{fecha(a.verificado)}</td>
                {verValor && <td className="num">{cop(a.valor)}</td>}
                <td><Link className="btn btn-sm btn-ghost" href={`/inventario/${a.id}`}>{a.estado !== "baja" && tieneEn(u, "editarArticulo", a.ubicacionId) ? "Editar" : "Ver"}</Link></td>
              </tr>
            ))}
            {filas.length === 0 && (
              <tr><td colSpan={9} className="py-8 text-center text-muted">No hay artículos con estos filtros.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-muted">
        {filas.length} artículos{verValor && <> · valor {cop(filas.reduce((s, a) => s + a.valor, 0))}</>}
      </p>
    </div>
  );
}
