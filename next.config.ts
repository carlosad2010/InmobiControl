import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // MVP: renderizado dinámico clásico (sesión por cookie en cada página).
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
