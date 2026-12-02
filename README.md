# Inventario de salas · Conaltura

**MVP del reto 19 de EstudIA.** Es un inventario centralizado de las salas de ventas, los apartamentos modelo y las bodegas de Conaltura. Con él se sabe qué hay en cada espacio, en qué estado está, quién responde por ello y qué se puede reutilizar antes de comprar.

**Demo en línea:** [https://inmobi-control.vercel.app/](https://inmobi-control.vercel.app/)

![Resumen del inventario](docs/pantallazos/02-resumen.jpg)

**Stack:** Next.js 16 (App Router, Server Actions) · Neon Postgres · Drizzle ORM · sesión con JWT en cookie (jose + bcrypt) · Tailwind 4. Desplegado en Vercel.

> ¿Vas a seguir el desarrollo con Claude Code? Empieza por [SPEC.md](SPEC.md). Tiene el contexto del reto, las decisiones tomadas, las trampas conocidas y el backlog.

---

## Recorrido por la aplicación

### Ingreso

Cada persona entra con su correo y contraseña. El administrador crea las cuentas y asigna el rol.

![Pantalla de ingreso](docs/pantallazos/01-login.jpg)

### Resumen

Cada usuario ve sus propios indicadores:

- artículos activos;
- valor registrado (solo los roles con acceso a la valorización);
- artículos **disponibles para reutilizar** (en bodegas o salas cerradas);
- solicitudes pendientes;
- artículos dañados.

Debajo aparecen los artículos de mayor valor que se pueden reutilizar y los que requieren atención: dañados o sin verificar hace más de 90 días.

### Inventario

Tabla de todos los artículos con búsqueda por nombre o código y filtros por ubicación, categoría y estado. El coordinador de sala solo ve las ubicaciones a su cargo.

![Listado del inventario](docs/pantallazos/03-inventario.jpg)

### Registrar un artículo con foto

La foto se toma **con la cámara del celular o del computador dentro de la misma app** (o se sube un archivo) y se comprime antes de enviarla. El código `CNL-00000` se asigna al guardar. Cada artículo tiene su ficha con edición, reporte de estado, traslado o baja e historial completo.

![Registro de artículo con foto](docs/pantallazos/04-registrar-articulo.jpg)

### Valorización del inventario

Los filtros se pueden combinar:

- todo el inventario, o solo bodegas, salas de ventas o apartamentos modelo;
- una bodega o sala específica;
- una o varias categorías;
- excluir los artículos dañados.

Muestra el valor total, la cantidad de artículos, el promedio y el valor reutilizable. Se puede **descargar en CSV** para Excel.

![Filtros e indicadores de valorización](docs/pantallazos/05-valorizacion-filtros.jpg)

La distribución por categoría, ubicación y estado ayuda a ver dónde está concentrado el valor. Más abajo hay una tabla cruzada de ubicación × categoría con totales.

![Distribución del valor](docs/pantallazos/06-valorizacion-distribucion.jpg)

### Traslados y aprobaciones

El flujo de un traslado o una baja:

1. El coordinador de sala solicita el traslado o la baja.
2. El área administrativa y financiera lo aprueba o lo rechaza.
3. Al aprobarse, el inventario se actualiza solo y queda registrado quién lo aprobó.

Logística hace los traslados directamente, sin pasar por aprobación.

![Bandeja de aprobaciones](docs/pantallazos/11-aprobaciones.jpg)

### Ubicaciones con mapa

Cada sala, apartamento modelo o bodega muestra:

- su proyecto, con la indicación de si es VIS;
- su dirección y un mapa de Google Maps embebido;
- su cantidad de artículos y su valor.

Se pueden filtrar por tipo y por departamento.

![Ubicaciones con mapa](docs/pantallazos/07-ubicaciones-mapa.jpg)

Al crear una ubicación, se elige **Departamento y luego Municipio** en listas en cascada con la división oficial DIVIPOLA del DANE. Se puede verificar la dirección en Google Maps antes de guardar.

![Nueva ubicación con departamento y municipio](docs/pantallazos/08-nueva-ubicacion.jpg)

### Usuarios y permisos

La pantalla de usuarios muestra la matriz de permisos de los seis roles, que son los mismos actores de la arquitectura inicial.

![Matriz de permisos](docs/pantallazos/09-matriz-permisos.jpg)

Un coordinador puede tener **varias salas a cargo**. Se asignan con casillas agrupadas por tipo y con un buscador por nombre o ciudad.

![Usuario con varias salas asignadas](docs/pantallazos/10-usuario-varias-salas.jpg)

> Los pantallazos usan los datos de demostración. Los proyectos son los publicados en conaltura.com. Las personas, direcciones, artículos y valores son ficticios.

---

## Roles y permisos

"Su sala" significa solo las ubicaciones asignadas al usuario.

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

La matriz vive en `src/lib/permisos.ts` (`MATRIZ`). El servidor la valida en cada acción (`src/app/actions/*`), no solo en la interfaz.

## Funciones

- **Inventario:** registro con foto tomada dentro de la app (o subida desde archivo), edición e historial por artículo.
- **Reporte de estado:** el equipo comercial reporta daños con foto de evidencia, sin poder editar el resto de la ficha.
- **Traslados y bajas:** Logística traslada directamente. El resto queda pendiente de aprobación del área administrativa y financiera.
- **Ubicaciones:** proyecto, y departamento y municipio en listas en cascada (DIVIPOLA, `src/data/divipola.json`). Dirección con mapa embebido y enlace a Google Maps.
- **Varias salas por usuario:** tabla `usuario_ubicaciones`, asignadas con casillas.
- **Valorización:** por tipo, ubicación y categoría, combinables, con tabla cruzada y exporte CSV.
- **Estilo:** colores, tipografía (Work Sans) y componentes tomados de conaltura.com.

## Puesta en marcha

1. Crea un proyecto en [Neon](https://neon.tech) y copia la cadena de conexión *pooled*.
2. Copia `.env.example` a `.env.local` y completa:

   | Variable | Para qué |
   |---|---|
   | `DATABASE_URL` | Conexión a Neon |
   | `SESSION_SECRET` | 32 caracteres o más |
   | `ADMIN_NOMBRE`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Administrador inicial |
   | `DEMO_PASSWORD` | Solo si vas a cargar los datos demo |

3. Instala, crea las tablas y arranca:

   ```bash
   npm install
   npm run db:push    # crea el esquema en Neon
   npm run db:seed    # administrador inicial y 3 ubicaciones de ejemplo
   npm run db:demo    # opcional: datos de demostración
   npm run dev        # o: npx next dev -p 3100 si el puerto 3000 está ocupado
   ```

4. Abre la app, ingresa con el administrador y crea los demás usuarios en **Usuarios**.

## Datos de demostración

`npm run db:demo` carga datos de prueba de todo el modelo:

| Datos | Contenido |
|---|---|
| Proyectos | Los 37 publicados en conaltura.com/proyectos, con su municipio y si son VIS |
| Ubicaciones | 52 salas de ventas y apartamentos modelo (4 salas cerradas) y 3 bodegas regionales |
| Usuarios | 9 `@demo.conaltura.local`, uno por rol; los coordinadores tienen de 4 a 6 ubicaciones a cargo |
| Artículos | ~630 con valores en COP e historial |
| Movimientos | Traslados aprobados por cierre de sala, solicitudes pendientes y un rechazo |

Todos los usuarios demo comparten la contraseña `DEMO_PASSWORD`. El script no borra datos y no hace nada si ya se cargó.

## Migraciones

`npm run db:push` sincroniza el esquema. Los cambios que mueven datos se hacen con scripts idempotentes, que se corren antes del push:

- `scripts/migrar-roles.ts`: renombró `auxiliar_sala` a `coordinador_sala` y `bodeguero` a `logistica`, conservando los usuarios.
- `scripts/migrar-salas-multiples.ts`: copió `usuarios.ubicacion_id` a `usuario_ubicaciones` antes de eliminar la columna.

## Estructura

```
src/
  proxy.ts                redirección a /login sin sesión
  db/schema.ts            proyectos, ubicaciones, usuarios, usuario_ubicaciones, articulos, movimientos, historial, imagenes
  data/divipola.json      departamentos y municipios de Colombia (DANE, vía datos.gov.co)
  lib/permisos.ts         roles, matriz de permisos y utilidades de Google Maps
  lib/dal.ts              usuario de la sesión y verificación de permisos
  lib/valorizacion.ts     filtros y agregados de la valorización
  app/actions/            server actions (auth, articulos, movimientos, admin)
  app/(app)/              resumen, inventario, valorizacion, traslados, aprobaciones, ubicaciones, admin/usuarios
  app/api/imagenes/[id]   fotos (solo con sesión)
  app/api/valorizacion    exporte CSV
  components/             FotoCampo (cámara en la app), ArticuloForm, ReporteEstadoForm, MovimientoForm, SelectorMunicipio, BotonAccion
scripts/                  seed, seed-demo y migraciones
docs/pantallazos/         capturas usadas en este README
```

## Fotos

El navegador reduce la foto a 1280 px en JPEG antes de enviarla, y la foto se guarda en la tabla `imagenes` de Neon. Para el MVP es suficiente. En producción conviene moverlas a Vercel Blob o S3 y guardar solo la URL.

## Despliegue en Vercel

La demo está publicada en [https://inmobi-control.vercel.app/](https://inmobi-control.vercel.app/). Para desplegar tu propia copia:

1. Importa el repositorio.
2. Agrega `DATABASE_URL` y `SESSION_SECRET` en *Environment Variables*.
3. Despliega.

También puedes conectar Neon desde el Marketplace de Vercel para que cree `DATABASE_URL` automáticamente. En producción la cámara dentro de la app requiere HTTPS, y Vercel ya lo incluye.
