@AGENTS.md
@SPEC.md

## Reglas rápidas para el asistente

- Responde y escribe código, comentarios, mensajes de UI y commits en **español (Colombia)**.
- Toda Server Action nueva valida con `exigir(...)` y `tieneEn(...)` de `src/lib/permisos.ts`; devuelve `{ error }` / `{ ok }` en vez de lanzar.
- Antes de dar un cambio por terminado: `npx tsc --noEmit` y `npx eslint src scripts`.
- No leas ni muestres `.env.local`. Para probar con un usuario, pide al usuario que inicie sesión.
- Servidor de desarrollo: `npx next dev -p 3100`.
- Si cambias pantallas, esquema o flujos, actualiza `SPEC.md` (y el README si aplica).
