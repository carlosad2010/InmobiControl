"use client";
import { useActionState, useState } from "react";
import { solicitarMovimiento } from "@/app/actions/movimientos";

type Opcion = { id: number; nombre: string };

export function MovimientoForm({
  articulos, destinos, articuloFijo, directo, bajaDirecta,
}: {
  articulos?: Opcion[];
  destinos: Opcion[];
  articuloFijo?: number;
  directo: boolean; // el rol aplica el traslado sin aprobación
  bajaDirecta: boolean;
}) {
  const [estado, enviar, pendiente] = useActionState(solicitarMovimiento, undefined);
  const [tipo, setTipo] = useState<"traslado" | "baja">("traslado");
  const inmediato = tipo === "traslado" ? directo : bajaDirecta;

  return (
    <form action={enviar} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {articuloFijo ? (
        <input type="hidden" name="articuloId" value={articuloFijo} />
      ) : (
        <label className="field lg:col-span-2">Artículo
          <select className="input" id="mov-articulo" name="articuloId" required>
            {articulos?.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
          </select>
        </label>
      )}
      <label className="field">Tipo
        <select className="input" id="mov-tipo" name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value as "traslado" | "baja")}>
          <option value="traslado">Traslado</option>
          <option value="baja">Dar de baja</option>
        </select>
      </label>
      {tipo === "traslado" && (
        <label className="field">Destino
          <select className="input" id="mov-destino" name="destinoId" required>
            {destinos.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
          </select>
        </label>
      )}
      <label className="field">Motivo
        <input className="input" id="mov-motivo" name="motivo" placeholder={tipo === "baja" ? "Daño sin reparación" : "Cierre de sala"} required={tipo === "baja"} />
      </label>
      <div className="flex flex-col gap-2 sm:col-span-2 lg:col-span-5">
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn" disabled={pendiente}>
            {pendiente ? "Enviando…" : inmediato ? (tipo === "baja" ? "Dar de baja" : "Trasladar ahora") : "Enviar a aprobación"}
          </button>
          <span className="text-xs text-muted">
            {inmediato ? "Se aplica de inmediato y queda en el historial." : "Un aprobador debe confirmarlo antes de que cambie el inventario."}
          </span>
        </div>
        {estado?.error && <p className="alert-error" role="alert">{estado.error}</p>}
        {estado?.ok && <p className="alert-ok" role="status">{estado.ok}</p>}
      </div>
    </form>
  );
}
