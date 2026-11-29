import Link from "next/link";
import { requerirUsuario } from "@/lib/dal";
import { puede, ROLES } from "@/lib/permisos";
import { salir } from "@/app/actions/auth";
import { Nav } from "./nav";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const u = await requerirUsuario();
  const enlaces = [
    { href: "/", label: "Resumen" },
    { href: "/inventario", label: "Inventario" },
    ...(puede.verValorizacion(u.rol) ? [{ href: "/valorizacion", label: "Valorización" }] : []),
    { href: "/traslados", label: "Traslados" },
    ...(puede.aprobarAlgo(u.rol) ? [{ href: "/aprobaciones", label: "Aprobaciones" }] : []),
    { href: "/ubicaciones", label: "Ubicaciones" },
    ...(puede.gestionarUsuarios(u.rol) ? [{ href: "/admin/usuarios", label: "Usuarios" }] : []),
  ];

  return (
    <>
      <header className="sticky top-0 z-10 text-white" style={{ background: "var(--brand)", borderBottom: "4px solid var(--leaf)" }}>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-3 px-4 py-3">
          <Link href="/" aria-label="Inicio" className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-conaltura.webp" alt="Conaltura" width={128} height={32} />
          </Link>
          <Nav enlaces={enlaces} />
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="text-right leading-tight">
              <b className="block">{u.nombre}</b>
              <span className="text-xs" style={{ color: "var(--leaf-light)" }}>{ROLES[u.rol]}</span>
            </span>
            <form action={salir}>
              <button className="btn btn-sm" style={{ background: "transparent", borderColor: "#fff" }}>Salir</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10">{children}</main>
      <footer className="mt-8 text-sm text-white" style={{ background: "var(--brand)" }}>
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-2 px-4 py-5">
          <span>Conaltura · Inventario de salas de ventas y apartamentos modelo</span>
          <span style={{ color: "var(--leaf-light)" }}>Construyendo confianza</span>
        </div>
        <div style={{ height: 6, background: "var(--leaf)" }} />
      </footer>
    </>
  );
}
