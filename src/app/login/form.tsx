"use client";
import { useActionState } from "react";
import { ingresar } from "@/app/actions/auth";

export function LoginForm() {
  const [estado, accion, pendiente] = useActionState(ingresar, undefined);
  return (
    <form action={accion} className="flex flex-col gap-4">
      <label className="field">
        Correo
        <input className="input" id="email" name="email" type="email" autoComplete="username" required />
      </label>
      <label className="field">
        Contraseña
        <input className="input" id="password" name="password" type="password" autoComplete="current-password" required />
      </label>
      {estado?.error && <p className="alert-error" role="alert">{estado.error}</p>}
      <button className="btn" disabled={pendiente}>{pendiente ? "Ingresando…" : "Ingresar"}</button>
    </form>
  );
}
