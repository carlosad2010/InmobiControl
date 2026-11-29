"use client";
import { useActionState } from "react";
import type { EstadoForm } from "@/app/actions/articulos";
import { CATEGORIAS, ESTADOS } from "@/lib/permisos";
import { FotoCampo } from "./FotoCampo";

type Ubicacion = { id: number; nombre: string };
type Valores = {
  nombre: string; categoria: string; descripcion: string | null;
  estado: string; valorCompra: number; ubicacionId: number; imagenId: number | null;
};

export function ArticuloForm({
  accion, ubicaciones, valores, textoBoton,
}: {
  accion: (s: EstadoForm, fd: FormData) => Promise<EstadoForm>;
  ubicaciones: Ubicacion[];
  valores?: Valores;
  textoBoton: string;
}) {
  const [estado, enviar, pendiente] = useActionState(accion, undefined);
  const editando = !!valores;

  return (
    <form action={enviar} className="grid gap-8 md:grid-cols-[minmax(260px,360px)_1fr]">
      <FotoCampo imagenIdActual={valores?.imagenId} />

      <div className="grid content-start gap-4 sm:grid-cols-2">
        <label className="field sm:col-span-2">Nombre
          <input className="input" id="nombre" name="nombre" required defaultValue={valores?.nombre} placeholder="Sofá 3 puestos gris" />
        </label>
        <label className="field">Categoría
          <select className="input" id="categoria" name="categoria" defaultValue={valores?.categoria ?? CATEGORIAS[0]}>
            {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label className="field">Estado
          <select className="input" id="estado" name="estado" defaultValue={valores?.estado ?? "bueno"}>
            {(["bueno", "regular", "danado"] as const).map((k) => <option key={k} value={k}>{ESTADOS[k]}</option>)}
          </select>
        </label>
        <label className="field">Ubicación
          {editando ? (
            <>
              <input className="input" disabled value={ubicaciones.find((x) => x.id === valores.ubicacionId)?.nombre ?? "—"} />
              <span className="text-xs">Para cambiarla, registra un traslado.</span>
            </>
          ) : (
            <select className="input" id="ubicacionId" name="ubicacionId" required>
              {ubicaciones.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
            </select>
          )}
        </label>
        <label className="field">Valor de compra (COP)
          <input className="input" id="valorCompra" name="valorCompra" type="number" min={0} step={1000} defaultValue={valores?.valorCompra ?? 0} />
        </label>
        <label className="field sm:col-span-2">Descripción o notas
          <textarea className="input" id="descripcion" name="descripcion" rows={3} defaultValue={valores?.descripcion ?? ""} placeholder="Marca, medidas, detalles del estado…" />
        </label>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button className="btn" disabled={pendiente}>{pendiente ? "Guardando…" : textoBoton}</button>
          {estado?.error && <p className="alert-error" role="alert">{estado.error}</p>}
          {estado?.ok && <p className="alert-ok" role="status">{estado.ok}</p>}
        </div>
      </div>
    </form>
  );
}
