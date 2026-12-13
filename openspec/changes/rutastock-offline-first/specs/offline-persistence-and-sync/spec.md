# Especificación: offline-persistence-and-sync

## Propósito

Define la sonda de salud remota, la persistencia relacional en SQLite con metadatos por usuario, la lectura Local-First, la sincronización transaccional atómica y la máquina explícita de 5 estados de conectividad y disponibilidad (`RF05`–`RF10`, `RNF01`, `RNF03`, `RNF06`, `RNF08`, `P03`–`P05`, `P07`–`P10`).

| Ámbito | Responsabilidad | Requisitos |
| :--- | :--- | :--- |
| **Backend** | `GET /api/health` con verificación de PostgreSQL, marcas temporales ISO-8601 consistentes y frontera opcional `GET /api/sync/changes`. | `RF08`, `RNF03`, `P09`, `P10` |
| **Frontend** | Esquema SQLite + metadatos (`last_sync_at`, `user_id`), lectura Local-First, transacciones con `ROLLBACK`, sync manual/reconexión y máquina de 5 estados. | `RF05`–`RF10`, `RNF01`, `RNF06`, `RNF08` |

## ADDED Requirements

### Requirement: [Backend] Sonda rápida de disponibilidad y consistencia temporal

El Backend MUST exponer `GET /api/health` para comprobar en tiempo acotado la salud del proceso y la conexión activa con PostgreSQL, devolviendo HTTP `200` cuando esté operativo o HTTP `503` ante fallo de base de datos, junto con marca temporal UTC ISO-8601. Todos los endpoints sincronizables SHALL incluir marcas de actualización consistentes (`RNF03`), y el Backend MAY exponer `GET /api/sync/changes` como extensión incremental sin reemplazar la sincronización completa de la versión base.

#### Scenario: Diagnóstico de servidor operativo frente a fallo de base de datos

- DADO el cliente móvil verificando disponibilidad del servicio remoto
- CUANDO invoca `GET /api/health` con PostgreSQL activo o caído
- ENTONCES el Backend responde HTTP `200` con estado saludable o HTTP `503` ante indisponibilidad de persistencia

### Requirement: [Frontend] Persistencia relacional SQLite con metadatos de sincronización

El Frontend MUST persistir en SQLite perfil, tiendas, productos, pedidos, líneas de pedido, ruta activa y metadatos técnicos (`user_id`, `last_sync_at`, marcas por entidad y `PRAGMA user_version`) (`RF05`). Los registros SHALL sobrevivir al cierre completo del proceso y al reinicio del dispositivo sin red (`RF06`, `P04`).

#### Scenario: Conservación íntegra tras cierre forzado y reapertura offline

- DADO un lote de tiendas, productos, ruta y pedidos guardado en SQLite tras una sincronización exitosa
- CUANDO el sistema operativo cierra completamente la aplicación y el usuario la abre sin Internet
- ENTONCES SQLite conserva todos los registros y `last_sync_at` disponibles para consulta inmediata (`P04`, `P05`)

### Requirement: [Frontend] Estrategia de lectura Local-First no bloqueante

Todo repositorio de lectura del Frontend MUST resolver primero desde SQLite para renderizar de inmediato la información disponible sin bloquear la interfaz esperando red (`RF07`, `RNF01`, `RNF06`), disparando actualización remota en segundo plano o manual únicamente cuando exista conectividad.

#### Scenario: Apertura inmediata de vistas con latencia alta o caída remota

- DADO que existen datos previos en SQLite y la red presenta alta latencia o corte
- CUANDO el repartidor abre `Pedidos`, `Tiendas`, `Mi ruta` o `Productos`
- ENTONCES la pantalla muestra de inmediato los registros locales junto con la marca de última sincronización exitosa (`RF10`)

### Requirement: [Frontend] Sincronización transaccional atómica, manual y por reconexión

El Frontend MUST permitir sincronización manual desde la interfaz y sincronización al restablecer comunicación (`RF09`, `P07`, `P08`). El gestor de sincronización SHALL validar la estructura de las respuestas antes de escribir y ejecutar toda actualización dentro de una transacción SQLite atómica; si ocurre timeout, error HTTP o payload incompleto/inválido, MUST ejecutar `ROLLBACK`, conservar intacto el snapshot local previo y NO modificar `last_sync_at` (`RNF08`).

#### Scenario: Reflejo local de modificación realizada en el servidor

- DADO un cambio efectuado en PostgreSQL sobre un pedido o tienda asignada y recuperación de Internet
- CUANDO el repartidor ejecuta sincronización manual o automática al reconectar
- ENTONCES el Frontend persiste atómicamente los nuevos datos en SQLite, actualiza `last_sync_at` y refresca la UI (`P07`, `P08`)

#### Scenario: Rollback ante respuesta parcial o fallo a mitad de sincronización

- DADO un snapshot válido en SQLite con fecha `T1`
- CUANDO una sincronización recibe un JSON corrupto, incompleto o sufre corte de red intermedio
- ENTONCES el Frontend ejecuta `ROLLBACK`, mantiene íntegros los datos previos con `last_sync_at = T1` y pasa a `Error de sincronización`

### Requirement: [Frontend] Máquina explícita de cinco estados de conectividad y disponibilidad

El Frontend MUST combinar la detección de red del dispositivo con la verificación con timeout finito contra `GET /api/health` para distinguir y mostrar visiblemente cinco estados (`RF08`): `Online`, `Offline`, `Backend no disponible`, `Sincronizando` y `Error de sincronización`.

#### Scenario: Diferenciación entre modo avión y caída del Backend con Internet activo

- DADO el dispositivo operando normalmente
- CUANDO pierde toda red (`P03`) o mantiene Internet activo mientras el Backend está detenido (`P09`)
- ENTONCES el Frontend muestra `Offline` en el primer caso y `Backend no disponible` en el segundo, manteniendo habilitada la lectura local

#### Scenario: Recuperación automática del Backend sin reinstalar la APK

- DADO el Frontend en estado `Backend no disponible` o `Error de sincronización`
- CUANDO el Backend vuelve a responder `200` en `GET /api/health` y se ejecuta actualización
- ENTONCES el Frontend transiciona a `Sincronizando` y luego a `Online` sin requerir reinstalación ni reinicio limpio (`P10`)
