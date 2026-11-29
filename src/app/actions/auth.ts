"use server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { usuarios } from "@/db/schema";
import { crearSesion, cerrarSesion } from "@/lib/session";

const LoginSchema = z.object({
  email: z.email({ error: "Escribe un correo válido" }).trim().toLowerCase(),
  password: z.string().min(1, { error: "Escribe tu contraseña" }),
});

export type EstadoLogin = { error?: string } | undefined;

export async function ingresar(_: EstadoLogin, fd: FormData): Promise<EstadoLogin> {
  const v = LoginSchema.safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!v.success) return { error: v.error.issues[0].message };

  const [u] = await db.select().from(usuarios).where(eq(usuarios.email, v.data.email));
  const ok = u && (await bcrypt.compare(v.data.password, u.passwordHash));
  if (!ok) return { error: "Correo o contraseña incorrectos" };
  if (!u.activo) return { error: "Tu usuario está desactivado. Habla con el administrador." };

  await crearSesion(u.id);
  redirect("/");
}

export async function salir() {
  await cerrarSesion();
  redirect("/login");
}
