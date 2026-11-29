"use client";
import { useActionState, useState } from "react";
import type { EstadoForm } from "@/app/actions/articulos";
import { enlaceMaps, TIPOS_UBICACION } from "@/lib/permisos";
import { SelectorMunicipio } from "@/components/SelectorMunicipio";

type Valores = {
  nombre: string; tipo: keyof typeof TIPOS_UBICACION; departamento: string | null;
  ciudad: string; direccion: string | null; proyectoId: number | null;
};

export function UbicacionForm({
  accion, valores, proyectos, textoBoton = "Crear ubicación",
}: {
  accion: (s: EstadoForm, fd: FormData) => Promise<EstadoForm>;
  valores?: Valores;
  proyectos: { id: number; nombre: string; ciudad: string }[];
  textoBoton?: string;
}) {
  const [estado, enviar, pendiente] = useActionState(accion, undefined);
  const [direccion, setDireccion] = useState(valores?.direccion ?? "");
  const [lugar, setLugar] = useState({ depto: valores?.departamento ?? "", ciudad: valores?.ciudad ?? "" });
  const id = valores ? `ubi-${valores.nombre.replace(/\W+/g, "-")}` : "ubi-nueva";

  return (
    <form action={enviar} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <label className="field">Nombre
        <input className="input" id={`${id}-nombre`} name="nombre" required defaultValue={valores?.nombre} placeholder="Sala de ventas Cajicá" />
      </label>
      <label className="field">Tipo
        <select className="input" id={`${id}-tipo`} name="tipo" defaultValue={valores?.tipo ?? "sala_ventas"}>
          {Object.entries(TIPOS_UBICACION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label className="field">Proyecto (opcional)
        <select className="input" id={`${id}-proyecto`} name="proyectoId" defaultValue={valores?.proyectoId ?? ""}>
          <option value="">Sin proyecto (bodega u oficina)</option>
          {proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre} · {p.ciudad}</option>)}
        </select>
      </label>
      <SelectorMunicipio
        idBase={id}
        departamento={valores?.departamento}
        ciudad={valores?.ciudad}
        onCambio={(depto, ciudad) => setLugar({ depto, ciudad })}
      />
      <label className="field">Dirección
        <input className="input" id={`${id}-direccion`} name="direccion" value={direccion} onChange={(e) => setDireccion(e.target.value)} placeholder="Cra. 6 # 3-45" />
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-3">
        <button className="btn" disabled={pendiente}>{pendiente ? "Guardando…" : textoBoton}</button>
        {direccion && lugar.ciudad && (
          <a className="btn btn-ghost btn-sm" href={enlaceMaps(direccion, lugar.ciudad, lugar.depto)} target="_blank" rel="noreferrer">
            Verificar en Google Maps
          </a>
        )}
        {estado?.error && <p className="alert-error" role="alert">{estado.error}</p>}
        {estado?.ok && <p className="alert-ok" role="status">{estado.ok}</p>}
      </div>
    </form>
  );
}
