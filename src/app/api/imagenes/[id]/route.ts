import { eq } from "drizzle-orm";
import { db } from "@/db";
import { imagenes } from "@/db/schema";
import { usuarioActual } from "@/lib/dal";

export async function GET(_req: Request, ctx: RouteContext<"/api/imagenes/[id]">) {
  if (!(await usuarioActual())) return new Response("No autorizado", { status: 401 });
  const id = Number((await ctx.params).id);
  const [img] = await db.select().from(imagenes).where(eq(imagenes.id, id));
  if (!img) return new Response("No encontrada", { status: 404 });
  return new Response(Buffer.from(img.datos, "base64"), {
    headers: {
      "Content-Type": img.mime,
      // Cada foto nueva tiene un id nuevo, así que la respuesta nunca cambia
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
