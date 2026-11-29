"use client";
import { useState, useTransition } from "react";

/** Botón que ejecuta una server action, con confirmación en la misma página y mensaje de error. */
export function BotonAccion({
  accion,
  children,
  confirmar,
  className = "btn btn-sm",
}: {
  accion: () => Promise<unknown>;
  children: React.ReactNode;
  confirmar?: string;
  className?: string;
}) {
  const [preguntando, setPreguntando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, start] = useTransition();

  const ejecutar = () =>
    start(async () => {
      setError(null);
      try {
        const r = await accion();
        if (r && typeof r === "object" && "error" in r && r.error) {
          setError(String(r.error));
          return;
        }
        setPreguntando(false);
      } catch (e) {
        // redirect() de Next lanza un error especial que debe propagarse
        if ((e as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw e;
        setError((e as Error).message || "No se pudo completar la acción");
      }
    });

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {confirmar && preguntando ? (
        <>
          <span className="text-xs text-muted">{confirmar}</span>
          <button type="button" className="btn btn-sm btn-danger" disabled={pendiente} onClick={ejecutar}>
            {pendiente ? "…" : "Sí"}
          </button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setPreguntando(false)}>No</button>
        </>
      ) : (
        <button type="button" className={className} disabled={pendiente} onClick={() => (confirmar ? setPreguntando(true) : ejecutar())}>
          {pendiente ? "…" : children}
        </button>
      )}
      {error && <span className="text-xs" style={{ color: "var(--bad)" }} role="alert">{error}</span>}
    </span>
  );
}
