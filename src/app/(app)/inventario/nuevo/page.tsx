import Link from "next/link";
import { redirect } from "next/navigation";
import { tiene, tieneEn } from "@/lib/permisos";
import { requerirUsuario } from "@/lib/dal";
import { ubicacionesVisibles } from "@/lib/consultas";
import { ArticuloForm } from "@/components/ArticuloForm";
import { crearArticulo } from "@/app/actions/articulos";

export default async function NuevoArticulo() {
  const u = await requerirUsuario();
  if (!tiene(u.rol, "registrarArticulo")) redirect("/inventario");
  const ubis = (await ubicacionesVisibles(u)).filter((x) => (x.abierta || x.tipo === "bodega") && tieneEn(u, "registrarArticulo", x.id));
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/inventario" className="text-sm text-brand">← Inventario</Link>
        <h1 className="h-page mt-1">Registrar artículo</h1>
        <p className="lede">Toma la foto con la cámara del celular o del computador como referencia de su estado. El código CNL se asigna al guardar.</p>
      </div>
      {ubis.length === 0 ? (
        <p className="card">No tienes ubicaciones disponibles. Pide al administrador que te asigne una sala.</p>
      ) : (
        <div className="card-shadow">
          <ArticuloForm accion={crearArticulo} ubicaciones={ubis.map(({ id, nombre }) => ({ id, nombre }))} textoBoton="Guardar artículo" />
        </div>
      )}
    </div>
  );
}
