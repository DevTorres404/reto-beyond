# Plan de Tareas (Índice Maestro): RutaStock — Plataforma Móvil Offline-First (`rutastock-offline-first`)

Índice maestro de implementación para **RutaStock**. Los checklists ejecutables con casillas `- [ ]` están divididos por carril para trabajar en paralelo sin mezclar contexto:

| Carril | Archivo Checklist | Alcance | Obligatorias | Opcional (Nivel 3) | Total en checklist |
| :--- | :--- | :--- | :---: | :---: | :---: |
| **Backend (`backend/`)** | [tasks-backend.md](./tasks-backend.md) | Fases 1–7 (`PR-01`..`PR-06`) + Integración/Entrega Backend (`PR-13`) + `16.1` (`PR-14`) | 33 | 1 | **34** |
| **Frontend Móvil (`mobile/`)** | [tasks-frontend.md](./tasks-frontend.md) | Fases 8–13 (`PR-07`..`PR-12`) + Integración `P01`–`P10`/Release (`PR-13`) + `16.2`–`16.4` (`PR-14`) | 38 | 3 | **41** |

> **Conteo único del plan**: **67 tareas únicas** (63 obligatorias + 4 opcionales de Nivel 3). Las 8 tareas compartidas `[Ambos]` de Fases 14–15 (`14.1`, `14.2`, `14.4`, `14.5`, `15.2`–`15.5`) figuran en ambos checklists para permitir seguimiento independiente por equipo.

---

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | ~3 900 – 4 700 líneas (`backend/` + `mobile/` + pruebas TDD + `docs/`) |
| 400-line budget risk | High |
| Chained PRs recommended | Yes |
| Suggested split | `PR-01`..`PR-06` (Backend) + `PR-07`..`PR-12` (Frontend) → `PR-13` (Integración `P01`–`P10` + Release `v1.0.0`) [+ `PR-14` Opcional Nivel 3] |
| Delivery strategy | `ask-on-risk` |
| Chain strategy | `pending` (recomendado: `stacked-to-main` para avance paralelo, o `feature-branch-chain` sobre rama integradora) |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: pending
400-line budget risk: High

> [!IMPORTANT]
> **Decisión requerida antes de ejecutar `sdd-apply` (`delivery_strategy: ask-on-risk`)**:
> Al ser un monorrepositorio greenfield que superará el presupuesto de **400 líneas modificadas**, antes de aplicar tareas se debe elegir estrategia:
> 1. **`stacked-to-main` (Recomendado)**: fusionar a `main` cada slice (`PR-01` a `PR-13`, cada uno `<= 400` líneas) habilitando trabajo paralelo Backend/Frontend tras congelar DTOs.
> 2. **`feature-branch-chain`**: rama integradora `feat/rutastock-v1` (PR borrador) donde `PR-01` apunta al tracker y cada PR hijo apunta al PR inmediato anterior.
> 3. **`size-exception`**: agrupar por hitos (`v0.1.0-apk-smoke`, `v0.2.0-online`, `v0.3.0-offline`, `v1.0.0`).

### Suggested Work Units (Plan de PRs Encadenados `<= 400` líneas)

| Unit | Goal | Likely PR | Checklist | Focused test command | Runtime harness | Rollback boundary |
|------|------|-----------|-----------|----------------------|-----------------|-------------------|
| 1 | `[Backend]` Base monorrepo, scaffolding NestJS, ESLint/TS estricto y Jest/Supertest (Fase 1, ~250 lín.) | `PR-01` | [Backend](./tasks-backend.md#fase-1-backend-base-del-monorrepositorio-scaffolding-nestjs-y-activación-tdd-pr-01) | `npm --prefix backend test -- --passWithNoTests` | `docker compose config` + `npm --prefix backend run start` | Eliminar `backend/` inicial, `docker-compose.yml` y revertir `openspec/config.yaml` |
| 2 | `[Backend]` Esquema Prisma completo, migración PostgreSQL y `seed.ts` real (Fase 2, ~350 lín.) | `PR-02` | [Backend](./tasks-backend.md#fase-2-backend-modelo-de-datos-prisma-migraciones-postgresql-y-semillas-reales-pr-02) | `npx --prefix backend prisma validate` | `npx --prefix backend prisma migrate deploy` + `prisma db seed` | Revertir `backend/prisma/` y ejecutar `prisma migrate reset` |
| 3 | `[Backend]` `AllExceptionsFilter`, logger sanitizado y sonda `GET /api/health` con TDD (Fase 3, ~230 lín.) | `PR-03` | [Backend](./tasks-backend.md#fase-3-backend-observabilidad-manejo-uniforme-de-errores-y-sonda-de-salud-pr-03) | `npm --prefix backend run test:e2e -- health.e2e-spec.ts` | `curl -i http://localhost:3000/api/health` con DB activa (`200`) y caída (`503`) | Revertir `backend/src/common/` y `backend/src/health/` |
| 4 | `[Backend]` Módulo `Auth` JWT (`login`, `logout`, `me`), `bcrypt` y guardias RBAC (Fase 4, ~330 lín.) | `PR-04` | [Backend](./tasks-backend.md#fase-4-backend-autenticación-jwt-control-de-roles-rbac-y-sesión-pr-04) | `npm --prefix backend run test:e2e -- auth.e2e-spec.ts` | `POST /api/auth/login` + `GET /api/auth/me` con cuentas semilla | Revertir `backend/src/auth/` y `backend/src/users/` |
| 5 | `[Backend]` Lecturas (`stores`, `products`, `orders`, `routes`) aisladas por repartidor (Fase 5, ~370 lín.) | `PR-05` | [Backend](./tasks-backend.md#fase-5-backend-módulos-de-lectura-de-dominio-con-aislamiento-por-repartidor-pr-05) | `npm --prefix backend run test:e2e -- catalog-routes-orders.e2e-spec.ts` | Consultas cruzadas `Repartidor A` vs `Repartidor B` (`200` vs `403`) | Revertir `src/stores/`, `src/products/`, `src/orders/` y `src/routes/` |
| 6 | `[Backend]` `POST /api/deliveries` transaccional/idempotente, Swagger, colección API y HTTPS (Fases 6–7, ~360 lín.) | `PR-06` | [Backend](./tasks-backend.md#fase-6-backend-confirmación-transaccional-e-idempotente-de-entregas-pr-06) | `npm --prefix backend run test:e2e -- deliveries.e2e-spec.ts` | Replay de `idempotencyKey` + verificación de `/api/docs` sobre URL HTTPS | Revertir `backend/src/deliveries/`, Swagger y `docs/api/` |
| 7 | `[Frontend]` Scaffolding Expo + TS + Router, `jest-expo` y APK de humo `v0.1.0-apk-smoke` (Fase 8, ~290 lín.) | `PR-07` | [Frontend](./tasks-frontend.md#fase-8-frontend-scaffolding-expo--typescript-activación-tdd-y-compilación-temprana-apk-de-humo-pr-07) | `npm --prefix mobile test` | Instalación de `.apk` de humo en Android físico sin Metro ni Expo Go (`P01`) | Revertir `mobile/` inicial o volver al tag `v0.1.0-apk-smoke` |
| 8 | `[Frontend]` Motor SQLite (`PRAGMA user_version`), tablas por `owner_user_id`, purga y `SessionVault` (Fase 9, ~340 lín.) | `PR-08` | [Frontend](./tasks-frontend.md#fase-9-frontend-motor-sqlite-transaccional-por-usuario-y-bóveda-de-sesión-pr-08) | `npm --prefix mobile test -- src/database src/services/security` | N/A (capa local validada en arnés de integración SQLite/SecureStore) | Revertir `mobile/src/database/` y `mobile/src/services/security/` |
| 9 | `[Frontend]` `HttpClient` (`AbortController`), logger sanitizado y máquina de 5 estados (Fase 10, ~340 lín.) | `PR-09` | [Frontend](./tasks-frontend.md#fase-10-frontend-cliente-http-con-timeouts-finitos-logger-sanitizado-y-máquina-de-5-estados-pr-09) | `npm --prefix mobile test -- src/services/http src/sync` | Sonda desde dispositivo a `/api/health` alternando red y caída de backend | Revertir `mobile/src/services/http/` y `mobile/src/sync/` |
| 10 | `[Frontend]` Repositorios Local-First y sincronización atómica con `ROLLBACK` (Fase 11, ~380 lín.) | `PR-10` | [Frontend](./tasks-frontend.md#fase-11-frontend-repositorios-local-first-y-sincronización-completa-atómica-con-rollback-pr-10) | `npm --prefix mobile test -- src/repositories` | Sync real hacia SQLite + corte inducido preservando `last_sync_at` | Revertir `mobile/src/repositories/` y `FullSyncService` |
| 11 | `[Frontend]` Casos de uso Auth/Bootstrap offline/Logout + banners + Pantallas 1–3 (Fase 12 + `13.1`–`13.3`, ~370 lín.) | `PR-11` | [Frontend](./tasks-frontend.md#fase-12-frontend-casos-de-uso-de-autenticación-arranque-offline-en-frío-y-cierre-de-sesión-atómico-pr-11) | `npm --prefix mobile test -- src/use-cases src/components` | Login real, cierre forzado en Android y reapertura en modo avión (`P02`–`P04`) | Revertir `src/use-cases/auth*`, `src/components/` y pantallas 1–3 |
| 12 | `[Frontend]` Pantallas 4–9 (Tiendas, Detalle tienda, Pedidos, Detalle pedido + entrega, Productos, Sync) (`13.4`–`13.8`, ~390 lín.) | `PR-12` | [Frontend](./tasks-frontend.md#fase-13-frontend-componentes-transversales-offline-y-sistema-conectado-de-9-pantallas-pr-11-y-pr-12) | `npm --prefix mobile test -- src/features` | Recorrido offline de 9 pantallas (`P05`) y bloqueo degradado de entrega (`P06`) | Revertir pantallas `stores*`, `orders*`, `products.tsx`, `sync.tsx` y modal entrega |
| 13 | `[Ambos]` Protocolo `P01`–`P10`, auditoría de secretos, APK `v1.0.0` en Releases, `README.md`, video y PDF (Fases 14–15, ~350 lín.) | `PR-13` | [Backend](./tasks-backend.md#integración-y-entrega-responsabilidad-backend--pr-13) · [Frontend](./tasks-frontend.md#integración-supervivencia-p01p10-y-entrega-responsabilidad-frontend--pr-13) | `npm --prefix backend run test:e2e` y `npm --prefix mobile test` | Ejecución completa `P01`–`P10` en Android real + validación en modo incógnito | Revertir `docs/`, `evidence/`, `README.md` o republicar tag `v1.0.0` |
| 14 | `[Opcional]` Nivel 3: Cola `pending_operations` (`PENDIENTE` vs `SINCRONIZADA`) y `GET /api/sync/changes` (Fase 16, ~320 lín.) | `PR-14` | [Backend](./tasks-backend.md#opcional--nivel-3-backend--pr-14) · [Frontend](./tasks-frontend.md#opcional--nivel-3-frontend--pr-14) | `npm --prefix mobile test -- pending-operations` | `EXPO_PUBLIC_ENABLE_OFFLINE_WRITE_QUEUE=false` restaura comportamiento base `RF11` | Apagar flag `ENABLE_OFFLINE_WRITE_QUEUE=false` o revertir `PR-14` |

---

## Resumen del Plan y Orden de Ejecución Paralelizable (`Backend` ↔ `Frontend`)

Congelados los contratos JSON y DTOs de `design.md` (Sección 3.3), el equipo puede ejecutar **dos carriles en paralelo**:

1. **Carril Backend ([tasks-backend.md](./tasks-backend.md), Fases 1 a 7)**: inicializa monorrepo y PostgreSQL, modela entidades y semillas reales en Prisma, expone `/api/health`, autenticación JWT + RBAC, consultas aisladas por repartidor, entregas transaccionales/idempotentes (`POST /api/deliveries`), Swagger y despliegue HTTPS.
2. **Carril Frontend Móvil ([tasks-frontend.md](./tasks-frontend.md), Fases 8 a 13)**: valida tempranamente la **APK autónoma de humo (`v0.1.0-apk-smoke`)**, construye SQLite particionado por `owner_user_id` + `Expo SecureStore`, la máquina de 5 estados, los repositorios Local-First (verificables con contratos tipados antes del despliegue remoto) y las 9 pantallas conectadas (usando `mockup/` como referencia visual).
3. **Convergencia e Integración (`Ambos`, Fases 14 y 15)**: integra la APK `v1.0.0` contra el Backend HTTPS, ejecuta y documenta `P01`–`P10`, audita seguridad y publica GitHub Release, `README.md`, video y PDF único.

```mermaid
flowchart LR
    subgraph BE["Carril Backend (backend/)"]
        F1["Fase 1: Monorrepo + NestJS + TDD (PR-01)"]
        F2["Fase 2: Prisma + Migraciones + Semillas (PR-02)"]
        F3["Fase 3: Errores + Logs + /api/health (PR-03)"]
        F4["Fase 4: Auth JWT + Roles RBAC (PR-04)"]
        F5["Fase 5: Tiendas, Productos, Pedidos y Ruta (PR-05)"]
        F6["Fase 6: POST /api/deliveries Idempotente (PR-06)"]
        F7["Fase 7: Swagger + Despliegue HTTPS (PR-06)"]
        F1 --> F2 --> F3 --> F4 --> F5 --> F6 --> F7
    end

    subgraph FE["Carril Frontend Móvil (mobile/)"]
        F8["Fase 8: Expo TS + TDD + APK Humo P01 (PR-07)"]
        F9["Fase 9: SQLite + Purga Usuario + SecureStore (PR-08)"]
        F10["Fase 10: HttpClient + Máquina 5 Estados (PR-09)"]
        F11["Fase 11: Repositorios Local-First + Sync Atómica (PR-10)"]
        F12["Fase 12: Login, Arranque Offline P04 y Logout (PR-11)"]
        F13["Fase 13: Banners + 9 Pantallas Conectadas (PR-11 / PR-12)"]
        F8 --> F9 --> F10 --> F11 --> F12 --> F13
    end

    subgraph INT["Convergencia, Supervivencia y Entrega"]
        F14["Fase 14: Integración HTTPS + P01..P10 + Auditoría (PR-13)"]
        F15["Fase 15: APK v1.0.0 Release + Docs + Video + PDF (PR-13)"]
        F16["Fase 16 (Opcional): Cola Offline Nivel 3 (PR-14)"]
        F14 --> F15 -.-> F16
    end

    F1 -.->|"Monorrepo y contratos DTO congelados"| F8
    F3 -.->|"Contrato GET /api/health"| F10
    F5 -.->|"Contratos lectura y Auth"| F11
    F7 --> F14
    F13 --> F14
```

> [!NOTE]
> **Armonización obligatoria DTO ↔ SQLite (`idempotencyKey` ↔ `client_operation_id`)**:
> En todas las tareas de entregas y sincronización (Fases 2, 6, 9, 11, 13 y 16), el campo `idempotencyKey` (UUID v4) del DTO HTTP `CreateDeliveryRequestDto` (`POST /api/deliveries`) y de Prisma (`Delivery.idempotencyKey`) corresponde **1:1** con el identificador `client_operation_id` de las especificaciones en SQLite local (`deliveries.idempotency_key` y `pending_operations.client_operation_id`).

---

## Matriz de Trazabilidad Maestra (`RF01`–`RF12`, `RNF01`–`RNF11`, `P01`–`P10`)

### 1. Requisitos Funcionales (`RF01`–`RF12`)

| ID | Requisito | Backend ([tasks-backend.md](./tasks-backend.md)) | Frontend ([tasks-frontend.md](./tasks-frontend.md)) | Integración (`Ambos`) |
| :--- | :--- | :--- | :--- | :--- |
| **RF01** | APK instalable e independiente | — | `8.4` | `14.1`, `14.2`, `15.1`, `15.2` |
| **RF02** | Navegación funcional (9 pantallas) | — | `8.2`, `13.2`–`13.8` | `14.2`, `14.3` |
| **RF03** | Autenticación y sesión | `4.1`–`4.4` | `9.4`, `11.2`, `12.1`–`12.3`, `13.2` | `14.2`, `14.4` |
| **RF04** | API real (lecturas + escritura) | `2.1`–`2.3`, `5.1`–`5.5`, `6.1`–`6.3` | `10.2`, `11.2`–`11.5`, `13.6` | `14.2`, `14.4` |
| **RF05** | Persistencia local SQLite | — | `9.1`, `9.2`, `11.1`–`11.5` | `14.3` |
| **RF06** | Inicio sin conexión | — | `9.4`, `12.1`, `12.2` | `14.3` |
| **RF07** | Consulta offline (listas y detalles) | — | `11.1`–`11.3`, `13.3`–`13.7` | `14.3` |
| **RF08** | Estado red vs disponibilidad backend | `3.1`, `3.3` | `10.1`, `10.3`, `10.4`, `13.1`, `13.8` | `14.3`, `14.4` |
| **RF09** | Actualización al reconectar / manual | `5.1`–`5.5` | `10.4`, `11.5`, `13.8` | `14.4` |
| **RF10** | Fecha/hora de última actualización | `3.3`, `5.3` | `9.2`, `11.5`, `13.1`, `13.3`, `13.8` | `14.4` |
| **RF11** | Degradación controlada en entregas | `6.1`–`6.3` | `11.1`, `11.4`, `13.6` | `14.3` |
| **RF12** | Logout seguro y aislamiento usuario | `2.3`, `4.3`, `5.1`–`5.5`, `6.1` | `9.1`–`9.4`, `12.1`, `12.3`, `13.8` | `14.4`, `14.5` |

### 2. Requisitos No Funcionales (`RNF01`–`RNF11`)

| ID | Atributo | Backend ([tasks-backend.md](./tasks-backend.md)) | Frontend ([tasks-frontend.md](./tasks-frontend.md)) | Integración (`Ambos`) |
| :--- | :--- | :--- | :--- | :--- |
| **RNF01** | Disponibilidad local | — | `9.2`, `11.2`, `11.3`, `12.2`, `13.3`–`13.7` | `14.3`, `14.4` |
| **RNF02** | Resiliencia ante fallos y timeouts | `3.1`, `3.2`, `6.3` | `10.1`–`10.4`, `11.4`, `11.5`, `13.1`, `13.6` | `14.3`, `14.4` |
| **RNF03** | Interoperabilidad y contratos REST | `2.1`, `3.2`, `5.1`–`5.5`, `6.2`, `7.1`, `7.2` | `10.2`, `11.5` | `14.2`, `15.3` |
| **RNF04** | Mantenibilidad y capas | `1.2`, `2.1`, `5.2`–`5.5`, `6.2` | `8.1`, `8.2`, `11.2`–`11.4`, `12.2`, `13.2`–`13.8` | `15.3` |
| **RNF05** | Usabilidad y feedback | — | `13.1`–`13.8` | `14.2`–`14.4` |
| **RNF06** | Rendimiento y timeouts finitos | `3.3` | `10.1`–`10.3`, `11.2`, `11.3`, `13.1`, `13.2` | `14.3`, `14.4` |
| **RNF07** | Seguridad (`SecureStore`, HTTPS) | `1.1`, `4.1`–`4.4`, `7.3` | `8.1`, `9.4`, `12.3` | `14.1`, `14.5` |
| **RNF08** | Integridad (`ROLLBACK`, `last_sync_at`) | `6.1`, `6.2` | `9.1`, `9.2`, `11.1`, `11.4`, `11.5` *(+ `16.2`, `16.3`)* | `14.3`, `14.4` |
| **RNF09** | Portabilidad y compilación | — | `8.1`, `8.4` | `15.1`, `15.3` |
| **RNF10** | Observabilidad sin secretos | `3.1`, `3.2`, `4.4`, `6.3` | `10.1`, `10.2` | `14.5` |
| **RNF11** | Independencia de ejecución | — | `8.4` | `14.1`–`14.3`, `15.1` |

### 3. Protocolo de Pruebas de Supervivencia (`P01`–`P10`)

| Prueba | Escenario | Backend ([tasks-backend.md](./tasks-backend.md)) | Frontend ([tasks-frontend.md](./tasks-frontend.md)) | Evidencia (`Ambos`) |
| :---: | :--- | :--- | :--- | :--- |
| **P01** | Instalación y arranque de APK en Android | — | `8.4` | `14.1`, `14.2`, `15.1`, `15.2` |
| **P02** | Login y consulta de datos reales | `2.3`, `4.2`, `5.2`–`5.5`, `7.3` | `11.5`, `12.2`, `13.2`, `13.3` | `14.2` |
| **P03** | Modo avión y reconocimiento offline | — | `10.3`, `10.4`, `13.1` | `14.3` |
| **P04** | Cierre total y reapertura sin Internet | — | `9.2`, `9.4`, `12.2` | `14.3` |
| **P05** | Navegación y consulta offline en SQLite | — | `11.2`, `11.3`, `13.3`–`13.7` | `14.3` |
| **P06** | Entrega offline rechazada sin falso éxito | `6.1`, `6.2` | `11.4`, `13.6` | `14.3` |
| **P07** | Reconexión y sincronización local | `5.2`–`5.5` | `10.4`, `11.5`, `13.8` | `14.4` |
| **P08** | Cambio en servidor reflejado en SQLite | `2.3`, `5.4` | `11.5`, `13.5`, `13.8` | `14.4` |
| **P09** | Backend detenido con Internet activo | `3.3`, `7.3` | `10.3`, `13.1`, `13.6`, `13.8` | `14.4` |
| **P10** | Recuperación de backend sin reinstalar APK | `3.3`, `7.3` | `10.4`, `11.5`, `13.1`, `13.8` | `14.4` |
