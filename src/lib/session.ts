import "server-only";
import { cookies } from "next/headers";
import { cifrar, descifrar, NOMBRE_COOKIE } from "./jwt";

const DURACION_MS = 8 * 60 * 60 * 1000; // una jornada laboral

export async function crearSesion(uid: number) {
  (await cookies()).set(NOMBRE_COOKIE, await cifrar(uid), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(Date.now() + DURACION_MS),
  });
}

export async function leerSesion() {
  return descifrar((await cookies()).get(NOMBRE_COOKIE)?.value);
}

export async function cerrarSesion() {
  (await cookies()).delete(NOMBRE_COOKIE);
}
