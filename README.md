# Inventario de salas · Conaltura

MVP del reto 19 de EstudIA: inventario centralizado de las salas de ventas, los apartamentos modelo y las bodegas, con responsables, fotos, traslados aprobados e historial por artículo.

**Stack:** Next.js 16 (App Router, Server Actions) · Neon Postgres · Drizzle ORM · sesión con JWT en cookie (jose + bcrypt) · Tailwind 4. Se despliega en Vercel.

## Roles y permisos

Los roles corresponden a los actores de la arquitectura inicial. "Su sala" = solo la sala asignada al usuario.

| Permiso | Admin | Coordinador de sala | Logística | Mercadeo | Administrativa y financiera | Comercial |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| Ver inventario | ✓ | Su sala | ✓ | ✓ | ✓ | ✓ |
| Registrar artículos | ✓ | Su sala | ✓ | ✓ | — | — |
| Editar artículos y fotos | ✓ | Su sala | ✓ | ✓ | ✓ | — |
| Reportar estado o daño | ✓ | Su sala | ✓ | ✓ | ✓ | ✓ |
| Solicitar traslado o baja | ✓ | Su sala | ✓ | ✓ | ✓ | — |
| Trasladar sin aprobación | ✓ | — | ✓ | — | — | — |
| Aprobar traslados y bajas | ✓ | — | — | — | ✓ | — |
| Ver valorización | ✓ | — | — | ✓ | ✓ | — |
| Eliminar registros | ✓ | — | — | — | — | — |
| Gestionar usuarios y ubicaciones | ✓ | — | — | — | — | — |

La matriz vive en `src/lib/permisos.ts` (`MATRIZ`), se muestra en **Usuarios** y el servidor la valida en cada acción (`src/app/actions/*`), no solo en la interfaz.

## Funciones

- **Inventario:** registro con foto tomada con la cámara dentro de la app (o subida desde archivo), edición, historial por artículo.
- **Reporte de estado:** el equipo comercial reporta daños con foto de evidencia sin poder editar el resto de la ficha.
- **Traslados y bajas:** directos para Logística; el resto queda pendiente de aprobación de Administrativa y financiera.
- **Ubicaciones:** proyecto, departamento y municipio en listas en cascada (DIVIPOLA oficial del DANE, `src/data/divipola.json`), dirección con mapa embebido y enlace a Google Maps.
- **Usuarios con varias salas:** un coordinador puede tener a cargo varias salas, apartamentos modelo o bodegas (tabla `usuario_ubicaciones`), asignadas con casillas.
- **Valorización:** total del inventario, por tipo (bodegas, salas, apartamentos modelo), por ubicación y por categoría, combinables, con tabla cruzada y exporte CSV.
- **Estilo:** colores, tipografía (Work Sans) y componentes tomados de conaltura.com.

## Migraciones

`npm run db:push` sincroniza el esquema. Los cambios que mueven datos se hacen con scripts idempotentes:

- `scripts/migrar-roles.ts`: renombró `auxiliar_sala → coordinador_sala` y `bodeguero → logistica` conservando los usuarios.
- `scripts/migrar-salas-multiples.ts`: copió `usuarios.ubicacion_id` a `usuario_ubicaciones` antes de eliminar la columna.

## Datos de demostración

`npm run db:demo` carga datos de prueba de todo el modelo (requiere `DEMO_PASSWORD` en `.env.local`, compartida por los usuarios demo):

- Los 37 proyectos publicados en conaltura.com/proyectos con su municipio y si son VIS.
- 52 salas de ventas y apartamentos modelo (4 salas cerradas) y 3 bodegas regionales.
- 9 usuarios `@demo.conaltura.local`, uno por rol, con coordinadores a cargo de 4 a 6 ubicaciones.
- ~630 artículos con valores en COP, historial, traslados aprobados por cierre de sala, solicitudes pendientes y un rechazo.

Personas, direcciones, artículos y valores son ficticios. El script no borra datos y no hace nada si ya se cargó.

## Puesta en marcha

1. Crea un proyecto en [Neon](https://neon.tech) y copia la cadena de conexión *pooled*.
2. Copia `.env.example` a `.env.local` y completa `DATABASE_URL`, `SESSION_SECRET` (32+ caracteres) y los datos del administrador inicial (`ADMIN_EMAIL`, `ADMIN_PASSWORD`).
3. Instala y crea las tablas:

   ```bash
   npm install
   npm run db:push    # crea el esquema en Neon
   npm run db:seed    # crea el administrador inicial y 3 ubicaciones de ejemplo
   npm run dev
   ```

4. Abre http://localhost:3000, ingresa con el administrador y crea los demás usuarios en **Usuarios**.

## Estructura

```
src/
  db/schema.ts            tablas: proyectos, ubicaciones, usuarios, usuario_ubicaciones, articulos, movimientos, historial, imagenes
  data/divipola.json      departamentos y municipios de Colombia (DANE, vía datos.gov.co)
  lib/permisos.ts         reglas de negocio por rol
  lib/dal.ts              usuario de la sesión y verificación de permisos
  app/actions/            server actions (auth, articulos, movimientos, admin)
  app/(app)/              páginas con sesión: resumen, inventario, valorizacion, traslados, aprobaciones, ubicaciones, admin/usuarios
  app/api/imagenes/[id]   sirve las fotos (solo con sesión)
  components/             FotoCampo (cámara en la app), ArticuloForm, ReporteEstadoForm, MovimientoForm, BotonAccion
scripts/seed.ts           administrador inicial
scripts/seed-demo.ts      datos de demostración (npm run db:demo)
```

## Fotos

El navegador reduce la foto a 1280 px en JPEG antes de enviarla, y se guarda en la tabla `imagenes` de Neon. Para el MVP basta; en producción conviene moverlas a Vercel Blob o S3 y guardar solo la URL.

## Despliegue en Vercel

Importa el repositorio, agrega `DATABASE_URL` y `SESSION_SECRET` en *Environment Variables* y despliega. También puedes conectar Neon desde el Marketplace de Vercel para que cree `DATABASE_URL` por ti.
