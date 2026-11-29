import type { Metadata } from "next";
import { Work_Sans } from "next/font/google";
import "./globals.css";

const workSans = Work_Sans({ variable: "--font-work-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Inventario de salas · Conaltura",
  description: "Inventario de salas de ventas, apartamentos modelo y bodegas",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${workSans.variable} h-full antialiased`}>
      {/* suppressHydrationWarning: algunas extensiones del navegador agregan atributos al body */}
      <body className="min-h-full flex flex-col font-sans" suppressHydrationWarning>{children}</body>
    </html>
  );
}
