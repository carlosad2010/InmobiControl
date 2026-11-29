"use client";
import { useMemo, useState } from "react";
import divipola from "@/data/divipola.json";

type Depto = { codigo: string; nombre: string; municipios: { codigo: string; nombre: string }[] };
const DEPTOS = divipola as Depto[];

/**
 * Listas en cascada Departamento → Municipio (DIVIPOLA del DANE).
 * Envía `departamento` y `ciudad` con los nombres oficiales.
 */
export function SelectorMunicipio({
  idBase, departamento, ciudad, onCambio,
}: {
  idBase: string;
  departamento?: string | null;
  ciudad?: string | null;
  onCambio?: (departamento: string, ciudad: string) => void;
}) {
  const [depto, setDepto] = useState(departamento ?? "");
  const [mpio, setMpio] = useState(ciudad ?? "");
  const municipios = useMemo(() => DEPTOS.find((d) => d.nombre === depto)?.municipios ?? [], [depto]);
  // Si la ubicación guardada tiene un municipio que no está en la lista (dato antiguo), se conserva como opción
  const fueraDeLista = mpio && !municipios.some((m) => m.nombre === mpio);

  return (
    <>
      <label className="field">Departamento
        <select
          className="input"
          id={`${idBase}-depto`}
          name="departamento"
          required
          value={depto}
          onChange={(e) => {
            setDepto(e.target.value);
            setMpio("");
            onCambio?.(e.target.value, "");
          }}
        >
          <option value="" disabled>Elige el departamento</option>
          {DEPTOS.map((d) => <option key={d.codigo} value={d.nombre}>{d.nombre}</option>)}
        </select>
      </label>
      <label className="field">Municipio / ciudad
        <select
          className="input"
          id={`${idBase}-mpio`}
          name="ciudad"
          required
          disabled={!depto}
          value={mpio}
          onChange={(e) => {
            setMpio(e.target.value);
            onCambio?.(depto, e.target.value);
          }}
        >
          <option value="" disabled>{depto ? "Elige el municipio" : "Primero elige el departamento"}</option>
          {fueraDeLista && <option value={mpio}>{mpio}</option>}
          {municipios.map((m) => <option key={m.codigo} value={m.nombre}>{m.nombre}</option>)}
        </select>
      </label>
    </>
  );
}
