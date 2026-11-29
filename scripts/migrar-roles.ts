// Migración: roles de la arquitectura inicial + dirección de ubicaciones.
// Es idempotente: se puede correr varias veces sin efecto adicional.
import { config } from "dotenv";
config({ path: [".env.local", ".env"], quiet: true });
import { neon } from "@neondatabase/serverless";

async function main() {
  const sql = neon(process.env.DATABASE_URL!);
  const valores = async () =>
    (await sql`select e.enumlabel from pg_enum e join pg_type t on t.oid = e.enumtypid where t.typname = 'rol' order by e.enumsortorder`)
      .map((r) => r.enumlabel as string);

  let v = await valores();
  console.log("Roles antes:", v.join(", "));

  // Renombrar conserva a los usuarios que ya tenían esos roles
  if (v.includes("auxiliar_sala")) await sql`alter type rol rename value 'auxiliar_sala' to 'coordinador_sala'`;
  if (v.includes("bodeguero")) await sql`alter type rol rename value 'bodeguero' to 'logistica'`;
  v = await valores();
  for (const nuevo of ["coordinador_sala", "logistica", "mercadeo", "administrativo_financiero", "comercial"]) {
    if (!v.includes(nuevo)) await sql.query(`alter type rol add value '${nuevo}'`);
  }
  console.log("Roles después:", (await valores()).join(", "));

  await sql`alter table ubicaciones add column if not exists direccion text`;
  console.log("✓ Columna ubicaciones.direccion lista");
}

main().then(() => process.exit(0)).catch((e) => { console.error(e.message ?? e); process.exit(1); });
