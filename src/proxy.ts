import { NextResponse, type NextRequest } from "next/server";
import { descifrar, NOMBRE_COOKIE } from "@/lib/jwt";

// Chequeo optimista: sin sesión válida se va al login. La autorización real ocurre en cada página y acción.
export async function proxy(req: NextRequest) {
  const sesion = await descifrar(req.cookies.get(NOMBRE_COOKIE)?.value);
  const enLogin = req.nextUrl.pathname === "/login";
  if (!sesion && !enLogin) return NextResponse.redirect(new URL("/login", req.url));
  if (sesion && enLogin) return NextResponse.redirect(new URL("/", req.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|logo-conaltura.webp).*)"],
};
