"use client";
import { useActionState } from "react";
import type { EstadoForm } from "@/app/actions/articulos";
import { ESTADOS } from "@/lib/permisos";
import { FotoCampo } from "./FotoCampo";

/** Formulario corto para reportar el estado o un daño, con foto de evidencia opcional. */
export function ReporteEstadoForm({
  accion, estadoActual,
}: {
  accion: (s: EstadoForm, fd: FormData) => Promise<EstadoForm>;
  estadoActual: string;
}) {
  const [estado, enviar, pendiente] = useActionState(accion, undefined);
  return (
    <form action={enviar} className="grid gap-6 md:grid-cols-[minmax(240px,320px)_1fr]">
      <FotoCampo etiqueta="Foto de evidencia (opcional)" />
      <div className="grid content-start gap-4">
        <label className="field">Estado que observas
          <select className="input" id="rep-estado" name="estado" defaultValue={estadoActual === "bueno" ? "danado" : estadoActual}>
            {(["bueno", "regular", "danado"] as const).map((k) => <option key={k} value={k}>{ESTADOS[k]}</option>)}
          </select>
        </label>
        <label className="field">Qué pasó
          <textarea className="input" id="rep-nota" name="nota" rows={3} placeholder="El cojín izquierdo está rasgado" />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn" disabled={pendiente}>{pendiente ? "Enviando…" : "Enviar reporte"}</button>
          {estado?.error && <p className="alert-error" role="alert">{estado.error}</p>}
          {estado?.ok && <p className="alert-ok" role="status">{estado.ok}</p>}
        </div>
      </div>
    </form>
  );
}
