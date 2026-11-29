import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";

type DB = NeonHttpDatabase<typeof schema>;
let instancia: DB | undefined;

function conectar(): DB {
  if (!process.env.DATABASE_URL) {
    throw new Error("Falta DATABASE_URL. Copia .env.example a .env.local y pon la cadena de conexión de Neon.");
  }
  return drizzle(neon(process.env.DATABASE_URL), { schema });
}

// La conexión se crea al primer uso, así `next build` no necesita la base de datos.
export const db = new Proxy({} as DB, {
  get(_, prop) {
    instancia ??= conectar();
    const v = Reflect.get(instancia, prop);
    return typeof v === "function" ? v.bind(instancia) : v;
  },
});
