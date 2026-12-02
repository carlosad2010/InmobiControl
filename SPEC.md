# SPEC · Inventario de salas de ventas y apartamentos modelo (Conaltura)

> Documento de traspaso para continuar el desarrollo con Claude Code en VS Code.
> Resume el reto, las decisiones tomadas, lo construido, cómo está verificado y lo que falta.
> Última actualización: 2026-12-01 · Rama: `main` (antes `mvp-inventario`) · Remoto: `github.com/carlosad2010/InmobiControl`.

---

## 1. Contexto y objetivo

**Reto 19 · EstudIA (Programación, capa 2, nivel básico)** propuesto por **Conaltura Construcción y Vivienda S.A.S.**, constructora colombiana con más de 36 años.

**Problema:** no existe una herramienta centralizada para inventariar los elementos de las salas de ventas y los apartamentos modelo (mobiliario, decoración, electrodomésticos, tecnología, material publicitario). No se sabe con certeza:

- qué artículos hay en cada sala,
- en qué estado están,
- quién responde por ellos.

Tampoco hay un proceso formal para aprobar el inventario ni para registrar traslados entre proyectos o hacia bodegas. Hoy se gestiona a mano (Excel, papel o correo), sin fotos ni histórico.

**Por qué importa:** las salas son una inversión alta y la cara de la empresa frente al cliente. Sin control se pierden o deterioran elementos y se compra lo que ya existe en otra sala. Se busca reducir costos de dotación, asignar responsables y decidir mejor al **abrir o cerrar salas**, que son los momentos críticos.

**Actores del negocio**, que en el sistema son los roles:

- Coordinador de sala
- Equipo comercial
- Mercadeo
- Administrativa y financiera (incluye compras)
- Logística (montajes, desmontajes, traslados)

**Objetivo del MVP:** una aplicación web, móvil primero, que cubra este flujo:

1. Registrar artículos con foto.
2. Asignar responsables por sala.
3. Trasladar o dar de baja con aprobación.
4. Ver qué se puede reutilizar.
5. Valorizar el inventario.

---

## 2. Stack y decisiones de arquitectura

| Capa | Tecnología | Nota |
|---|---|---|
| Framework | **Next.js 16.4** (App Router, Server Actions, Turbopack) | `cacheComponents` **desactivado** a propósito (renderizado dinámico clásico con sesión por cookie). En Next 16 el middleware se llama **`proxy.ts`**. Leer `node_modules/next/dist/docs/` antes de usar APIs nuevas (ver `AGENTS.md`). |
| UI | React 19.3 + Tailwind 4 | Componentes propios en `globals.css` (`.btn`, `.card`, `.panel-brand`, `.tbl`, `.pill`…). |
| Base de datos | **Neon Postgres** con `@neondatabase/serverless` (driver HTTP) | **No usar Supabase** (decisión del usuario). |
| ORM | **Drizzle ORM** 0.45 + drizzle-kit 0.31 | `db` es un Proxy perezoso: `next build` no necesita `DATABASE_URL`. |
| Autenticación | Propia: bcryptjs + JWT HS256 (jose) en cookie httpOnly, 8 h | Sin librerías de auth externas. |
| Validación | zod 4 | |
| Fotos | Comprimidas en el navegador (JPEG, máx. 1280 px) y guardadas **en Neon** (tabla `imagenes`, base64) | Para producción conviene migrar a Vercel Blob o S3. |
| Despliegue previsto | Vercel | Código en GitHub (`InmobiControl`); aún no desplegado. |

**Patrón de autorización:**

- `src/proxy.ts` hace un chequeo optimista: sin sesión, redirige a `/login`.
- La autorización real ocurre en cada página (`requerirUsuario` / `requerirRol`) y en cada Server Action (`exigir`), contra la matriz de `src/lib/permisos.ts`.

---

## 3. Identidad visual (tomada de conaltura.com)

- **Color principal:** teal `#006272`. Oscuros `#125160` y `#17383C`.
- **Acentos:** verde lima `#84BD00` (franja del header y footer, botón sobre panel teal) y verde claro `#61CE70` (enlaces del menú). Coral `#FF7043` solo puntual.
- **Texto y fondo:** texto `#3E3E3E`, fondo blanco. **Solo tema claro**, igual que el sitio.
- **Tipografía:** **Work Sans** (next/font). Títulos teal en 700.
- **Componentes:**
  - Botón principal teal sólido con radio de 8px.
  - Chips/filtros con borde teal de 0.8px y radio de 8px.
  - Paneles teal (`.panel-brand`) y bloques grises (`.band`) con radio de 20px.
  - Tarjetas con sombra suave (`.card-shadow`).
- **Logo:** `public/logo-conaltura.webp`, en blanco, para usar sobre teal.
- **Cuidado:** dentro de `.panel-brand` las etiquetas `.field` son blancas. No metas formularios de fondo blanco dentro de un `.panel-brand`, porque las etiquetas quedan invisibles. Usa `.card-shadow` con `borderTop` teal.

---

## 4. Modelo de datos (`src/db/schema.ts`)

| Tabla | Campos clave | Notas |
|---|---|---|
| `proyectos` | nombre, departamento, ciudad, etapa | `etapa` = "Proyecto VIS" / "No VIS". |
| `ubicaciones` | nombre, tipo (`sala_ventas`, `apto_modelo`, `bodega`), proyecto_id?, departamento, ciudad (municipio), direccion?, abierta | Las bodegas son ubicaciones. "Reutilizable" = está en una bodega o en una sala cerrada, y no está dañado. |
| `usuarios` | nombre, email (único), password_hash, rol, activo | Ya **no** tiene `ubicacion_id`. |
| `usuario_ubicaciones` | usuario_id, ubicacion_id (PK compuesta, `ON DELETE CASCADE`) | Un coordinador puede tener **varias** salas o bodegas. |
| `articulos` | codigo `CNL-00001` (único), nombre, categoria, descripcion, ubicacion_id, estado (`bueno`, `regular`, `danado`, `baja`), valor_compra (COP), imagen_id?, verificado_en, creado_por | El código se asigna después del insert (insert con `TMP-…` y luego update). La ubicación **solo cambia mediante un traslado**. |
| `movimientos` | articulo_id, tipo (`traslado`, `baja`, `ingreso`), origen_id, destino_id?, motivo, estado (`pendiente`, `aprobado`, `rechazado`), solicitado_por, resuelto_por | Máximo una solicitud pendiente por artículo. |
| `historial` | articulo_id, accion, detalle, usuario_id, creado_en | Auditoría de cada registro, edición, reporte, traslado y baja. |
| `imagenes` | mime, datos (base64) | Se sirve por `GET /api/imagenes/[id]` (requiere sesión, caché `immutable`). |

**Enum `rol`:**

```
administrador, coordinador_sala, logistica, mercadeo, administrativo_financiero, comercial
```

El orden importa: coincide con Postgres.

**Categorías:**

```
Mobiliario, Decoración, Electrodomésticos, Tecnología, Material publicitario, Otros
```

**Departamento y municipio:** vienen de `src/data/divipola.json`, la lista oficial DIVIPOLA del DANE descargada de datos.gov.co (33 departamentos, 1.122 municipios). Los nombres son oficiales: por ejemplo "Santiago de Cali", "Cartagena de Indias" y "Bogotá, D.C.". El servidor valida que el municipio pertenezca al departamento.

---

## 5. Roles y matriz de permisos (`src/lib/permisos.ts` → `MATRIZ`)

`"propia"` = solo en las ubicaciones asignadas al usuario (`usuario_ubicaciones`).

| Capacidad | Admin | Coordinador de sala | Logística | Mercadeo | Adm. y financiera | Comercial |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| Ver inventario | ✓ | propia | ✓ | ✓ | ✓ | ✓ |
| Registrar artículos | ✓ | propia | ✓ | ✓ | — | — |
| Editar artículos y fotos | ✓ | propia | ✓ | ✓ | ✓ | — |
| Reportar estado o daño | ✓ | propia | ✓ | ✓ | ✓ | ✓ |
| Solicitar traslado o baja | ✓ | propia | ✓ | ✓ | ✓ | — |
| Trasladar sin aprobación | ✓ | — | ✓ | — | — | — |
| Aprobar traslados | ✓ | — | — | — | ✓ | — |
| Aprobar bajas | ✓ | — | — | — | ✓ | — |
| Ver valorización | ✓ | — | — | ✓ | ✓ | — |
| Eliminar registros | ✓ | — | — | — | — | — |
| Gestionar usuarios | ✓ | — | — | — | — | — |
| Gestionar salas y bodegas | ✓ | — | — | — | — | — |

**Funciones auxiliares:**

- `tiene(rol, capacidad)`: dice si tiene el permiso en alguna ubicación.
- `tieneEn(usuario, capacidad, ubicacionId)`: dice si lo tiene en una ubicación concreta.
- `requiereSala(rol)`: dice si el rol necesita salas asignadas.
- `puede.*`: atajos para permisos globales.

**Regla:** toda nueva acción del servidor debe validar con `exigir(...)` y `tieneEn(...)`. Ocultar el botón no basta.

**Reglas de negocio implementadas:**

- **Administradores:**
  - Debe quedar siempre al menos un administrador activo.
  - Nadie puede desactivarse ni eliminarse a sí mismo.
- **Usuarios:**
  - Si un usuario tiene registros a su nombre, al eliminarlo se **desactiva** en vez de borrarse, para conservar la trazabilidad.
  - Un coordinador necesita al menos una sala asignada.
  - Al editar, el usuario y sus salas se guardan juntos en `db.batch`, que es transaccional.
- **Traslados y bajas:**
  - Un traslado pendiente se **rechaza automáticamente** al aprobarlo si el artículo ya no está en el origen.
  - Una baja exige motivo. Un artículo dado de baja no se edita ni se mueve.
- **Ubicaciones:** solo se puede eliminar una ubicación sin artículos y sin traslados. Si no, hay que cerrarla.
- **Equipo comercial:** solo ve el formulario "Reportar estado o daño" (estado, nota y foto de evidencia) y no puede editar la ficha.

---

## 6. Pantallas (`src/app/(app)/…`)

| Ruta | Qué hace | Quién |
|---|---|---|
| `/login` | Ingreso con correo y contraseña | Público |
| `/` | Resumen: KPIs, disponible para reutilizar, requieren atención (dañados o sin verificar hace más de 90 días) | Todos; el valor $ solo con valorización |
| `/inventario` | Tabla con filtros (texto, ubicación, categoría, estado) | Según matriz |
| `/inventario/nuevo` | Registro con **foto tomada dentro de la app** (`getUserMedia`, cámara trasera) o subida | Quien puede registrar |
| `/inventario/[id]` | Ficha: edición y foto, reporte de estado, traslado o baja, historial, eliminar (solo admin) | Según matriz |
| `/traslados` | Nueva solicitud e histórico de movimientos | Todos ven; solicitar según matriz |
| `/aprobaciones` | Bandeja para aprobar o rechazar | Admin y Adm. y financiera |
| `/valorizacion` | Filtros **combinables**: tipo (bodegas, salas, apartamentos), ubicación y categorías (varias), excluir dañados. KPIs, barras por categoría, ubicación y estado, tabla cruzada ubicación × categoría, **CSV** (`/api/valorizacion`) | Admin, Mercadeo, Adm. y financiera |
| `/ubicaciones` | Tarjetas con proyecto, dirección, **mapa de Google Maps embebido** y enlace. Filtro por tipo y departamento. El admin crea y edita (Departamento → Municipio en cascada, proyecto opcional), cierra y elimina | Todos ven; admin gestiona |
| `/admin/usuarios` | Matriz de permisos visible, crear y editar usuarios con **casillas de varias salas** (agrupadas por tipo, con buscador) | Admin |

**Componentes clave (`src/components`):**

- `FotoCampo`: cámara dentro de la app y subida de archivo, con compresión. Envía `imagen` y `quitarImagen`.
- `ArticuloForm`: formulario de artículo.
- `ReporteEstadoForm`: reporte de estado o daño.
- `MovimientoForm`: traslados y bajas.
- `SelectorMunicipio`: listas Departamento → Municipio.
- `BotonAccion`: confirmación en la misma página y muestra el `{ error }` que devuelve la acción.

---

## 7. Convenciones y trampas conocidas

- **Errores de Server Actions:** en producción Next oculta el mensaje de los errores lanzados. Las acciones que se llaman desde botones **devuelven `{ error }` o `{ ok }`** (tipo `EstadoForm`) en vez de lanzar. Los formularios usan `useActionState`.
- **`redirect()` dentro de try/catch:** guarda el id y llama `redirect` fuera del `try`, como en `crearArticulo`. `BotonAccion` deja pasar `NEXT_REDIRECT`.
- **Migraciones:**
  - `npm run db:push` sirve para cambios aditivos.
  - Para renombrar valores de enum o mover datos, usa un **script idempotente** en `scripts/` antes del push, para no perder datos. Ejemplos: `migrar-roles.ts` y `migrar-salas-multiples.ts`.
  - El patrón seguro es: agregar lo nuevo → copiar los datos → quitar lo viejo del esquema → push.
- **Windows:** al terminar los scripts `tsx` aparece `Assertion failed: !(handle->flags & UV_HANDLE_CLOSING)`. Es un fallo conocido de Node al cerrar el proceso y no afecta.
- **Puerto:** en este equipo el 3000 estaba ocupado. El servidor de desarrollo se usó con `npx next dev -p 3100`.
- **Hidratación:** el `<body>` lleva `suppressHydrationWarning` porque una extensión del navegador agrega atributos.
- **Lint estricto (React Compiler):** no declares componentes dentro del render y no llames `Date.now()` en el render. Usa `sql\`now() - interval '90 days'\`` en las consultas.
- **Idioma:** la interfaz, los mensajes y los comentarios van en **español (Colombia)**. Fechas en `America/Bogota`, moneda con `toLocaleString("es-CO")`.
- **Indicadores con lista limitada:** si una lista se corta con `limit(n)`, el número del indicador debe salir de un `count(*)` aparte, no del largo de la lista. Ese error ya pasó una vez en el Resumen.
- **Indicador de desarrollo:** `devIndicators: false` en `next.config.ts`, para que el aviso "Compiling" no salga en demos ni capturas.
- **Capturas del README:** están en `docs/pantallazos/`. Si cambias una pantalla, vuelve a tomar su captura con los datos demo.

---

## 8. Puesta en marcha

1. Variables en `.env.local` (no se versiona; la plantilla es `.env.example`):

   | Variable | Para qué |
   |---|---|
   | `DATABASE_URL` | Conexión *pooled* de Neon |
   | `SESSION_SECRET` | 32 caracteres o más |
   | `ADMIN_NOMBRE`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Administrador inicial |
   | `DEMO_PASSWORD` | Contraseña compartida de los usuarios demo |

2. Comandos:

   ```bash
   npm install
   npm run db:push   # crea o sincroniza el esquema en Neon
   npm run db:seed   # administrador inicial + 3 ubicaciones "(ejemplo)"
   npm run db:demo   # datos de demostración (idempotente, no borra nada)
   npx next dev -p 3100
   ```

**Estado actual de la base en Neon (ya cargada):**

| Dato | Cantidad |
|---|---|
| Proyectos | 37 (los publicados en conaltura.com/proyectos) |
| Ubicaciones | 56 (37 salas de ventas, 15 apartamentos modelo, 4 bodegas; 4 salas cerradas) |
| Usuarios | 10: el administrador y 9 usuarios demo `@demo.conaltura.local` |
| Coordinadores | 5, cada uno con 4 a 6 ubicaciones |
| Artículos | ~635, por unos $1.474 millones |
| Movimientos | 32 (7 pendientes, 1 rechazado) |

Usuarios demo, uno o más por rol (contraseña `DEMO_PASSWORD`):

- **Coordinadores de sala:** laura.gomez, andres.perez, camila.rios, valentina.torres, santiago.henao
- **Logística:** jorge.mesa
- **Mercadeo:** paula.restrepo
- **Administrativa y financiera:** ricardo.salazar
- **Equipo comercial:** daniela.ospina

En los datos demo, personas, direcciones, artículos y valores son **ficticios**. Solo los nombres, municipios y condición VIS de los proyectos son reales.

> Para el asistente: no leas ni muestres contraseñas de `.env.local`. Si necesitas probar con un usuario, pide al usuario que inicie sesión.

---

## 9. Qué está verificado

- `tsc --noEmit`, `eslint` y `next build` pasan sin errores.
- Probado en el navegador como **administrador**:
  - dirección con mapa embebido;
  - registro y edición de un artículo;
  - traslado directo con historial;
  - valorización con filtros combinados (Bodegas + Tecnología);
  - matriz de usuarios;
  - asignar varias salas a un coordinador y guardar;
  - cascada Departamento → Municipio (Cundinamarca muestra 116 municipios).
- Consistencia de los datos demo comprobada con SQL:
  - los pendientes salen del origen correcto;
  - los aprobados quedaron aplicados;
  - no hay códigos temporales;
  - todas las ubicaciones tienen departamento.
- Rutas protegidas: sin sesión, las páginas redirigen a `/login` y las API responden 401.

## 10. Pendiente de verificar

- [ ] Ingresar con **cada rol demo** y comprobar la matriz:
  - el coordinador solo ve sus salas;
  - el equipo comercial solo reporta;
  - mercadeo no aprueba;
  - logística traslada sin aprobación.
- [ ] Flujo completo de aprobación: un coordinador solicita, Adm. y financiera aprueba o rechaza.
- [ ] **Cámara dentro de la app** en un celular real (requiere HTTPS en producción; en `localhost` funciona).
- [ ] Descarga del CSV de valorización abierta en Excel (separador `;`, BOM UTF-8).
- [ ] Vista en celular (400 px) de todas las pantallas.

## 11. Próximos pasos sugeridos (backlog)

1. **Desplegar en Vercel:** crear el repo remoto, conectar Neon (o la integración de Neon en el Marketplace) y definir las variables de entorno.
2. **Fotos en Vercel Blob o S3** en lugar de base64 en Neon. Hoy hay un límite de 4 MB por acción, en `next.config.ts`.
3. **Etiquetas QR por artículo** (PDF imprimible por sala) y un lector QR en la app que abra la ficha.
4. **Acta de inventario por sala** (aprobación formal del inventario, que pide el reto). Hoy solo existen las aprobaciones de traslados y bajas.
5. **Flujo de apertura y cierre de sala:**
   - asistente que, al cerrar una sala, traslade todo a bodega;
   - al abrir una sala, sugiera qué reutilizar antes de comprar.
6. **Notificaciones** por correo o Teams cuando hay solicitudes pendientes.
7. **Importar desde Excel** el inventario actual de cada sala.
8. **IA (fase 2):** clasificar la foto y sugerir categoría y estado.
9. Paginación del inventario: hoy tiene un límite de 500 filas.
10. Pruebas automatizadas de la matriz de permisos (unitarias de `tieneEn` y de integración de las acciones).

---

## 12. Mapa del código

```
src/
  proxy.ts                     redirección optimista a /login
  db/schema.ts                 esquema Drizzle (ver §4)
  db/index.ts                  cliente Neon perezoso
  data/divipola.json           departamentos y municipios (DANE)
  lib/permisos.ts              ROLES, MATRIZ, tiene/tieneEn, helpers de Maps
  lib/dal.ts                   usuarioActual (con ubicacionIds), requerirUsuario/Rol, exigir
  lib/session.ts, lib/jwt.ts   cookie de sesión firmada
  lib/consultas.ts             ubicacionesVisibles, formato de COP y fechas
  lib/valorizacion.ts          filtros y agregados de valorización
  app/actions/                 auth, articulos, movimientos, admin (usuarios y ubicaciones)
  app/(app)/                   pantallas con sesión (ver §6)
  app/api/imagenes/[id]        fotos
  app/api/valorizacion         CSV
  components/                  FotoCampo, ArticuloForm, ReporteEstadoForm, MovimientoForm, SelectorMunicipio, BotonAccion
scripts/
  seed.ts                      administrador inicial
  seed-demo.ts                 datos demo (proyectos reales de conaltura.com)
  migrar-roles.ts              auxiliar_sala→coordinador_sala, bodeguero→logistica
  migrar-salas-multiples.ts    usuarios.ubicacion_id → usuario_ubicaciones
```

## 13. Cómo trabajar en este repo

- Rama de trabajo: `main` (la antigua `mvp-inventario` se renombró a `main`). Para cambios grandes, crea una rama y abre PR.
- Remoto: `origin` → `https://github.com/carlosad2010/InmobiControl.git`. `main` sigue a `origin/main`.
- Desarrollo diario desde Claude Code en la terminal de VS Code; `CLAUDE.md` carga este SPEC y `AGENTS.md` en cada sesión.
- Antes de terminar cualquier cambio, ejecuta:

  ```bash
  npx tsc --noEmit
  npx eslint src scripts
  ```

  Para el build se puede usar `SESSION_SECRET` de prueba:

  ```bash
  SESSION_SECRET=build-only-secret-0123456789abcdefghij npx next build
  ```

- Si cambias el esquema con datos existentes, escribe primero el script de migración en `scripts/` y actualiza este SPEC y el README.
- Commits en español, describiendo el cambio funcional.
