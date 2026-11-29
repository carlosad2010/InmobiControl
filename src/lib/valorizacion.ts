import "server-only";
import { and, eq, inArray, ne, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { articulos, ubicaciones } from "@/db/schema";
import { CATEGORIAS, TIPOS_UBICACION } from "./permisos";

export type FiltrosValor = {
  tipo: "" | keyof typeof TIPOS_UBICACION;
  ubicacion: number | null;
  categorias: string[];
  incluirDanados: boolean;
};

export function leerFiltros(sp: Record<string, string | string[] | undefined>): FiltrosValor {
  const uno = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]) ?? "";
  const lista = (k: string) => (Array.isArray(sp[k]) ? (sp[k] as string[]) : sp[k] ? [sp[k] as string] : []);
  const tipo = uno("tipo");
  return {
    tipo: tipo in TIPOS_UBICACION ? (tipo as FiltrosValor["tipo"]) : "",
    ubicacion: Number(uno("ubicacion")) || null,
    categorias: lista("categoria").filter((c) => CATEGORIAS.includes(c)),
    incluirDanados: uno("danados") !== "no",
  };
}

/** Filas agregadas por ubicación × categoría × estado (sin artículos dados de baja). */
export async function consultarValor(f: FiltrosValor) {
  const w: SQL[] = [ne(articulos.estado, "baja")];
  if (!f.incluirDanados) w.push(ne(articulos.estado, "danado"));
  if (f.tipo) w.push(eq(ubicaciones.tipo, f.tipo));
  if (f.ubicacion) w.push(eq(ubicaciones.id, f.ubicacion));
  if (f.categorias.length) w.push(inArray(articulos.categoria, f.categorias));

  return db
    .select({
      ubicacionId: ubicaciones.id,
      ubicacion: ubicaciones.nombre,
      tipo: ubicaciones.tipo,
      abierta: ubicaciones.abierta,
      categoria: articulos.categoria,
      estado: articulos.estado,
      n: sql<number>`count(*)::int`,
      valor: sql<number>`sum(${articulos.valorCompra})::bigint`,
    })
    .from(articulos)
    .innerJoin(ubicaciones, eq(articulos.ubicacionId, ubicaciones.id))
    .where(and(...w))
    .groupBy(ubicaciones.id, articulos.categoria, articulos.estado);
}

export type FilaValor = Awaited<ReturnType<typeof consultarValor>>[number];

/** Agrupa filas por una clave y suma cantidad y valor, ordenado de mayor a menor valor. */
export function agrupar<K extends string | number>(filas: FilaValor[], clave: (f: FilaValor) => K) {
  const m = new Map<K, { n: number; valor: number }>();
  for (const f of filas) {
    const k = clave(f);
    const a = m.get(k) ?? { n: 0, valor: 0 };
    a.n += f.n;
    a.valor += Number(f.valor);
    m.set(k, a);
  }
  return [...m.entries()].map(([k, v]) => ({ k, ...v })).sort((a, b) => b.valor - a.valor);
}
