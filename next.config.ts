import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // MVP: renderizado dinámico clásico (sesión por cookie en cada página).
  // Sin el indicador flotante de desarrollo, para que no aparezca en demos y capturas.
  devIndicators: false,
  experimental: {
    serverActions: { bodySizeLimit: "4mb" }, // fotos ya comprimidas en el navegador
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
