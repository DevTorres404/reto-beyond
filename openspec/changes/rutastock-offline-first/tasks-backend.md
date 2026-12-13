# Tareas de Backend — RutaStock (`backend/`)

Checklist ejecutable para el carril **Backend** de **RutaStock** (`openspec/changes/rutastock-offline-first`). Marca cada casilla `- [ ]` → `- [x]` al verificar su criterio **Verificar**.

- **Stack**: `NestJS` + `TypeScript` (strict) + `Prisma` + `PostgreSQL 16` + `Jest` / `Supertest` + `Swagger/OpenAPI 3`
- **Índice maestro**: [tasks.md](./tasks.md) · **Carril paralelo**: [tasks-frontend.md](./tasks-frontend.md)
- **Progreso**: `29 / 33` tareas obligatorias completadas (`1 / 1` opcional Nivel 3)

> [!NOTE]
> **Armonización obligatoria DTO ↔ SQLite (`idempotencyKey` ↔ `client_operation_id`)**:
> En todas las tareas de entregas y sincronización (Fases 2, 6 y 16), el campo `idempotencyKey` (UUID v4) del DTO HTTP `CreateDeliveryRequestDto` (`POST /api/deliveries`) y de Prisma (`Delivery.idempotencyKey`) corresponde **1:1** con el identificador `client_operation_id` de las especificaciones en SQLite local (`deliveries.idempotency_key` y `pending_operations.client_operation_id`).

---

## Unidades de Trabajo Sugeridas (Backend — PRs `<= 400` líneas)

| Unit | Goal | Likely PR | Focused test command | Runtime harness | Rollback boundary |
|------|------|-----------|----------------------|-----------------|-------------------|
| 1 | `[Backend]` Base monorrepo, scaffolding NestJS, ESLint/TS estricto y Jest/Supertest (Fase 1, ~250 lín.) | `PR-01` | `npm --prefix backend test -- --passWithNoTests` | `docker compose config` + `npm --prefix backend run start` | Eliminar `backend/` inicial, `docker-compose.yml` y revertir `openspec/config.yaml` |
| 2 | `[Backend]` Esquema Prisma completo, migración PostgreSQL y `seed.ts` real (Fase 2, ~350 lín.) | `PR-02` | `npx --prefix backend prisma validate` | `npx --prefix backend prisma migrate deploy` + `prisma db seed` | Revertir `backend/prisma/` y ejecutar `prisma migrate reset` |
| 3 | `[Backend]` `AllExceptionsFilter`, logger sanitizado y sonda `GET /api/health` con TDD (Fase 3, ~230 lín.) | `PR-03` | `npm --prefix backend run test:e2e -- health.e2e-spec.ts` | `curl -i http://localhost:3000/api/health` con DB activa (`200`) y caída (`503`) | Revertir `backend/src/common/` y `backend/src/health/` |
| 4 | `[Backend]` Módulo `Auth` JWT (`login`, `logout`, `me`), `bcrypt` y guardias RBAC (Fase 4, ~330 lín.) | `PR-04` | `npm --prefix backend run test:e2e -- auth.e2e-spec.ts` | `POST /api/auth/login` + `GET /api/auth/me` con cuentas semilla | Revertir `backend/src/auth/` y `backend/src/users/` |
| 5 | `[Backend]` Lecturas (`stores`, `products`, `orders`, `routes`) aisladas por repartidor (Fase 5, ~370 lín.) | `PR-05` | `npm --prefix backend run test:e2e -- catalog-routes-orders.e2e-spec.ts` | Consultas cruzadas `Repartidor A` vs `Repartidor B` (`200` vs `403`) | Revertir `src/stores/`, `src/products/`, `src/orders/` y `src/routes/` |
| 6 | `[Backend]` `POST /api/deliveries` transaccional/idempotente, Swagger, colección API y HTTPS (Fases 6–7, ~360 lín.) | `PR-06` | `npm --prefix backend run test:e2e -- deliveries.e2e-spec.ts` | Replay de `idempotencyKey` + verificación de `/api/docs` sobre URL HTTPS | Revertir `backend/src/deliveries/`, Swagger y `docs/api/` |
| 13 | `[Ambos — Backend]` Integración HTTPS, pruebas remotas `P02`/`P07`–`P10`, auditoría de secretos y entrega `v1.0.0` (Fases 14–15) | `PR-13` | `npm --prefix backend test && npm --prefix backend run test:e2e` | Validación `P02`, `P07`–`P10` y `RF12` contra backend HTTPS público | Revertir `docs/`, `evidence/`, `README.md` o republicar tag `v1.0.0` |
| 14 | `[Opcional — Backend]` Nivel 3: endpoint incremental `GET /api/sync/changes` (Fase 16) | `PR-14` | `npm --prefix backend run test:e2e -- sync-changes.e2e-spec.ts` | Endpoint aislado sin alterar contratos base `RF01`–`RF12` | Revertir `backend/src/sync/` |

---

## Fases de Implementación Backend (`backend/`)

### Fase 1: [Backend] Base del Monorrepositorio, Scaffolding NestJS y Activación TDD (`PR-01`)

- [x] **1.1** Configurar la raíz del monorrepositorio actualizando `.gitignore` (excluyendo `.env`, `node_modules/`, `dist/`, `.expo/`, `.apk`/`.keystore` y bases locales), `.env.example` raíz y `docker-compose.yml` con PostgreSQL 16 y healthcheck. **Verificar**: `docker compose config` valida sin errores y `git status` no expone secretos (`RNF07`).
- [x] **1.2** Inicializar NestJS en `backend/` (`backend/package.json`, `backend/tsconfig.json` con `strict: true`, `backend/nest-cli.json`, `backend/.eslintrc.cjs` y `backend/.env.example` con `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `PORT`), configurando prefijo `api` y `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`) en `backend/src/main.ts`. **Verificar**: `npm --prefix backend run build` y `npm --prefix backend run lint` finalizan en `0` (`RNF04`).
- [x] **1.3** Configurar `Jest` (`backend/jest.config.ts`) y `Supertest` (`backend/test/jest-e2e.json`) con scripts `test`, `test:e2e`, `test:cov` y `typecheck` en `backend/package.json`. **Verificar**: `npm --prefix backend test -- --passWithNoTests` y `npm --prefix backend run typecheck` pasan en verde.
- [x] **1.4** Actualizar `openspec/config.yaml` registrando los comandos de prueba y calidad de `backend/` para operar bajo ciclo `Strict TDD Mode` (`RED → GREEN → REFACTOR`). **Verificar**: `openspec/config.yaml` refleja los comandos exactos del backend.

### Fase 2: [Backend] Modelo de Datos Prisma, Migraciones PostgreSQL y Semillas Reales (`PR-02`)

- [x] **2.1** Crear `backend/prisma/schema.prisma` con los enums (`Role`, `RecordStatus`, `OrderStatus`, `RouteStatus`, `VisitStatus`, `DeliveryResult`) y modelos `User`, `Store`, `Product`, `Order`, `OrderItem`, `Route`, `RouteStop` y `Delivery` (con `idempotencyKey` UUID `@unique` e índices por repartidor), más `backend/src/prisma/prisma.service.ts` y `prisma.module.ts`. **Verificar**: `npx --prefix backend prisma validate` y `prisma generate` ejecutan sin errores (`RNF03`, `RNF04`).
- [x] **2.2** Generar y aplicar la migración inicial versionada en `backend/prisma/migrations/` sobre PostgreSQL. **Verificar**: `npx --prefix backend prisma migrate deploy` crea todas las tablas, claves foráneas e índices compuestos.
- [x] **2.3** Implementar `backend/prisma/seed.ts` idempotente con datos reales de distribución: 1 `ADMINISTRADOR` (`admin@rutastock.local`), >=2 cuentas `REPARTIDOR` (`carlos.mendoza@rutastock.local` en Ruta Norte y `elena.vasquez@rutastock.local` en Ruta Sur para probar aislamiento `RF12`), hashes `bcrypt`, 8 tiendas, 12 productos con SKU/unidad/precio, rutas ordenadas y pedidos con múltiples `OrderItem`. **Verificar**: `npx --prefix backend prisma db seed` ejecutado dos veces seguidas no duplica registros (`RF04`, `P02`).

### Fase 3: [Backend] Observabilidad, Manejo Uniforme de Errores y Sonda de Salud (`PR-03`)

- [x] **3.1** **[RED]** Escribir pruebas fallidas en `backend/src/common/filters/all-exceptions.filter.spec.ts` y `backend/test/health.e2e-spec.ts` validando `ApiErrorResponse`, redacción de `Authorization`/`password` en logs y respuestas `200` (`database: 'up'`, `serverTime` UTC ISO-8601) vs `503` (`database: 'down'`) en `GET /api/health`. **Verificar**: suite falla en estado RED.
- [x] **3.2** **[GREEN/REFACTOR]** Implementar `backend/src/common/filters/all-exceptions.filter.ts` y `backend/src/common/logger/sanitized-logger.service.ts` ocultando JWT, `Authorization`, `password` y credenciales en todo registro diagnóstico (`RNF03`, `RNF10`). **Verificar**: pruebas unitarias del filtro y logger pasan en verde.
- [x] **3.3** **[GREEN/REFACTOR]** Implementar `backend/src/health/` (`health.controller.ts`, `health.service.ts`, `health.module.ts`) exponiendo `GET /api/health` público con `SELECT 1` sobre Prisma y marca `serverTime` UTC ISO-8601 (`RF08`, `P09`, `P10`). **Verificar**: `npm --prefix backend run test:e2e -- health.e2e-spec.ts` pasa al 100 %.

### Fase 4: [Backend] Autenticación JWT, Control de Roles (RBAC) y Sesión (`PR-04`)

- [x] **4.1** **[RED]** Escribir pruebas fallidas en `backend/src/auth/auth.service.spec.ts` y `backend/test/auth.e2e-spec.ts` cubriendo login válido (`200` sin `passwordHash`), credenciales inválidas o usuario `INACTIVO` (`401`), JWT ausente/expirado en `GET /api/auth/me` (`401`), `POST /api/auth/logout` idempotente (`200`) y rechazo por rol insuficiente (`403`). **Verificar**: suite `auth` falla en estado RED (`RF03`, `RNF07`).
- [x] **4.2** **[GREEN]** Implementar `backend/src/users/users.service.ts` y `backend/src/auth/` (`auth.module.ts`, `auth.controller.ts`, `auth.service.ts`, `jwt.strategy.ts`, DTOs `login-request` y `login-response`) con `bcrypt`, emisión de JWT (`sub`, `role`, `expiresAt`) y rutas `POST /api/auth/login`, `GET /api/auth/me` y `POST /api/auth/logout`. **Verificar**: pruebas de autenticación pasan en verde (`RF03`, `P02`).
- [x] **4.3** **[GREEN/REFACTOR]** Implementar en `backend/src/common/guards/` y `decorators/` `JwtAuthGuard`, `RolesGuard`, `@Public()`, `@Roles()` y `@CurrentUser()`, protegiendo por defecto todos los controladores salvo rutas `@Public()`. **Verificar**: `npm --prefix backend run test:e2e -- auth.e2e-spec.ts` pasa al 100 % (`RF03`, `RNF07`).
- [x] **4.4** Verificar mediante prueba automatizada en `auth.e2e-spec.ts` que ninguna respuesta ni traza de error `401`/`403` exponga `passwordHash` o tokens JWT. **Verificar**: spy sobre `SanitizedLoggerService` confirma cero fugas (`RNF07`, `RNF10`).

### Fase 5: [Backend] Módulos de Lectura de Dominio con Aislamiento por Repartidor (`PR-05`)

- [x] **5.1** **[RED]** Escribir suite e2e fallida en `backend/test/catalog-routes-orders.e2e-spec.ts` para `GET /api/stores`, `GET /api/stores/:id`, `GET /api/products`, `GET /api/products/:id`, `GET /api/orders/assigned`, `GET /api/orders/:id` y `GET /api/routes/current`, verificando bloqueo `403` cuando `Repartidor A` solicita recursos de `Repartidor B` y `404` ante IDs inexistentes. **Verificar**: suite falla en estado RED (`RF04`, `RF12`).
- [x] **5.2** **[GREEN]** Implementar `backend/src/stores/` (`stores.module.ts`, `stores.controller.ts`, `stores.service.ts`, DTOs) filtrando para `REPARTIDOR` solo tiendas asociadas a sus pedidos/rutas y permitiendo vista completa a `ADMINISTRADOR`. **Verificar**: pruebas de `/api/stores` y `/api/stores/:id` (`200`, `403`, `404`) pasan en verde.
- [x] **5.3** **[GREEN]** Implementar `backend/src/products/` (`products.module.ts`, `products.controller.ts`, `products.service.ts`, DTOs con `unitPrice` numérico/decimal consistente y `updatedAt` ISO-8601) para `GET /api/products` y `GET /api/products/:id`. **Verificar**: pruebas de catálogo y detalle (`200`, `404`) pasan en verde (`RF04`, `RNF03`).
- [x] **5.4** **[GREEN]** Implementar `backend/src/orders/` (`orders.module.ts`, `orders.controller.ts`, `orders.service.ts`, DTOs con `items`, resumen de `store` y `deliveries`) para `GET /api/orders/assigned` y `GET /api/orders/:id`, validando `assignedDriverId === currentUser.id` en `REPARTIDOR`. **Verificar**: pruebas de pedidos asignados, aislamiento `403` y actualización remota (`P08`) pasan en verde.
- [x] **5.5** **[GREEN/REFACTOR]** Implementar `backend/src/routes/` (`routes.module.ts`, `routes.controller.ts`, `routes.service.ts`) para `GET /api/routes/current` con `stops` ordenadas por `stopOrder ASC` (o `null` si no hay ruta activa). **Verificar**: `npm --prefix backend run test:e2e -- catalog-routes-orders.e2e-spec.ts` pasa al 100 % (`P02`).

### Fase 6: [Backend] Confirmación Transaccional e Idempotente de Entregas (`PR-06`)

- [x] **6.1** **[RED]** Escribir pruebas fallidas en `backend/src/deliveries/deliveries.service.spec.ts` y `backend/test/deliveries.e2e-spec.ts` cubriendo: confirmación `201`, replay idempotente con igual `idempotencyKey` (`200`, `idempotentReplay: true` sin duplicar entrega), `409 IDEMPOTENCY_KEY_MISMATCH` con distinto payload, `409 ORDER_ALREADY_FINALIZED` en pedido ya cerrado, `403` en pedido ajeno y validación condicional (`recipientName` si `ENTREGADO`; `notes` si `NO_ENTREGADO`/`INCIDENCIA`). **Verificar**: suite `deliveries` falla en estado RED (`RF04`, `RF11`, `RNF08`).
- [x] **6.2** **[GREEN]** Implementar `backend/src/deliveries/` (`deliveries.module.ts`, `deliveries.controller.ts`, `deliveries.service.ts`, `dto/create-delivery.dto.ts`, `dto/delivery-confirmed-response.dto.ts`) con `prisma.$transaction` actualizando `Delivery`, `Order.status` y `RouteStop.visitStatus = VISITADA`, documentando explícitamente que `idempotencyKey` (UUID v4) mapea **1:1** a `client_operation_id` en SQLite local. **Verificar**: `npm --prefix backend run test:e2e -- deliveries.e2e-spec.ts` pasa al 100 %.
- [x] **6.3** **[REFACTOR]** Incorporar eventos diagnósticos sanitizados en `DeliveriesService` para altas, replays y rechazos de transición, ejecutando regresión completa del backend. **Verificar**: `npm --prefix backend test` y `npm --prefix backend run test:e2e` pasan al 100 % (`RNF02`, `RNF10`).

### Fase 7: [Backend] Documentación OpenAPI/Swagger, Colección API y Despliegue Público HTTPS (`PR-06`)

- [x] **7.1** Configurar `@nestjs/swagger` en `backend/src/main.ts` y documentar controladores/DTOs (`@ApiTags`, `@ApiBearerAuth`, `@ApiResponse`) exponiendo Swagger UI en `/api/docs` y esquema JSON en `/api/docs-json`. **Verificar**: `GET /api/docs-json` entrega documento OpenAPI 3 válido con los 12 endpoints (`RNF03`).
- [x] **7.2** Crear colección exportada `docs/api/rutastock.postman_collection.json` (compatible con Postman/Thunder Client) parametrizada con `{{baseUrl}}` y `{{accessToken}}`. **Verificar**: ejecución contra instancia local valida contratos de lectura, login, salud y entregas (`RNF03`).
- [x] **7.3** Configurar artefactos de despliegue (`backend/Dockerfile` o manifiesto PaaS) y publicar `backend/` + PostgreSQL bajo **HTTPS público válido**, ejecutando `prisma migrate deploy` y `prisma db seed` con variables seguras fuera del repositorio. **Verificar**: `curl -i https://<BACKEND_PUBLIC_HOST>/api/health` devuelve `200 OK` con `database: "up"` (`RNF07`, `P02`, `P09`, `P10`).

---

## Integración y Entrega (Responsabilidad Backend — `PR-13`)

> Tareas compartidas (`[Ambos]`) de las Fases 14 y 15 donde el equipo Backend participa o valida su contrato/despliegue en conjunto con Frontend.

- [ ] **14.1** **[Ambos]** Apuntar `mobile/` al endpoint **HTTPS** público del `backend/`, compilar la APK candidata (`v1.0.0-rc1`) e instalarla en un terminal físico Android sin servidor de desarrollo, sin IDE, sin Metro y sin Expo Go. **Verificar**: arranque autónomo contra backend HTTPS real (`RF01`, `RNF07`, `RNF11`).
- [ ] **14.2** **[Ambos]** Ejecutar y guardar evidencias en `evidence/screenshots/` y `evidence/test-results/` para **`P01`** (instalación y ejecución de APK) y **`P02`** (login con `carlos.mendoza@rutastock.local` y carga de ruta, tiendas, productos y pedidos reales desde PostgreSQL). **Verificar**: evidencias `P01` y `P02` completas (`RF01`, `RF03`, `RF04`).
- [ ] **14.4** **[Ambos]** Ejecutar y evidenciar recuperación y resiliencia remota: **`P07`** (reconexión y actualización de `last_sync_at`), **`P08`** (modificación de dato en PostgreSQL reflejada localmente tras sincronizar), **`P09`** (detención del `backend` manteniendo Internet activo en el móvil → estado `Backend no disponible` con consulta local operativa), **`P10`** (restablecimiento del `backend` → `Sincronizando` → `Online` sin reinstalar APK) y **aislamiento `RF12`** (logout e ingreso con `elena.vasquez@rutastock.local` sin rastros del usuario previo). **Verificar**: evidencias `P07`–`P10` y `RF12` registradas en `docs/pruebas.md`.
- [x] **14.5** **[Ambos]** Realizar auditoría final de seguridad y pruebas: verificar cero `.env`/secretos/tokens en historial Git, plantillas `.env.example` completas, logs sin credenciales (`RNF10`) y `100 %` de aprobación en `npm --prefix backend test`, `npm --prefix backend run test:e2e` y `npm --prefix mobile test`. **Verificar**: suites automatizadas y escaneo de secretos en verde (`RNF07`, `RNF10`).
- [x] **15.2** **[Ambos]** Publicar repositorio público en GitHub con `backend/`, `mobile/`, `docs/` y `evidence/`, etiquetar `v1.0.0` y crear **GitHub Release `v1.0.0`** adjuntando `rutastock-v1.0.0.apk`. **Verificar**: https://github.com/DevTorres404/reto-beyond y https://github.com/DevTorres404/reto-beyond/releases/tag/v1.0.0 publicados con `rutastock-v1.0.0.apk`.
- [x] **15.3** **[Ambos]** Completar `docs/arquitectura.md`, `docs/modelo-datos.md`, `docs/api.md`, `docs/estrategia-offline.md`, `docs/pruebas.md` y el **`README.md` raíz con los 14 puntos obligatorios** (1. nombre/descripción, 2. integrantes, 3. tecnologías/justificación, 4. instalación, 5. compilación APK, 6. servicios remotos, 7. arquitectura/diagrama, 8. persistencia local, 9. estrategia offline, 10. errores/recuperación, 11. resultados `P01`–`P10`, 12. limitaciones/opcionales, 13. enlace APK, 14. enlace video). **Verificar**: checklist confirma cumplimiento íntegro de los 14 apartados (`RNF09`). *(Pendiente solo pegar URLs finales de GitHub Release y video tras publicación.)*
- [ ] **15.4** **[Ambos]** Grabar y publicar con acceso público el **video de defensa técnica (5 a 8 minutos)** con todos los integrantes demostrando en dispositivo real APK, consumo remoto, SQLite, modo avión, cierre y reinicio offline, consulta local, reconexión, caída/recuperación del backend y conclusiones. **Verificar**: duración `5:00`–`8:00` min y reproducción pública sin permisos.
- [x] **15.5** **[Ambos]** Generar **`GrupoXX_BeyondTheBrowser.pdf`** con los 9 campos requeridos (asignatura, proyecto, integrantes, tecnología, descripción, enlace repo GitHub, enlace APK en Releases, enlace video y ejecutables adicionales si aplica) y verificar cada enlace en navegación privada. **Verificar**: `docs/entregables/Grupo06_BeyondTheBrowser.pdf` compilado con Tectonic (`exit 0`). *(Recompilar y verificar enlaces en incógnito al pegar URLs de GitHub y video.)*

---

## Opcional — Nivel 3 (Backend — `PR-14`)

> [!WARNING]
> **Bloqueada hasta completar el 100 % de las tareas obligatorias**: Esta fase es estrictamente opcional y solo puede iniciarse tras verificar `RF01`–`RF12` y `P01`–`P10` en APK real contra el Backend HTTPS.

- [x] **16.1** **[Opcional — Backend]** Implementar con TDD `GET /api/sync/changes?since=<ISO-8601>` en `backend/src/sync/` retornando entidades del repartidor con `updatedAt > since` y `serverTime` UTC. **Verificar**: `backend/test/sync-changes.e2e-spec.ts` pasa en verde.

---

## Matriz de Trazabilidad Backend (`RF01`–`RF12`, `RNF01`–`RNF11`, `P01`–`P10`)

### 1. Requisitos Funcionales (`RF01`–`RF12`)

| ID | Requisito | Tareas Backend (`backend/`) | Integración (`Ambos`) |
| :--- | :--- | :--- | :--- |
| **RF01** | APK instalable e independiente | — *(solo móvil)* | `14.1`, `14.2`, `15.2` |
| **RF02** | Navegación funcional (9 pantallas) | — *(solo móvil)* | `14.2` |
| **RF03** | Autenticación y sesión | `4.1`–`4.4` | `14.2`, `14.4` |
| **RF04** | API real (lecturas + escritura) | `2.1`–`2.3`, `5.1`–`5.5`, `6.1`–`6.3` | `14.2`, `14.4` |
| **RF05** | Persistencia local SQLite | — *(solo móvil)* | — |
| **RF06** | Inicio sin conexión | — *(solo móvil)* | — |
| **RF07** | Consulta offline (listas y detalles) | — *(solo móvil)* | — |
| **RF08** | Estado red vs disponibilidad backend | `3.1`, `3.3` | `14.4` |
| **RF09** | Actualización al reconectar / manual | `5.1`–`5.5` *(+ opcional `16.1`)* | `14.4` |
| **RF10** | Fecha/hora de última actualización | `3.3`, `5.3` | `14.4` |
| **RF11** | Degradación controlada en entregas | `6.1`–`6.3` | — |
| **RF12** | Logout seguro y aislamiento usuario | `2.3`, `4.3`, `5.1`–`5.5`, `6.1` | `14.4`, `14.5` |

### 2. Requisitos No Funcionales (`RNF01`–`RNF11`)

| ID | Atributo | Tareas Backend (`backend/`) | Integración (`Ambos`) |
| :--- | :--- | :--- | :--- |
| **RNF01** | Disponibilidad local | — *(solo móvil)* | `14.4` |
| **RNF02** | Resiliencia ante fallos y timeouts | `3.1`, `3.2`, `6.3` | `14.4` |
| **RNF03** | Interoperabilidad y contratos REST | `2.1`, `3.2`, `5.1`–`5.5`, `6.2`, `7.1`, `7.2` | `14.2`, `15.3` |
| **RNF04** | Mantenibilidad y capas | `1.2`, `2.1`, `5.2`–`5.5`, `6.2` | `15.3` |
| **RNF05** | Usabilidad y feedback | — *(solo móvil)* | `14.2`, `14.4` |
| **RNF06** | Rendimiento y timeouts finitos | `3.3` | `14.4` |
| **RNF07** | Seguridad (`SecureStore`, HTTPS) | `1.1`, `4.1`–`4.4`, `7.3` | `14.1`, `14.5` |
| **RNF08** | Integridad (`ROLLBACK`, idempotencia) | `6.1`, `6.2` | `14.4` |
| **RNF09** | Portabilidad y compilación | — *(solo móvil)* | `15.3` |
| **RNF10** | Observabilidad sin secretos | `3.1`, `3.2`, `4.4`, `6.3` | `14.5` |
| **RNF11** | Independencia de ejecución | — *(solo móvil)* | `14.1`, `14.2` |

### 3. Protocolo de Pruebas de Supervivencia (`P01`–`P10`)

| Prueba | Escenario | Tareas Backend (`backend/`) | Evidencia (`Ambos`) |
| :---: | :--- | :--- | :--- |
| **P01** | Instalación y arranque de APK en Android | — | `14.1`, `14.2`, `15.2` |
| **P02** | Login y consulta de datos reales | `2.3`, `4.2`, `5.2`–`5.5`, `7.3` | `14.2` |
| **P03** | Modo avión y reconocimiento offline | — | — |
| **P04** | Cierre total y reapertura sin Internet | — | — |
| **P05** | Navegación y consulta offline en SQLite | — | — |
| **P06** | Entrega offline rechazada sin falso éxito | `6.1`, `6.2` | — |
| **P07** | Reconexión y sincronización local | `5.2`–`5.5` | `14.4` |
| **P08** | Cambio en servidor reflejado en SQLite | `2.3`, `5.4` | `14.4` |
| **P09** | Backend detenido con Internet activo | `3.3`, `7.3` | `14.4` |
| **P10** | Recuperación de backend sin reinstalar APK | `3.3`, `7.3` | `14.4` |
