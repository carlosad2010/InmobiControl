"use client";
import { useActionState, useMemo, useState } from "react";
import type { EstadoForm } from "@/app/actions/articulos";
import type { Rol } from "@/db/schema";
import { DESCRIPCION_ROL, requiereSala, ROLES, TIPOS_UBICACION } from "@/lib/permisos";

type Ubicacion = { id: number; nombre: string; tipo: keyof typeof TIPOS_UBICACION; ciudad: string };
type Valores = { nombre: string; email: string; rol: Rol; ubicacionIds: number[]; activo: boolean };

export function UsuarioForm({
  accion, ubicaciones, valores, textoBoton,
}: {
  accion: (s: EstadoForm, fd: FormData) => Promise<EstadoForm>;
  ubicaciones: Ubicacion[];
  valores?: Valores;
  textoBoton: string;
}) {
  const [estado, enviar, pendiente] = useActionState(accion, undefined);
  const [rol, setRol] = useState<Rol>(valores?.rol ?? "coordinador_sala");
  const [marcadas, setMarcadas] = useState<Set<number>>(new Set(valores?.ubicacionIds ?? []));
  const [buscar, setBuscar] = useState("");
  const sufijo = valores ? valores.email.replace(/\W+/g, "-") : "nuevo";

  const grupos = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    const visibles = ubicaciones.filter((u) => !q || `${u.nombre} ${u.ciudad}`.toLowerCase().includes(q));
    return (Object.keys(TIPOS_UBICACION) as (keyof typeof TIPOS_UBICACION)[])
      .map((t) => ({ tipo: t, items: visibles.filter((u) => u.tipo === t) }))
      .filter((g) => g.items.length);
  }, [ubicaciones, buscar]);

  const alternar = (id: number) =>
    setMarcadas((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const todasVisibles = grupos.flatMap((g) => g.items.map((u) => u.id));

  return (
    <form action={enviar} className="flex flex-col gap-4">
      <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="field">Nombre completo
          <input className="input" id={`nombre-${sufijo}`} name="nombre" required defaultValue={valores?.nombre} />
        </label>
        <label className="field">Correo
          <input className="input" id={`email-${sufijo}`} name="email" type="email" required defaultValue={valores?.email} autoComplete="off" />
        </label>
        <label className="field">{valores ? "Nueva contraseña (opcional)" : "Contraseña inicial"}
          <input className="input" id={`password-${sufijo}`} name="password" type="password" minLength={8} required={!valores} autoComplete="new-password" />
        </label>
        <label className="field">Rol
          <select className="input" id={`rol-${sufijo}`} name="rol" value={rol} onChange={(e) => setRol(e.target.value as Rol)}>
            {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>
      <p className="text-sm text-muted">{DESCRIPCION_ROL[rol]}</p>

      {requiereSala(rol) ? (
        <fieldset className="rounded-[14px] border border-line p-4">
          <legend className="px-1 text-sm font-semibold text-brand">
            Ubicaciones a cargo <span className="font-normal text-muted">· {marcadas.size} marcada{marcadas.size === 1 ? "" : "s"}</span>
          </legend>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <input className="input min-w-52 flex-1" id={`buscar-${sufijo}`} placeholder="Buscar por nombre o ciudad" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMarcadas((s) => new Set([...s, ...todasVisibles]))}>Marcar visibles</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMarcadas(new Set())}>Quitar todas</button>
          </div>
          {grupos.length === 0 && <p className="text-sm text-muted">No hay ubicaciones que coincidan.</p>}
          <div className="grid gap-4 md:grid-cols-3">
            {grupos.map((g) => (
              <div key={g.tipo} className="flex flex-col gap-1.5">
                <span className="eyebrow">{TIPOS_UBICACION[g.tipo]}</span>
                {g.items.map((u) => (
                  <label key={u.id} className="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1 text-sm hover:bg-band">
                    <input
                      type="checkbox"
                      className="mt-0.5 size-4 accent-[var(--brand)]"
                      id={`sala-${sufijo}-${u.id}`}
                      checked={marcadas.has(u.id)}
                      onChange={() => alternar(u.id)}
                    />
                    <span>{u.nombre} <span className="text-muted">· {u.ciudad}</span></span>
                  </label>
                ))}
              </div>
            ))}
          </div>
          {/* Las marcadas viajan siempre, aunque el filtro de búsqueda las oculte */}
          {[...marcadas].map((id) => <input key={id} type="hidden" name="ubicacionIds" value={id} />)}
        </fieldset>
      ) : (
        <p className="band text-sm">Este rol ve todas las ubicaciones; no necesita salas asignadas.</p>
      )}

      {valores && (
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" id={`activo-${sufijo}`} name="activo" defaultChecked={valores.activo} /> Usuario activo
        </label>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn" disabled={pendiente}>{pendiente ? "Guardando…" : textoBoton}</button>
        {estado?.error && <p className="alert-error" role="alert">{estado.error}</p>}
        {estado?.ok && <p className="alert-ok" role="status">{estado.ok}</p>}
      </div>
    </form>
  );
}
