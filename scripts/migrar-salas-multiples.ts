// Migración: de una sala por usuario (usuarios.ubicacion_id) a varias (usuario_ubicaciones).
// Paso 1: `npm run db:push` crea usuario_ubicaciones (con la columna vieja aún en el esquema).
// Paso 2: este script copia las asignaciones existentes. Es idempotente.
// Paso 3: se quita la columna del esquema y `npm run db:push` la elimina.
import { config } from "dotenv";
config({ path: [".env.local", ".env"], quiet: true });
import { neon } from "@neondatabase/serverless";

async function main() {
  const sql = neon(process.env.DATABASE_URL!);
  const [col] = await sql`select 1 as hay from information_schema.columns where table_name = 'usuarios' and column_name = 'ubicacion_id'`;
  if (!col) {
    console.log("• La columna usuarios.ubicacion_id ya no existe: nada que copiar");
    return;
  }
  const copiadas = await sql`
    insert into usuario_ubicaciones (usuario_id, ubicacion_id)
    select id, ubicacion_id from usuarios where ubicacion_id is not null
    on conflict do nothing
    returning usuario_id`;
  const [{ total }] = await sql`select count(*)::int as total from usuario_ubicaciones`;
  console.log(`✓ Asignaciones copiadas: ${copiadas.length} · total en usuario_ubicaciones: ${total}`);
}

main().then(() => process.exit(0)).catch((e) => { console.error(e.message ?? e); process.exit(1); });
