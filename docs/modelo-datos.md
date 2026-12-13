# Modelo de Datos — RutaStock

RutaStock mantiene dos almacenes complementarios con fronteras claras: **PostgreSQL 16** (administrado con Prisma en `backend/`) actúa como fuente autoritativa del negocio, mientras **SQLite local** (versionado en `mobile/` con `PRAGMA user_version = 1`) almacena una proyección particionada por `owner_user_id` para garantizar operación offline completa y aislamiento multiusuario (`RF05`, `RF12`).

---

## 1. Modelo Central (PostgreSQL 16 / Prisma)

Definido en `backend/prisma/schema.prisma`, compuesto por **6 enumeraciones** y **8 modelos relacionales** con llaves primarias UUID (`@db.Uuid`).

### 1.1 Enumeraciones

| Enum | Valores | Uso principal |
| :--- | :--- | :--- |
| `Role` | `ADMINISTRADOR`, `REPARTIDOR` | Control de acceso RBAC y alcance de consultas. |
| `RecordStatus` | `ACTIVO`, `INACTIVO` | Vigencia de usuarios, tiendas y productos. |
| `OrderStatus` | `PENDIENTE`, `ENTREGADO`, `NO_ENTREGADO`, `INCIDENCIA` | Ciclo de vida oficial del pedido. |
| `RouteStatus` | `PLANIFICADA`, `EN_PROGRESO`, `COMPLETADA` | Estado de la ruta asignada. |
| `VisitStatus` | `PENDIENTE`, `VISITADA`, `OMITIDA` | Estado de visita de cada parada en ruta. |
| `DeliveryResult` | `ENTREGADO`, `NO_ENTREGADO`, `INCIDENCIA` | Resultado inmutable registrado en una entrega. |

### 1.2 Tablas, Relaciones e Índices

| Modelo (Tabla) | Claves únicas / PK | Índices clave | Propósito |
| :--- | :--- | :--- | :--- |
| `User` (`users`) | `id`, `email` | — | Cuentas del sistema con `password_hash` (`bcrypt`), `role` y `status`. |
| `Store` (`stores`) | `id`, `code` | `(zone, status)` | Puntos de venta minoristas con dirección, referencia y contacto. |
| `Product` (`products`) | `id`, `sku` | `(status)` | Catálogo con unidad comercial y `unit_price` (`Decimal(10,2)`). |
| `Order` (`orders`) | `id`, `order_number` | `(assigned_driver_id, status)`, `(store_id)` | Pedidos asignados a un repartidor y tienda con `total_amount` (`Decimal(12,2)`). |
| `OrderItem` (`order_items`) | `id`, `(order_id, product_id)` | — | Líneas de producto por pedido (`onDelete: Cascade` desde `Order`). |
| `Route` (`routes`) | `id`, `code` | `(driver_id, route_date, status)` | Hoja de ruta operativa del repartidor por fecha. |
| `RouteStop` (`route_stops`) | `id`, `(route_id, stop_order)` | `(route_id, visit_status)` | Paradas ordenadas de una ruta (`onDelete: Cascade` desde `Route`). |
| `Delivery` (`deliveries`) | `id`, `idempotency_key` (`@unique @db.Uuid`) | `(order_id)`, `(driver_id, confirmed_at)` | Registro oficial de entrega confirmado por el servidor con `recorded_at` y `confirmed_at`. |

### 1.3 Datos Semilla Idempotentes (`backend/prisma/seed.ts`)

La semilla crea un escenario realista de distribución minorista con UUIDs deterministas:

- **1 administrador**: `admin@rutastock.local` (para validar cambios remotos en `P08`).
- **2 repartidores independientes** (para validar aislamiento `RF12`):
  - `carlos.mendoza@rutastock.local` — Ruta Norte (5 paradas, 5 tiendas, 6 pedidos).
  - `elena.vasquez@rutastock.local` — Ruta Sur (3 paradas, 3 tiendas distintas, 3 pedidos).
- **8 tiendas minoristas** y **12 productos** con SKU, unidad y precio real.

---

## 2. Esquema Local SQLite (`v001_initial`)

Definido en `mobile/src/database/migrations/v001_initial.ts` y administrado por `DatabaseClient`:

- **Modo transaccional**: `PRAGMA journal_mode = WAL;`
- **Integridad referencial**: `PRAGMA foreign_keys = ON;`
- **Control de versión**: `PRAGMA user_version = 1`
- **Particionamiento multiusuario**: las 9 tablas operativas incluyen `owner_user_id` en su llave primaria compuesta o índice para evitar mezcla de datos entre cuentas (`RF12`).

| N.º | Tabla SQLite | Clave primaria / Restricciones | Índices | Propósito |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `local_users_profile` | `PRIMARY KEY (user_id)` | — | Perfil local del usuario para arranque offline (`P04`). |
| 2 | `stores` | `PRIMARY KEY (owner_user_id, id)` | `idx_stores_owner_name` | Tiendas del alcance del repartidor con búsqueda local rápida. |
| 3 | `products` | `PRIMARY KEY (owner_user_id, id)` | `idx_products_owner_name` | Catálogo de productos disponible sin conexión. |
| 4 | `orders` | `PRIMARY KEY (owner_user_id, id)`, `sync_origin` | `idx_orders_owner_status`, `idx_orders_owner_store` | Pedidos asignados con estado oficial y resumen de tienda. |
| 5 | `order_items` | `PRIMARY KEY (owner_user_id, id)`, `FK -> orders ON DELETE CASCADE` | `idx_order_items_owner_order` | Detalle de productos por pedido para consulta offline (`P05`). |
| 6 | `routes` | `PRIMARY KEY (owner_user_id, id)` | — | Cabecera de la ruta vigente del repartidor. |
| 7 | `route_stops` | `PRIMARY KEY (owner_user_id, id)`, `FK -> routes ON DELETE CASCADE` | `idx_route_stops_owner_order` | Paradas ordenadas por `stop_order` con estado de visita. |
| 8 | `deliveries` | `PRIMARY KEY (owner_user_id, id)`, `UNIQUE (owner_user_id, idempotency_key)` | — | Entregas confirmadas por el backend y cacheadas localmente. |
| 9 | `sync_metadata` | `PRIMARY KEY (owner_user_id, scope)` | — | Registro de `last_sync_at`, `last_attempt_at`, `last_status` y último error (`RF10`). |
| 10 | `pending_operations` | `PRIMARY KEY (client_operation_id)` | `idx_pending_ops_owner_status` | Reservada para la extensión opcional Nivel 3 (inactiva con `EXPO_PUBLIC_ENABLE_OFFLINE_WRITE_QUEUE=false`). |

---

## 3. Armonización 1:1 de Idempotencia (`idempotencyKey` ↔ `client_operation_id`)

Para prevenir entregas duplicadas ante reintentos de red o futuras operaciones diferidas, el identificador UUID v4 generado en el cliente mantiene correspondencia exacta **1:1** entre capas:

| Capa | Ubicación | Campo | Restricción |
| :--- | :--- | :--- | :--- |
| Contrato HTTP | `POST /api/deliveries` (`CreateDeliveryRequestDto`) | `idempotencyKey` | UUID v4 obligatorio. |
| PostgreSQL / Prisma | Tabla `deliveries` (`Delivery.idempotencyKey`) | `idempotency_key` | `@unique @db.Uuid`. |
| SQLite local (entregas) | Tabla `deliveries` | `idempotency_key` | `UNIQUE (owner_user_id, idempotency_key)`. |
| SQLite local (Nivel 3) | Tabla `pending_operations` | `client_operation_id` | `PRIMARY KEY NOT NULL`. |

---

## 4. Purga Atómica de Usuario (`UserPurgeDao` — `RF12`)

Al cerrar sesión (`LogoutUseCase`) o al detectar un cambio de cuenta durante el inicio de sesión, `UserPurgeDao.purgeUserData(ownerUserId)` elimina de forma atómica todos los registros locales del usuario dentro de una sola transacción (`runInTransaction`), respetando estrictamente el orden **hijas antes que padres** para cumplir `PRAGMA foreign_keys = ON`:

1. `pending_operations` (`owner_user_id`)
2. `deliveries` (`owner_user_id`)
3. `order_items` (`owner_user_id`)
4. `route_stops` (`owner_user_id`)
5. `orders` (`owner_user_id`)
6. `routes` (`owner_user_id`)
7. `stores` (`owner_user_id`)
8. `products` (`owner_user_id`)
9. `sync_metadata` (`owner_user_id`)
10. `local_users_profile` (`user_id`)

Inmediatamente después del `COMMIT`, `SessionVault` elimina el JWT y los metadatos de sesión almacenados en `Expo SecureStore`, garantizando cero rastros entre repartidores (`RF12`).
