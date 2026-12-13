# RutaStock Frontend móvil — unidad de scaffolding

## Objetivo y alcance

Preparar `mobile/` como aplicación Expo con TypeScript estricto, navegación Expo Router, separación de capas y pruebas Jest. Esta unidad cubre únicamente 8.1–8.3 de `openspec/changes/rutastock-offline-first/tasks-frontend.md`; no incluye APK, pruebas en dispositivo ni cambios del Backend.

## Decisiones y restricciones

- Trabajo exclusivamente local y sin operaciones Git por instrucción posterior del usuario. La estrategia futura de cadena es `stacked-to-main`, pero commits, PR y etiquetas quedan pendientes.
- Configuración y código fuente en inglés; este seguimiento conserva español neutro.
- No declarar confirmaciones de entregas sin respuesta exitosa del servidor.
- Pronóstico: ~300–400 líneas de fuente y configuración, más archivo de bloqueo generado; un solo bloque coherente y reversible.
- Espejo Engram: pendiente por sesión del host no registrada.

## Tareas y criterios de aceptación

- [ ] **FE-8.1** Inicializar Expo, TypeScript estricto y dependencias nativas. `typecheck` y `lint` terminan con código 0.
- [ ] **FE-8.2** Crear capas y prohibir desde `app/` y `src/features/` importaciones HTTP/SQLite/SecureStore. Una prueba negativa por stdin produce error ESLint.
- [ ] **FE-8.3** Configurar `jest-expo`, React Native Testing Library y dobles nativos deterministas. `npm --prefix mobile test` termina con código 0 y `openspec/config.yaml` reconoce el runner móvil.

## Verificación y progreso

Estado actual: 0/3 verificadas. El scaffold de FE-8.1–FE-8.3 está escrito, pero sus casillas permanecen pendientes porque la instalación de dependencias falló. RED no aplica al scaffold inicial: no existía runner móvil previo a FE-8.3. No se creó `package-lock.json`.

| Comando | Resultado observado |
|---|---|
| `npm.cmd install --prefix mobile --fetch-retries=0 --fetch-timeout=8000 --no-audit --no-fund` | Exit 1; acceso al registro npm rechazado con `EACCES` |
| Reintento autorizado: `npm.cmd install --prefix mobile --cache mobile/.npm-cache --no-audit --no-fund --fetch-retries=0 --fetch-timeout=10000` | Exit 1; el runtime volvió a rechazar `https://registry.npmjs.org/@react-native-community%2fnetinfo` con `EACCES`; caché temporal retirada |
| `npm.cmd --prefix mobile run typecheck` | Exit 1; `tsc` no encontrado |
| `npm.cmd --prefix mobile run lint` | Exit 1; `eslint` no encontrado |
| `npm.cmd --prefix mobile test` | Exit 1; `jest` no encontrado |
| Prueba negativa ESLint por stdin | Exit 1; `ENOTCACHED`, no existe ESLint local; no demuestra aplicación de la regla |
| `node --check` de configuraciones y parseo JSON | Exit 0 |

| Evidencia | Estado |
|---|---|
| Prueba focalizada | Bloqueada por dependencias no instaladas |
| Arnés de ejecución | `npm --prefix mobile test`, bloqueado; APK fuera de alcance |
| Límite de reversión | Archivos nuevos de `mobile/`, esta tarea y cambios móviles de `openspec/config.yaml` |

## Siguiente paso

Restablecer acceso autorizado al registro npm o proporcionar dependencias locales, ejecutar las cuatro comprobaciones y solo entonces activar la configuración móvil en `openspec/config.yaml` y marcar 8.1–8.3. El espejo Engram sigue pendiente. FE-8.4 y cualquier operación Git siguen fuera de esta unidad.
