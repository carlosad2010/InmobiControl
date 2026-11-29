import { LoginForm } from "./form";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col md:flex-row">
      <section className="flex flex-col justify-between gap-8 p-8 text-white md:w-1/2 md:p-12" style={{ background: "#006272" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-conaltura.webp" alt="Conaltura" width={140} height={35} />
        <div className="max-w-md">
          <h1 className="text-3xl font-bold" style={{ color: "#fff" }}>
            Inventario de salas de ventas y apartamentos modelo
          </h1>
          <p className="mt-3 opacity-90">
            Qué hay en cada sala, en qué estado está, quién responde por ello y qué se puede reutilizar antes de comprar.
          </p>
        </div>
        <p className="text-xs opacity-70">Reto 19 · EstudIA</p>
      </section>
      <section className="flex flex-1 items-center justify-center p-8">
        <div className="w-full max-w-sm">
          <h2 className="mb-6 text-2xl font-bold">Ingresar</h2>
          <LoginForm />
        </div>
      </section>
    </main>
  );
}
