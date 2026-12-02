// Datos de demostración para todo el modelo, basados en los proyectos publicados en
// https://www.conaltura.com/proyectos/ (nombre, municipio y si es VIS, consultado el 29/11/2026).
// Las direcciones, personas, artículos y valores son FICTICIOS.
//
// Uso: npm run db:demo   (requiere DEMO_PASSWORD en .env.local; todos los usuarios demo la comparten)
// No borra datos existentes. Si los proyectos demo ya están cargados, no hace nada.
import { config } from "dotenv";
config({ path: [".env.local", ".env"], quiet: true });

import bcrypt from "bcryptjs";
import { eq, like, sql } from "drizzle-orm";
import divipola from "../src/data/divipola.json";

type Depto = { nombre: string; municipios: { nombre: string }[] };
const DEPTOS = divipola as Depto[];

// ---------- Proyectos (conaltura.com/proyectos) ----------
// [nombre, municipio en DIVIPOLA, departamento, VIS]
const PROYECTOS: [string, string, string, boolean][] = [
  ["Almendro Apartamentos", "Bogotá, D.C.", "Bogotá, D.C.", true],
  ["Amara Apartamentos", "Santiago de Cali", "Valle del Cauca", true],
  ["Andes de Kantú Apartamentos", "Barranquilla", "Atlántico", true],
  ["Azzuri Apartamentos", "La Estrella", "Antioquia", true],
  ["Bávaro Apartamentos", "Barranquilla", "Atlántico", true],
  ["Bora Apartamentos", "Bello", "Antioquia", false],
  ["Campura Apartamentos", "Medellín", "Antioquia", true],
  ["Catara Apartamentos", "Barranquilla", "Atlántico", true],
  ["Coralia Nativa Apartamentos", "Cartagena de Indias", "Bolívar", false],
  ["Crista Apartamentos", "Medellín", "Antioquia", false],
  ["Crista Consultorios", "Medellín", "Antioquia", false],
  ["Cúspide Apartamentos", "Bogotá, D.C.", "Bogotá, D.C.", true],
  ["Diporto Apartamentos", "Cartagena de Indias", "Bolívar", false],
  ["El Rocío Apartamentos", "Chía", "Cundinamarca", true],
  ["Faro Verde Apartamentos", "Medellín", "Antioquia", false],
  ["Foresta Apartamentos", "Envigado", "Antioquia", false],
  ["GO Life&Work Apartaestudios", "Bogotá, D.C.", "Bogotá, D.C.", false],
  ["Kiva del Rio Apartamentos", "Medellín", "Antioquia", false],
  ["Livorno Apartamentos", "Sabaneta", "Antioquia", false],
  ["Meety Suites", "Bogotá, D.C.", "Bogotá, D.C.", false],
  ["Mistral Apartamentos", "Bello", "Antioquia", false],
  ["Munay Apartamentos", "La Estrella", "Antioquia", false],
  ["Nantia Apartamentos", "Barranquilla", "Atlántico", true],
  ["Navarra Apartamentos", "Bogotá, D.C.", "Bogotá, D.C.", true],
  ["Palma Apartamentos", "Itagüí", "Antioquia", false],
  ["Polanco Apartamentos", "Envigado", "Antioquia", false],
  ["Prato Apartamentos", "Sabaneta", "Antioquia", false],
  ["Senza Apartamentos", "Barranquilla", "Atlántico", true],
  ["Singara Apartamentos", "Sabaneta", "Antioquia", false],
  ["Solei Apartamentos", "Bello", "Antioquia", true],
  ["Tirrena de la Toscana Apartamentos", "Sabaneta", "Antioquia", false],
  ["Toralta 50 Apartamentos", "Bogotá, D.C.", "Bogotá, D.C.", true],
  ["Torres del Campo Apartamentos", "Rionegro", "Antioquia", false],
  ["Velia Apartamentos", "Bello", "Antioquia", false],
  ["We Senior Suramérica", "Itagüí", "Antioquia", false],
  ["Zuá Coral Apartamentos", "Zipaquirá", "Cundinamarca", true],
  ["Zuá Indigo Apartamentos", "Zipaquirá", "Cundinamarca", true],
];

const corto = (p: string) => p.replace(/ (Apartamentos|Apartaestudios|Consultorios|Suites)$/, "");

// Proyectos con apartamento modelo además de la sala de ventas
const CON_APTO = new Set(["Foresta", "Polanco", "Livorno", "Prato", "Kiva del Rio", "Crista", "Diporto", "Coralia Nativa", "Andes de Kantú", "Almendro", "Torres del Campo", "Mistral", "Palma", "Zuá Coral"]);
// Salas cerradas (proyecto casi vendido): sus artículos quedan para reutilizar
const CERRADAS = new Set(["Faro Verde", "Bávaro", "Campura", "Azzuri"]);
// Crista Consultorios comparte la sala de Crista Apartamentos
const SIN_SALA = new Set(["Crista Consultorios"]);

const BODEGAS: [string, string, string, string][] = [
  ["Bodega Bogotá Fontibón", "Bogotá, D.C.", "Bogotá, D.C.", "Cl. 17 # 116-40"],
  ["Bodega Barranquilla Vía 40", "Barranquilla", "Atlántico", "Vía 40 # 73-290"],
  ["Bodega Cartagena Mamonal", "Cartagena de Indias", "Bolívar", "Km 5 Zona Industrial Mamonal"],
];

// ---------- Personas demo (ficticias) ----------
type RolDemo = "coordinador_sala" | "logistica" | "mercadeo" | "administrativo_financiero" | "comercial";
const PERSONAS: { nombre: string; email: string; rol: RolDemo; salas?: string[] }[] = [
  { nombre: "Laura Gómez", email: "laura.gomez@demo.conaltura.local", rol: "coordinador_sala", salas: ["Foresta", "Polanco"] },
  { nombre: "Andrés Pérez", email: "andres.perez@demo.conaltura.local", rol: "coordinador_sala", salas: ["Andes de Kantú", "Catara", "Nantia", "Senza"] },
  { nombre: "Camila Ríos", email: "camila.rios@demo.conaltura.local", rol: "coordinador_sala", salas: ["Livorno", "Prato", "Singara", "Tirrena de la Toscana"] },
  { nombre: "Valentina Torres", email: "valentina.torres@demo.conaltura.local", rol: "coordinador_sala", salas: ["Almendro", "Cúspide", "Navarra", "Toralta 50"] },
  { nombre: "Santiago Henao", email: "santiago.henao@demo.conaltura.local", rol: "coordinador_sala", salas: ["Diporto", "Coralia Nativa"] },
  { nombre: "Jorge Mesa", email: "jorge.mesa@demo.conaltura.local", rol: "logistica" },
  { nombre: "Paula Restrepo", email: "paula.restrepo@demo.conaltura.local", rol: "mercadeo" },
  { nombre: "Ricardo Salazar", email: "ricardo.salazar@demo.conaltura.local", rol: "administrativo_financiero" },
  { nombre: "Daniela Ospina", email: "daniela.ospina@demo.conaltura.local", rol: "comercial" },
];

// ---------- Catálogo de dotación: [nombre, categoría, valor mínimo, valor máximo] ----------
const SALA: [string, string, number, number][] = [
  ["Sofá 3 puestos gris", "Mobiliario", 2_800_000, 3_600_000],
  ["Sala de espera 4 puestos", "Mobiliario", 2_200_000, 3_000_000],
  ["Escritorio de asesor", "Mobiliario", 900_000, 1_300_000],
  ["Silla ergonómica", "Mobiliario", 600_000, 900_000],
  ["Barra de recepción", "Mobiliario", 3_500_000, 5_000_000],
  ["Mesa de cierre de negocios", "Mobiliario", 1_100_000, 1_700_000],
  ["Lámpara de pie", "Decoración", 350_000, 700_000],
  ["Planta artificial grande", "Decoración", 300_000, 500_000],
  ["Cuadro decorativo", "Decoración", 250_000, 600_000],
  ["Cafetera espresso", "Electrodomésticos", 800_000, 1_300_000],
  ["Dispensador de agua", "Electrodomésticos", 450_000, 700_000],
  ["Aire acondicionado 12.000 BTU", "Electrodomésticos", 1_900_000, 2_600_000],
  ["Televisor 65\"", "Tecnología", 3_500_000, 4_500_000],
  ["Tablet de cotizador", "Tecnología", 1_200_000, 1_800_000],
  ["Computador portátil", "Tecnología", 2_800_000, 3_800_000],
  ["Pantalla interactiva 75\"", "Tecnología", 9_000_000, 14_000_000],
  ["Gafas de realidad virtual", "Tecnología", 2_000_000, 3_000_000],
  ["Impresora multifuncional", "Tecnología", 900_000, 1_400_000],
  ["Maqueta física", "Material publicitario", 8_000_000, 18_000_000],
  ["Render enmarcado", "Material publicitario", 300_000, 500_000],
  ["Display roll-up", "Material publicitario", 250_000, 400_000],
  ["Exhibidor de acabados", "Material publicitario", 1_500_000, 2_800_000],
  ["Señalética de sala", "Material publicitario", 600_000, 1_200_000],
  ["Extintor 10 lb", "Otros", 120_000, 200_000],
  ["Botiquín de primeros auxilios", "Otros", 150_000, 250_000],
];
const APTO: [string, string, number, number][] = [
  ["Sofá en L", "Mobiliario", 4_000_000, 5_500_000],
  ["Mesa de comedor 6 puestos", "Mobiliario", 2_000_000, 3_000_000],
  ["Sillas de comedor (juego de 6)", "Mobiliario", 1_200_000, 1_800_000],
  ["Cama doble con base y cabecero", "Mobiliario", 1_800_000, 2_600_000],
  ["Mesa de noche", "Mobiliario", 350_000, 500_000],
  ["Mueble de TV", "Mobiliario", 900_000, 1_400_000],
  ["Tapete 2 x 3 m", "Decoración", 500_000, 900_000],
  ["Espejo decorativo", "Decoración", 400_000, 800_000],
  ["Cojines decorativos (juego de 6)", "Decoración", 200_000, 350_000],
  ["Cortinas blackout", "Decoración", 800_000, 1_400_000],
  ["Nevera No Frost 360 L", "Electrodomésticos", 2_400_000, 3_200_000],
  ["Estufa de inducción", "Electrodomésticos", 1_600_000, 2_400_000],
  ["Horno microondas", "Electrodomésticos", 450_000, 700_000],
  ["Lavadora 18 kg", "Electrodomésticos", 1_800_000, 2_500_000],
  ["Campana extractora", "Electrodomésticos", 900_000, 1_400_000],
  ["Televisor 55\"", "Tecnología", 2_200_000, 2_900_000],
  ["Parlante Bluetooth", "Tecnología", 400_000, 700_000],
];

// PRNG determinista: los mismos datos en cada base
let semilla = 20261129;
const rnd = () => {
  semilla |= 0; semilla = (semilla + 0x6d2b79f5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const entre = (a: number, b: number) => Math.round((a + rnd() * (b - a)) / 10_000) * 10_000;
const elegir = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];
const muestra = <T,>(xs: T[], n: number) => [...xs].sort(() => rnd() - 0.5).slice(0, n);
const haceDias = (d: number) => new Date(Date.now() - d * 864e5);
const estadoAzar = () => { const r = rnd(); return r < 0.72 ? "bueno" : r < 0.92 ? "regular" : "danado"; };
const direccionFicticia = () => elegir([
  `Cra. ${10 + Math.floor(rnd() * 70)} # ${5 + Math.floor(rnd() * 90)}-${10 + Math.floor(rnd() * 80)}`,
  `Cl. ${5 + Math.floor(rnd() * 120)} # ${10 + Math.floor(rnd() * 70)}-${10 + Math.floor(rnd() * 80)}`,
  `Av. ${elegir(["Las Vegas", "El Poblado", "Circunvalar", "Boyacá", "Pedro de Heredia", "Las Palmas"])} # ${10 + Math.floor(rnd() * 80)}-${10 + Math.floor(rnd() * 90)}`,
]);

function validarLugar(municipio: string, depto: string) {
  const d = DEPTOS.find((x) => x.nombre === depto);
  if (!d?.municipios.some((m) => m.nombre === municipio)) throw new Error(`"${municipio}, ${depto}" no está en DIVIPOLA`);
}

async function main() {
  const { db } = await import("../src/db");
  const s = await import("../src/db/schema");

  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < 8) throw new Error("Define DEMO_PASSWORD (8+ caracteres) en .env.local");

  const [ya] = await db.select({ id: s.proyectos.id }).from(s.proyectos).where(eq(s.proyectos.nombre, "Foresta Apartamentos"));
  if (ya) { console.log("• Los datos demo ya están cargados. No se hizo nada."); return; }

  for (const [, m, d] of PROYECTOS) validarLugar(m, d);
  for (const [, m, d] of BODEGAS) validarLugar(m, d);

  // Completa departamento de las ubicaciones de ejemplo creadas por db:seed
  await db.update(s.ubicaciones).set({ departamento: "Antioquia" }).where(sql`${s.ubicaciones.departamento} is null and ${s.ubicaciones.ciudad} in ('Envigado','Itagüí')`);

  // Proyectos
  const proys = await db.insert(s.proyectos)
    .values(PROYECTOS.map(([nombre, ciudad, departamento, vis]) => ({ nombre, ciudad, departamento, etapa: vis ? "Proyecto VIS" : "No VIS" })))
    .returning();
  const proyPorCorto = new Map(proys.map((p) => [corto(p.nombre), p]));
  console.log(`✓ ${proys.length} proyectos`);

  // Ubicaciones
  const ubicVals: (typeof s.ubicaciones.$inferInsert)[] = [];
  for (const p of proys) {
    const c = corto(p.nombre);
    if (SIN_SALA.has(p.nombre)) continue;
    ubicVals.push({ nombre: `Sala de ventas ${c}`, tipo: "sala_ventas", proyectoId: p.id, ciudad: p.ciudad, departamento: p.departamento, direccion: direccionFicticia(), abierta: !CERRADAS.has(c) });
    if (CON_APTO.has(c)) {
      ubicVals.push({ nombre: `Apto modelo ${c} ${elegir(["302", "501", "704", "1103", "203"])}`, tipo: "apto_modelo", proyectoId: p.id, ciudad: p.ciudad, departamento: p.departamento, direccion: direccionFicticia(), abierta: true });
    }
  }
  for (const [nombre, ciudad, departamento, direccion] of BODEGAS) ubicVals.push({ nombre, tipo: "bodega", ciudad, departamento, direccion, abierta: true });
  const ubis = await db.insert(s.ubicaciones).values(ubicVals).returning();
  const [bodItagui] = await db.select().from(s.ubicaciones).where(like(s.ubicaciones.nombre, "Bodega Itagüí%"));
  const bodegas = [...ubis.filter((u) => u.tipo === "bodega"), ...(bodItagui ? [bodItagui] : [])];
  const bodegaDe = (depto: string | null) =>
    bodegas.find((b) => b.departamento === depto) ?? (depto === "Cundinamarca" || depto === "Valle del Cauca" ? bodegas.find((b) => b.ciudad === "Bogotá, D.C.") : bodegas[0])!;
  console.log(`✓ ${ubis.length} ubicaciones (${ubis.filter((u) => u.tipo === "bodega").length} bodegas nuevas)`);

  // Usuarios
  const hash = await bcrypt.hash(password, 10);
  const usrs = await db.insert(s.usuarios).values(PERSONAS.map((p) => ({ nombre: p.nombre, email: p.email, rol: p.rol, passwordHash: hash }))).onConflictDoNothing().returning();
  const asign: { usuarioId: number; ubicacionId: number }[] = [];
  for (const p of PERSONAS) {
    const u = usrs.find((x) => x.email === p.email);
    if (!u || !p.salas) continue;
    for (const c of p.salas) for (const ub of ubis.filter((x) => x.proyectoId === proyPorCorto.get(c)?.id)) asign.push({ usuarioId: u.id, ubicacionId: ub.id });
  }
  if (asign.length) await db.insert(s.usuarioUbicaciones).values(asign).onConflictDoNothing();
  console.log(`✓ ${usrs.length} usuarios demo · ${asign.length} asignaciones de salas`);
  const porRol = (r: RolDemo) => usrs.filter((u) => u.rol === r);
  const coordDe = (ubicacionId: number) => usrs.find((u) => asign.some((a) => a.usuarioId === u.id && a.ubicacionId === ubicacionId));
  const logistica = porRol("logistica")[0];
  const financiera = porRol("administrativo_financiero")[0];
  const mercadeo = porRol("mercadeo")[0];

  // Artículos
  type Nuevo = typeof s.articulos.$inferInsert & { _reg: string };
  const arts: Nuevo[] = [];
  for (const ub of ubis) {
    if (ub.tipo === "bodega") continue;
    const c = ub.nombre.replace(/^(Sala de ventas|Apto modelo) /, "").replace(/ \d+$/, "");
    const catalogo = ub.tipo === "sala_ventas" ? SALA : APTO;
    const n = ub.tipo === "sala_ventas" ? 9 + Math.floor(rnd() * 8) : 8 + Math.floor(rnd() * 6);
    const creador = coordDe(ub.id) ?? mercadeo;
    for (const [nombre, categoria, min, max] of muestra(catalogo, n)) {
      const dias = 20 + Math.floor(rnd() * 520);
      const verif = rnd() < 0.15 ? 95 + Math.floor(rnd() * 200) : Math.floor(rnd() * 80);
      arts.push({
        codigo: `TMP-${ub.id}-${arts.length}`,
        nombre: categoria === "Material publicitario" ? `${nombre} ${c}` : nombre,
        categoria, ubicacionId: ub.id, estado: estadoAzar(), valorCompra: entre(min, max),
        creadoPor: creador?.id, creadoEn: haceDias(dias), actualizadoEn: haceDias(Math.min(dias, verif)), verificadoEn: haceDias(Math.min(dias, verif)),
        _reg: creador?.nombre ?? "",
      });
    }
  }
  // Dotación disponible en bodegas (comprada o devuelta de salas anteriores)
  for (const b of bodegas) {
    for (const [nombre, categoria, min, max] of muestra([...SALA.filter((x) => x[1] !== "Material publicitario"), ...APTO], 10 + Math.floor(rnd() * 8))) {
      const dias = 60 + Math.floor(rnd() * 400);
      arts.push({
        codigo: `TMP-${b.id}-${arts.length}`, nombre, categoria, ubicacionId: b.id, estado: rnd() < 0.85 ? "bueno" : "regular",
        valorCompra: entre(min, max), creadoPor: logistica?.id, creadoEn: haceDias(dias), actualizadoEn: haceDias(dias - 30), verificadoEn: haceDias(Math.floor(rnd() * 120)),
        _reg: logistica?.nombre ?? "",
      });
    }
  }
  const insertados: (typeof s.articulos.$inferSelect)[] = [];
  for (let i = 0; i < arts.length; i += 200) {
    insertados.push(...(await db.insert(s.articulos).values(arts.slice(i, i + 200).map(({ _reg, ...a }) => { void _reg; return a; })).returning()));
  }
  await db.execute(sql`update articulos set codigo = 'CNL-' || lpad(id::text, 5, '0') where codigo like 'TMP-%'`);
  await db.insert(s.historial).values(insertados.map((a) => ({ articuloId: a.id, usuarioId: a.creadoPor, accion: "Registro", detalle: `Estado: ${a.estado}`, creadoEn: a.creadoEn })));
  console.log(`✓ ${insertados.length} artículos con su historial`);

  // Movimientos
  const movs: (typeof s.movimientos.$inferInsert)[] = [];
  const hist: (typeof s.historial.$inferInsert)[] = [];
  const nombreUb = (id: number) => [...ubis, ...bodegas].find((u) => u.id === id)?.nombre ?? "";

  // 1) Cierre de salas: la mitad de su dotación ya se trasladó a bodega (aprobado y aplicado)
  for (const ub of ubis.filter((u) => !u.abierta)) {
    const destino = bodegaDe(ub.departamento);
    for (const a of insertados.filter((x) => x.ubicacionId === ub.id && x.estado !== "danado").slice(0, 6)) {
      const f = haceDias(10 + Math.floor(rnd() * 40));
      movs.push({ articuloId: a.id, tipo: "traslado", origenId: ub.id, destinoId: destino.id, motivo: `Cierre de ${ub.nombre}`, estado: "aprobado", solicitadoPor: logistica.id, resueltoPor: logistica.id, creadoEn: f, resueltoEn: f });
      hist.push({ articuloId: a.id, usuarioId: logistica.id, accion: "Traslado", detalle: `A ${destino.nombre} · Cierre de ${ub.nombre}`, creadoEn: f });
      a.ubicacionId = destino.id;
    }
  }
  // 2) Solicitudes pendientes de coordinadores (traslados y bajas)
  const abiertas = ubis.filter((u) => u.abierta && u.tipo !== "bodega" && coordDe(u.id));
  for (const ub of muestra(abiertas, 7)) {
    const coord = coordDe(ub.id)!;
    const cand = insertados.filter((x) => x.ubicacionId === ub.id);
    const danado = cand.find((x) => x.estado === "danado");
    if (danado && rnd() < 0.6) {
      const MOTIVO_BAJA: Record<string, string[]> = {
        Mobiliario: ["Tapizado roto y manchado", "Estructura partida en montaje"],
        Tecnología: ["Pantalla rota", "No enciende; reparación más costosa que reponer"],
        Electrodomésticos: ["Falla eléctrica sin reparación posible", "No enciende; reparación más costosa que reponer"],
      };
      const motivo = elegir(MOTIVO_BAJA[danado.categoria] ?? ["Daño sin reparación posible", "Deterioro por uso"]);
      movs.push({ articuloId: danado.id, tipo: "baja", origenId: ub.id, motivo, estado: "pendiente", solicitadoPor: coord.id, creadoEn: haceDias(Math.floor(rnd() * 6)) });
      hist.push({ articuloId: danado.id, usuarioId: coord.id, accion: "Solicitud de baja", creadoEn: haceDias(1) });
    } else if (cand.length) {
      const a = elegir(cand.filter((x) => x.estado !== "danado")) ?? cand[0];
      const destino = elegir([bodegaDe(ub.departamento), ...ubis.filter((u) => u.abierta && u.departamento === ub.departamento && u.id !== ub.id)]);
      movs.push({ articuloId: a.id, tipo: "traslado", origenId: ub.id, destinoId: destino.id, motivo: elegir(["Cambio de dotación de la sala", "Apertura de nueva sala", "Reemplazo por renovación de imagen", "Sobra en esta sala"]), estado: "pendiente", solicitadoPor: coord.id, creadoEn: haceDias(Math.floor(rnd() * 6)) });
      hist.push({ articuloId: a.id, usuarioId: coord.id, accion: "Solicitud de traslado", detalle: `A ${nombreUb(destino.id)}`, creadoEn: haceDias(1) });
    }
  }
  // 3) Un traslado rechazado por financiera
  const r = elegir(insertados.filter((x) => abiertas.some((u) => u.id === x.ubicacionId)));
  if (r) {
    const coord = coordDe(r.ubicacionId)!;
    movs.push({ articuloId: r.id, tipo: "traslado", origenId: r.ubicacionId, destinoId: bodegaDe(null).id, motivo: "Liberar espacio", estado: "rechazado", solicitadoPor: coord.id, resueltoPor: financiera.id, creadoEn: haceDias(20), resueltoEn: haceDias(19) });
    hist.push({ articuloId: r.id, usuarioId: financiera.id, accion: "Solicitud de traslado rechazada", creadoEn: haceDias(19) });
  }
  if (movs.length) await db.insert(s.movimientos).values(movs);
  if (hist.length) await db.insert(s.historial).values(hist);
  for (const a of insertados.filter((x) => movs.some((m) => m.articuloId === x.id && m.estado === "aprobado"))) {
    await db.update(s.articulos).set({ ubicacionId: a.ubicacionId }).where(eq(s.articulos.id, a.id));
  }
  console.log(`✓ ${movs.length} movimientos (${movs.filter((m) => m.estado === "pendiente").length} pendientes)`);

  const [tot] = await db.select({ n: sql<number>`count(*)::int`, v: sql<number>`sum(valor_compra)::bigint` }).from(s.articulos);
  console.log(`Total en inventario: ${tot.n} artículos · $${Number(tot.v).toLocaleString("es-CO")}`);
}

main().then(() => process.exit(0)).catch((e) => { console.error(e.message ?? e); process.exit(1); });
