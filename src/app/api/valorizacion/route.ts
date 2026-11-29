import { usuarioActual } from "@/lib/dal";
import { ESTADOS, puede, TIPOS_UBICACION } from "@/lib/permisos";
import { consultarValor, leerFiltros } from "@/lib/valorizacion";

const csv = (v: string | number) => {
  const s = String(v);
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Exporta la valorización filtrada en CSV (separador ;, compatible con Excel en español). */
export async function GET(req: Request) {
  const u = await usuarioActual();
  if (!u) return new Response("No autorizado", { status: 401 });
  if (!puede.verValorizacion(u.rol)) return new Response("Sin permiso", { status: 403 });

  const sp = Object.fromEntries(
    [...new URL(req.url).searchParams.keys()].map((k) => [k, new URL(req.url).searchParams.getAll(k)]),
  );
  const filas = await consultarValor(leerFiltros(sp));
  const lineas = [
    ["Ubicación", "Tipo", "Categoría", "Estado", "Cantidad", "Valor de compra (COP)"].join(";"),
    ...filas.map((f) =>
      [f.ubicacion, TIPOS_UBICACION[f.tipo], f.categoria, ESTADOS[f.estado], f.n, Number(f.valor)].map(csv).join(";"),
    ),
  ];
  const fecha = new Date().toISOString().slice(0, 10);
  return new Response("﻿" + lineas.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="valorizacion-inventario-${fecha}.csv"`,
    },
  });
}
