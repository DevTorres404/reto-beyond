# Arquitectura del Sistema — RutaStock

RutaStock es una plataforma cliente-servidor **offline-first** para la distribución minorista. Su cliente Android se distribuye como una **APK autónoma** construida con React Native, Expo y TypeScript que resuelve toda lectura operativa desde **SQLite transaccional**, separa las capas de presentación e infraestructura mediante reglas estáticas de ESLint y delega en un backend central (**NestJS + Prisma + PostgreSQL 16**) la autoridad exclusiva de autenticación JWT, control de acceso por roles e idempotencia en la confirmación de entregas.

---

## 1. Visión General de Capas

El repositorio se organiza como un monorrepositorio con frontera estricta entre cliente y servidor:

| Componente | Ubicación | Responsabilidad principal |
| :--- | :--- | :--- |
| **Frontend Móvil Android** | `mobile/` | Aplicación offline-first empaquetada como `.apk`, almacenamiento SQLite (`WAL`) y bóveda de sesión `SecureStore`. |
| **Backend Central** | `backend/` | API REST NestJS con prefijo `/api`, Swagger/OpenAPI 3, autenticación JWT, RBAC y persistencia ACID en PostgreSQL 16. |
| **Documentación y Evidencias** | `docs/`, `evidence/` | Contratos técnicos, colección Postman, protocolo de pruebas y evidencias de dispositivo. |

---

## 2. Diagrama de Arquitectura

```mermaid
flowchart TD
    subgraph DEVICE["Dispositivo Android (APK Autónoma — mobile/)"]
        APP["app/ (9 Pantallas Expo Router)"]
        FEAT["src/features/ (Vistas y Componentes de Dominio)"]
        UC["src/use-cases/ (Orquestación de Casos de Uso)"]
        REPO["src/repositories/ (Repositorios Local-First)"]
        SYNC["src/sync/ (ConnectivityAndSyncManager — 5 Estados)"]
        HTTP["src/services/http/ (HttpClient + AbortController)"]
        SQLITE[("src/database/ (SQLite WAL + PRAGMA user_version = 1)")]
        SEC[("src/services/security/ (Expo SecureStore)")]

        APP --> FEAT
        FEAT --> UC
        FEAT --> SYNC
        UC --> REPO
        UC --> SEC
        REPO --> SQLITE
        REPO --> HTTP
        SYNC --> HTTP
        SYNC --> SQLITE
        HTTP --> SEC
    end

    subgraph EDGE["Borde Seguro HTTPS"]
        CF["Cloudflare Tunnel (TLS / HTTPS Público)"]
    end

    subgraph SERVER["Backend Central (backend/)"]
        NEST["NestJS REST API (/api + Swagger /api/docs)"]
        GUARDS["JwtAuthGuard + RolesGuard + ValidationPipe"]
        MODS["Módulos: Health, Auth, Users, Stores, Products, Orders, Routes, Deliveries"]
        PRISMA["PrismaService (Transacciones ACID)"]
        PG[("PostgreSQL 16")]

        NEST --> GUARDS
        GUARDS --> MODS
        MODS --> PRISMA
        PRISMA --> PG
    end

    HTTP <-->|"HTTPS JSON + Bearer JWT"| CF
    CF <-->|"HTTP interno"| NEST
```

---

## 3. Regla de Dependencia Unidireccional y Control en ESLint

En `mobile/`, el flujo de dependencias es estrictamente unidireccional:

`app/` → `src/features/` → `src/use-cases/` → `src/repositories/` → `{ src/database/, src/sync/, src/services/http/, src/services/security/ }`

Para evitar el acoplamiento de la interfaz de usuario a la red o a la base de datos local (`RNF04`), la configuración `mobile/.eslintrc.cjs` aplica la regla `no-restricted-imports` con nivel `error` sobre `app/**/*.{ts,tsx}` y `src/features/**/*.{ts,tsx}`:

| Recurso restringido en UI | Motivo arquitectónico | Acceso permitido |
| :--- | :--- | :--- |
| `expo-sqlite` | Impide consultas SQL directas desde pantallas o componentes. | Únicamente vía `src/database/` y `src/repositories/`. |
| `expo-secure-store` | Evita exposición o manipulación directa de tokens en vistas. | Únicamente vía `SessionVault` y `src/use-cases/`. |
| `**/services/http/**`, `**/HttpClient` | Garantiza lecturas Local-First y evita llamadas HTTP bloqueantes en la UI. | Únicamente vía `src/repositories/` y `src/sync/`. |

---

## 4. Estructura Modular del Backend (`backend/`)

| Módulo | Responsabilidad | Autoridad |
| :--- | :--- | :--- |
| `HealthModule` | Sonda pública `GET /api/health` con `SELECT 1` en PostgreSQL y `serverTime` UTC. | Disponibilidad de servidor y BD. |
| `AuthModule` y `UsersModule` | Login con `bcryptjs`, emisión JWT (`sub`, `role`, `expiresAt`), perfil vigente y logout idempotente. | Identidad y estado `ACTIVO`. |
| `Common` | `JwtAuthGuard`, `RolesGuard`, `@Public()`, `@Roles()`, `@CurrentUser()`, `AllExceptionsFilter` y `SanitizedLoggerService`. | Seguridad transversal sin fugas de credenciales (`RNF10`). |
| `StoresModule` y `ProductsModule` | Catálogo de tiendas asignadas y productos con precios normalizados. | Datos maestros de distribución. |
| `OrdersModule` y `RoutesModule` | Pedidos asignados con ítems y ruta vigente ordenada por `stopOrder ASC`. | Planificación operativa por repartidor. |
| `DeliveriesModule` | Confirmación transaccional `POST /api/deliveries` con `idempotencyKey` único. | Única autoridad de cierre de pedidos y visitas (`RF11`). |

---

## 5. Decisiones Arquitectónicas Clave (ADRs)

| ID | Área | Decisión | Justificación |
| :--- | :--- | :--- | :--- |
| **ADR-01** | Plataforma móvil y APK | React Native + Expo Prebuild / EAS Build + TypeScript estricto. | Unifica TypeScript entre cliente y servidor; empaqueta activos dentro de una `.apk` autónoma sin Expo Go ni Metro (`RF01`, `RNF11`). |
| **ADR-02** | Persistencia y seguridad local | `expo-sqlite` (`WAL`, `foreign_keys = ON`) + `expo-secure-store`. | Soporta consultas relacionales filtradas, aislamiento por `owner_user_id` y `ROLLBACK` atómico; mantiene el JWT cifrado en Android Keystore (`RF05`, `RNF07`, `RNF08`). |
| **ADR-03** | Acceso a datos y conectividad | Repositorios Local-First + máquina de 5 estados (`NetInfo` + `/api/health`). | Renderizado inmediato desde SQLite y distinción precisa entre dispositivo sin red y backend caído (`RF07`–`RF09`, `P09`, `P10`). |
| **ADR-04** | Backend y autoridad de estado | NestJS + Prisma + PostgreSQL 16 + JWT/RBAC + `idempotencyKey`. | Contratos validados, OpenAPI 3 automático, aislamiento por repartidor y entregas idempotentes ante reintentos (`RF04`, `RNF03`). |
| **ADR-05** | Escritura offline y extensibilidad | Degradación controlada obligatoria (`RF11`) + frontera `PendingOperationQueue` detrás de flag. | Evita falsos positivos de entrega offline (`P06`) y deja preparada la tabla `pending_operations` para un futuro Nivel 3 sin rediseño. |

---

## 6. Referencias Cruzadas

- [Modelo de datos central y local](./modelo-datos.md)
- [Documentación de la API REST](./api.md)
- [Estrategia offline-first y máquina de estados](./estrategia-offline.md)
- [Resultados de pruebas y protocolo P01–P10](./pruebas.md)
