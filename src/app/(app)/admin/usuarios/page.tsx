import { asc } from "drizzle-orm";
import { db } from "@/db";
import { ubicaciones, usuarioUbicaciones, usuarios, type Rol } from "@/db/schema";
import { requerirRol } from "@/lib/dal";
import { CAPACIDADES, MATRIZ, requiereSala, ROLES, type Capacidad } from "@/lib/permisos";
import { crearUsuario, editarUsuario, eliminarUsuario } from "@/app/actions/admin";
import { BotonAccion } from "@/components/BotonAccion";
import { UsuarioForm } from "./usuario-form";

const ROLES_ORDEN = Object.keys(ROLES) as Rol[];

function Celda({ v }: { v: boolean | "propia" }) {
  if (v === "propia") return <span className="pill pill-regular">Su sala</span>;
  return v
    ? <span aria-label="Sí" style={{ color: "var(--leaf)", fontWeight: 700, fontSize: 18 }}>●</span>
    : <span aria-label="No" style={{ color: "var(--line)" }}>—</span>;
}

export default async function Usuarios() {
  const yo = await requerirRol("administrador");
  const lista = await db.select().from(usuarios).orderBy(asc(usuarios.nombre));
  // Todas las ubicaciones (salas, apartamentos y bodegas) se pueden asignar
  const ubis = await db
    .select({ id: ubicaciones.id, nombre: ubicaciones.nombre, tipo: ubicaciones.tipo, ciudad: ubicaciones.ciudad })
    .from(ubicaciones).orderBy(asc(ubicaciones.nombre));
  const asignaciones = await db.select().from(usuarioUbicaciones);
  const salasDe = (uid: number) => asignaciones.filter((a) => a.usuarioId === uid).map((a) => a.ubicacionId);
  const nombre = (id: number) => ubis.find((u) => u.id === id)?.nombre ?? `#${id}`;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="eyebrow">Administración</p>
        <h1 className="h-page">Usuarios y permisos</h1>
        <p className="lede mt-2">Los roles corresponden a los actores de la arquitectura. El servidor valida esta matriz en cada acción.</p>
      </div>

      <section className="tbl-box">
        <table className="tbl">
          <thead>
            <tr>
              <th>Permiso</th>
              {ROLES_ORDEN.map((r) => <th key={r} className="text-center">{ROLES[r]}</th>)}
            </tr>
          </thead>
          <tbody>
            {(Object.keys(CAPACIDADES) as Capacidad[]).map((c) => (
              <tr key={c}>
                <td className="font-medium">{CAPACIDADES[c]}</td>
                {ROLES_ORDEN.map((r) => <td key={r} className="text-center"><Celda v={MATRIZ[r][c]} /></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card-shadow" style={{ borderTop: "6px solid var(--brand)" }}>
        <h2 className="mb-4 text-xl">Crear usuario</h2>
        <UsuarioForm accion={crearUsuario} ubicaciones={ubis} textoBoton="Crear usuario" />
      </section>

      <div className="flex flex-col gap-3">
        <h2 className="text-xl">{lista.length} usuarios</h2>
        {lista.map((x) => (
          <details key={x.id} className="card">
            <summary className="flex cursor-pointer flex-wrap items-center gap-3">
              <b className="text-brand-ink">{x.nombre}</b>
              <span className="text-sm text-muted">{x.email}</span>
              <span className="pill pill-rol">{ROLES[x.rol]}</span>
              {requiereSala(x.rol) && (
                <span className="text-sm text-muted">
                  {salasDe(x.id).length ? salasDe(x.id).map(nombre).join(" · ") : <span style={{ color: "var(--bad)" }}>Sin salas asignadas</span>}
                </span>
              )}
              <span className={`pill ${x.activo ? "pill-activo" : "pill-inactivo"}`}>{x.activo ? "Activo" : "Inactivo"}</span>
              {x.id === yo.id && <span className="text-xs text-muted">(tú)</span>}
            </summary>
            <div className="mt-4 flex flex-col gap-4">
              <UsuarioForm
                accion={editarUsuario.bind(null, x.id)}
                ubicaciones={ubis}
                valores={{ nombre: x.nombre, email: x.email, rol: x.rol, ubicacionIds: salasDe(x.id), activo: x.activo }}
                textoBoton="Guardar cambios"
              />
              {x.id !== yo.id && (
                <BotonAccion accion={eliminarUsuario.bind(null, x.id)} confirmar="¿Eliminar este usuario? Si tiene registros a su nombre se desactivará." className="btn btn-sm btn-danger">
                  Eliminar usuario
                </BotonAccion>
              )}
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
