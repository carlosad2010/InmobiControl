import { config } from "dotenv";
config({ path: [".env.local", ".env"], quiet: true });

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";

async function main() {
  const { db } = await import("../src/db");
  const { usuarios, ubicaciones, proyectos } = await import("../src/db/schema");

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const nombre = process.env.ADMIN_NOMBRE || "Administrador";
  if (!email || !password || password.length < 8) {
    throw new Error("Define ADMIN_EMAIL y ADMIN_PASSWORD (mínimo 8 caracteres) en .env.local");
  }

  const existe = await db.select().from(usuarios).where(eq(usuarios.email, email));
  if (existe.length === 0) {
    await db.insert(usuarios).values({
      nombre, email, rol: "administrador", passwordHash: await bcrypt.hash(password, 10),
    });
    console.log(`✓ Administrador inicial creado: ${email}`);
  } else {
    console.log(`• El administrador ${email} ya existe, no se modificó`);
  }

  const hay = await db.select({ id: ubicaciones.id }).from(ubicaciones).limit(1);
  if (hay.length === 0) {
    const [p] = await db.insert(proyectos).values({ nombre: "Proyecto de ejemplo", ciudad: "Envigado" }).returning();
    await db.insert(ubicaciones).values([
      { nombre: "Sala de ventas Envigado (ejemplo)", tipo: "sala_ventas", ciudad: "Envigado", proyectoId: p.id },
      { nombre: "Apto modelo Envigado 302 (ejemplo)", tipo: "apto_modelo", ciudad: "Envigado", proyectoId: p.id },
      { nombre: "Bodega Itagüí (ejemplo)", tipo: "bodega", ciudad: "Itagüí" },
    ]);
    console.log("✓ Ubicaciones de ejemplo creadas");
  }
}

main().then(() => process.exit(0)).catch((e) => { console.error(e.message ?? e); process.exit(1); });
