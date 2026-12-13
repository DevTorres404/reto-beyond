# Propuesta: RutaStock — Plataforma Móvil Offline-First de Distribución Minorista

**RutaStock** es una solución cliente-servidor diseñada bajo arquitectura **Offline-First** para gestionar la distribución y entrega de productos a tiendas minoristas en zonas con conectividad intermitente o nula. Este cambio establece la primera versión completa del sistema —dividida explícitamente entre **Frontend (Aplicación Móvil Android)** y **Backend (API REST + Base de Datos Central)**— para satisfacer de extremo a extremo los requisitos funcionales (`RF01`–`RF12`), atributos de calidad (`RNF01`–`RNF11`), pruebas de supervivencia (`P01`–`P10`) y entregables del reto académico *Beyond The Browser*.

---

## 1. Intención y Problema de Negocio

### Problema Operativo
Durante los recorridos de abastecimiento a tiendas, minimercados y comercios minoristas, el personal de reparto enfrenta condiciones que invalidan el modelo tradicional de cliente móvil dependiente de conexión permanente:

- **Zonas sin cobertura o con red inestable**: impiden consultar la hoja de ruta, el detalle de los pedidos asignados, direcciones de clientes y catálogo de productos cuando la interfaz consulta directamente al servidor.
- **Indisponibilidad temporal del servidor central**: aun con acceso a Internet móvil o Wi-Fi, caídas, despliegues o latencias altas en el backend bloquean la operación en campo si no existe desacoplamiento local.
- **Falsos positivos en confirmaciones críticas**: registrar una entrega como completada sin validación ni persistencia real en el servidor central genera discrepancias graves de inventario, cobro y despacho entre el repartidor y la administración.
- **Riesgo de exposición de datos en dispositivos compartidos**: el almacenamiento local persistente sin aislamiento ni limpieza segura al cerrar sesión expone rutas y clientes asignados a otros usuarios del mismo terminal Android.

### Alineación con la Matriz de Evaluación (*Beyond The Browser*)

El diseño prioriza desde la primera iteración la autonomía local, la persistencia en SQLite y el empaquetado Android independiente, que concentran el **65 %** de la evaluación total:

| Criterio de evaluación | Ponderación | Respuesta arquitectónica en RutaStock |
| :--- | :---: | :--- |
| Funcionamiento y navegación sin conexión | **25 %** | Arranque autónomo tras cierre completo (`P04`) y consulta Local-First de rutas, tiendas, pedidos y productos (`P03`, `P05`). |
| Persistencia local y actualización de información | **20 %** | Base local SQLite transaccional con metadatos de sincronización, actualización manual/automática y marca de última sincronización (`P07`, `P08`). |
| Desarrollo móvil, compilación e instalación de APK | **20 %** | Compilación temprana y distribución de APK Android independiente sin Expo Go, IDE ni servidor de desarrollo (`P01`). |
| Arquitectura, autenticación e integración remota | **15 %** | Patrón Repositorio por capas en móvil + API REST real en NestJS/Prisma/PostgreSQL con autenticación JWT y control de roles (`P02`). |
| Resiliencia, gestión de fallos y recuperación | **10 %** | Distinción explícita entre red caída y backend no disponible (`P09`, `P10`), timeouts finitos y degradación controlada en entregas (`P06`). |
| Experiencia de usuario y organización | **5 %** | 9 pantallas conectadas, indicadores visibles de estado de sincronización y retroalimentación clara de errores. |
| Documentación, repositorio y defensa técnica | **5 %** | Repositorio público estructurado, evidencias `P01`–`P10`, Release con APK, video demostrativo (5–8 min) y PDF único verificado. |

---

## 2. Alcance

### 2.1 En Alcance — Frontend (Aplicación Móvil Android — `mobile/`)

- **Stack y empaquetado autónomo**: aplicación móvil en **React Native + Expo + TypeScript**, compilada desde etapas tempranas como **APK instalable en Android** (mediante EAS Build / compilación nativa Android) capaz de iniciar y operar con todos sus activos empaquetados localmente, sin depender de Expo Go, Metro Bundler ni herramientas de desarrollo (`RF01`, `RNF11`).
- **Sistema de navegación con 9 pantallas funcionales** (superando el mínimo obligatorio de 5 pantallas de `RF02`):
  1. **Inicio de sesión**: autenticación contra el backend y validación de política de sesión para acceso offline posterior.
  2. **Inicio / Resumen operativo**: indicadores de ruta activa, conteo de pedidos por estado, entregas confirmadas y estado global de conectividad/sincronización.
  3. **Mi ruta**: listado ordenado de paradas y visitas asignadas al repartidor.
  4. **Tiendas**: listado de establecimientos descargados con búsqueda local instantánea sobre SQLite.
  5. **Detalle de tienda**: información comercial, dirección, contacto y pedidos asociados al establecimiento.
  6. **Pedidos**: listado de pedidos asignados con filtrado local por estado (`PENDIENTE`, `ENTREGADO`, `INCIDENCIA`/`NO_ENTREGADO`).
  7. **Detalle de pedido**: líneas de productos, cantidades, precios, totales, tienda destino y acción de registro de entrega sujeta a confirmación remota.
  8. **Productos**: catálogo local distribuido y vista de detalle (código, descripción, unidad, precio, estado).
  9. **Sincronización y configuración**: diagnóstico de conectividad y servidor, fecha/hora de última sincronización exitosa, botón de actualización manual y cierre de sesión seguro.
- **Arquitectura en capas con patrón Repositorio** (`RNF04`):
  `Presentación (Pantallas y Componentes UI) -> Casos de uso / Hooks de dominio -> Repositorios -> Fuentes de datos (SQLite + Gestor de sincronización HTTP + Expo SecureStore)`. Las pantallas nunca ejecutan peticiones HTTP directas.
- **Estrategia de lectura Local-First y persistencia SQLite** (`RF05`, `RF06`, `RF07`, `RNF01`, `RNF08`):
  - Descarga inicial posterior al inicio de sesión que almacena en SQLite perfil, tiendas, productos, pedidos, detalles de pedido, ruta activa y metadatos técnicos (`last_sync_at`, `user_id`, marcas de actualización por entidad).
  - Resolución inmediata desde SQLite al abrir cualquier listado o detalle —incluso tras forzar el cierre total de la aplicación y reabrirla en modo avión—, lanzando actualización remota en segundo plano o bajo demanda sin bloquear la interfaz ni sobrescribir registros válidos ante fallos.
- **Máquina explícita de 5 estados de conectividad y disponibilidad** (`RF08`, `RF09`, `RF10`):
  - `Online`: conectividad activa y backend verificado; lecturas, sincronización y registro de entregas habilitados.
  - `Offline`: dispositivo sin acceso a red; navegación y consultas 100 % operativas sobre SQLite, confirmaciones remotas bloqueadas con aviso claro.
  - `Backend no disponible`: dispositivo con acceso a Internet, pero el servidor remoto no responde, excede el timeout o devuelve error 5xx; se conserva la operación local informando fallo específico del servicio remoto.
  - `Sincronizando`: descarga o actualización en curso con indicador visual no bloqueante sobre las vistas de consulta.
  - `Error de sincronización`: fallo durante la actualización remota; se preserva intacto el último snapshot local válido y su fecha de última sincronización exitosa, ofreciendo reintento manual.
- **Degradación controlada en entregas** (`RF11`): la acción de registrar resultado de entrega exige confirmación explícita del backend; ante modo avión, timeout o caída del servidor, la aplicación informa la imposibilidad de confirmar y mantiene el estado previo sin simular éxito.
- **Seguridad y cierre de sesión con aislamiento por usuario** (`RF03`, `RF12`, `RNF07`): almacenamiento de token JWT exclusivamente en `Expo SecureStore` y ejecución de rutina atómica de cierre de sesión que invalida credenciales locales y limpia/aísla los registros SQLite asociados al usuario saliente.

### 2.2 En Alcance — Backend (API REST + Base de Datos Central — `backend/`)

- **Stack y persistencia central**: API REST construida con **NestJS + TypeScript**, **Prisma ORM** y **PostgreSQL**, estructurada por módulos de dominio, validación estricta de DTOs, manejo uniforme de excepciones HTTP y documentación interactiva **OpenAPI / Swagger** (`RNF03`, `RNF04`).
- **Autenticación JWT y autorización por roles** (`RF03`, `RNF07`):
  - Hash seguro de contraseñas (bcrypt/argon2), emisión y validación de JWT, y guardias de autorización por rol en servidor (`Repartidor` para operación móvil de rutas/entregas; `Administrador` para aprovisionamiento y consulta global).
  - Filtrado de alcance en servidor para garantizar que cada repartidor solo consulte tiendas, rutas y pedidos autorizados.
- **Contratos REST reales de lectura, escritura y salud** (`RF04`):
  - **Salud y disponibilidad**: `GET /api/health` (verificación rápida de proceso y conexión a PostgreSQL para diferenciar conectividad de red frente a disponibilidad del backend).
  - **Autenticación y sesión**: `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`.
  - **Tiendas**: `GET /api/stores`, `GET /api/stores/:id`.
  - **Productos**: `GET /api/products`, `GET /api/products/:id`.
  - **Pedidos y rutas**: `GET /api/orders/assigned`, `GET /api/orders/:id`, `GET /api/routes/current`.
  - **Entregas (escritura remota obligatoria)**: `POST /api/deliveries` para registrar el resultado de entrega/visita sobre un pedido asignado.
- **Autoridad de estado e idempotencia básica**: el backend actúa como única autoridad sobre transiciones de estado de pedidos y entregas, rechazando transiciones inválidas, pedidos no asignados al repartidor autenticado o registros duplicados (mediante clave de idempotencia o restricción transaccional por pedido/operación).
- **Migraciones y semillas de datos reales (`prisma/seed.ts`)**: aprovisionamiento reproducible de una empresa distribuidora con usuarios (`Administrador` y al menos dos cuentas `Repartidor` para probar aislamiento de sesión), catálogo de productos reales, tiendas minoristas, rutas del día y pedidos con líneas de detalle.

### 2.3 Entregables Transversales y de Evaluación (`docs/`, `evidence/`, Repositorio)

- Configuración limpia mediante `.env.example` sin credenciales ni secretos en control de versiones (`RNF07`).
- Documentación técnica completa (`README.md`, diagramas de arquitectura, modelo de datos, contratos API, estrategia offline y matriz de evidencias `P01`–`P10`).
- Publicación de APK funcional en **GitHub Releases**, video de defensa técnica (5 a 8 minutos) y documento PDF único (`GrupoXX_BeyondTheBrowser.pdf`) con enlaces públicos verificados en sesión privada.

### 2.4 Fuera de Alcance (Non-Goals) y Mejoras Opcionales Delimitadas

- **Excluido de la versión 1**:
  - Pasarela de pagos, cobros electrónicos, facturación electrónica o módulos contables/tributarios.
  - Rastreo GPS en tiempo real, cartografía externa u optimización algorítmica avanzada de rutas.
  - Arquitectura multiempresa (multi-tenant complejo); la v1 opera sobre una única empresa distribuidora.
  - Panel web administrativo con interfaz gráfica completa (el rol `Administrador` opera vía semillas/endpoints API).
  - Compilaciones para iOS o escritorio y sincronización colaborativa en tiempo real por WebSockets.
- **Mejora opcional estrictamente delimitada — Nivel 3 (Escritura Offline con Cola Persistente)**:
  - El registro offline de entregas mediante tabla local `pending_operations` (con `client_operation_id` UUID, estado explícito `PENDIENTE` diferenciado de `SINCRONIZADA`, envío diferido al reconectar e integración opcional con `GET /api/sync/changes`) **no forma parte del camino crítico inicial**.
  - **Regla de activación**: solo podrá abordarse después de haber implementado, compilado en APK y verificado íntegramente `RF01`–`RF12` y el protocolo `P01`–`P10`.

---

## 3. Capacidades (Contrato para `sdd-spec`)

### Nuevas Capacidades (New Capabilities)

- `auth-and-session`: Autenticación JWT contra el backend, persistencia segura de sesión en `Expo SecureStore`, política de acceso y arranque en frío sin conexión con sesión previamente inicializada, autorización por roles (`Repartidor`, `Administrador`) y cierre de sesión con limpieza/aislamiento de datos locales en SQLite (`RF03`, `RF06`, `RF12`, `RNF07`).
- `catalog-routes-orders`: Modelo de dominio, endpoints REST con datos reales (tiendas, productos, pedidos asignados, detalle de pedido y ruta vigente) y navegación móvil funcional a través de las vistas de resumen, ruta, tiendas, pedidos y catálogo con búsqueda y filtros locales (`RF02`, `RF04`, `RF07`, `RNF03`, `RNF05`).
- `offline-persistence-and-sync`: Persistencia relacional en SQLite con metadatos por usuario, patrón Repositorio con estrategia de lectura Local-First, sincronización transaccional no destructiva (manual y al reconectar), visualización de última actualización exitosa y máquina de 5 estados (`Online`, `Offline`, `Backend no disponible`, `Sincronizando`, `Error de sincronización`) respaldada por `/api/health` (`RF05`, `RF06`, `RF07`, `RF08`, `RF09`, `RF10`, `RNF01`, `RNF06`, `RNF08`).
- `deliveries-and-resilience`: Operación remota de registro de entregas (`POST /api/deliveries`) con autoridad de estado e idempotencia básica en servidor, degradación controlada sin falsos positivos ante falta de red o caída del backend, manejo de timeouts/errores HTTP/respuestas inválidas, observabilidad sin secretos y frontera opcional para cola de escritura Nivel 3 (`RF04`, `RF11`, `RNF02`, `RNF08`, `RNF10`).
- `android-packaging-and-survival`: Compilación temprana y reproducible de APK Android autónoma (sin Expo Go ni servidor de desarrollo), gestión de configuración por entorno, cumplimiento verificable del protocolo `P01`–`P10` y preparación de entregables finales del reto (`RF01`, `RNF04`, `RNF09`, `RNF11`).

### Capacidades Modificadas (Modified Capabilities)

- Ninguna (proyecto en estado greenfield; `openspec/specs/` no contiene especificaciones previas).

---

## 4. Enfoque Técnico

1. **Separación estricta Frontend / Backend en monorrepositorio**:
   - `backend/` encapsula la lógica central de negocio, seguridad, integridad referencial en PostgreSQL (vía Prisma) y contratos REST versionados/documentados con Swagger.
   - `mobile/` implementa una arquitectura limpia pragmática donde la interfaz observa estados expuestos por casos de uso/hooks, y toda operación de datos atraviesa repositorios de dominio (`AuthRepository`, `StoreRepository`, `ProductRepository`, `OrderRepository`, `RouteRepository`, `DeliveryRepository`).
2. **Lectura Local-First y Sincronización Atómica**:
   - Cada consulta de pantalla lee primero desde SQLite para garantizar tiempo de respuesta inmediato y disponibilidad total en modo avión.
   - El gestor de sincronización coordina la detección de red del sistema operativo junto con una sonda de disponibilidad con timeout acotado hacia `GET /api/health`, descargando lotes completos validados e insertándolos en SQLite dentro de una transacción atómica (`BEGIN TRANSACTION ... COMMIT` / `ROLLBACK`) antes de actualizar `last_sync_at`.
3. **Autoridad del Servidor en Mutaciones**:
   - En la versión base obligatoria, `DeliveryRepository` envía `POST /api/deliveries` con un identificador de operación y timeout finito; SQLite solo actualiza el pedido a estado confirmado cuando recibe confirmación HTTP `200/201` con el payload validado del backend.
4. **Calidad y Verificación Incremental**:
   - Inicialización temprana de TypeScript estricto, ESLint y runners de pruebas (`Jest` en `backend/` y `jest-expo` en `mobile/`) junto con una compilación APK de humo en la fase fundacional para eliminar sorpresas de empaquetado nativo.

---

## 5. Áreas Afectadas

| Área / Ruta | Impacto | Componente | Descripción |
| :--- | :---: | :---: | :--- |
| `mobile/` | Nuevo | Frontend | Proyecto React Native + Expo + TypeScript, configuración Android/EAS, navegación de 9 pantallas y componentes de estado offline. |
| `mobile/src/database/` | Nuevo | Frontend | Inicialización de SQLite, migraciones locales versionadas, tablas de dominio y tabla de metadatos de sincronización por usuario. |
| `mobile/src/repositories/` y `mobile/src/sync/` | Nuevo | Frontend | Implementación del patrón Repositorio Local-First, máquina de 5 estados de conectividad/disponibilidad, cliente HTTP con timeouts y limpieza de sesión. |
| `backend/` | Nuevo | Backend | Proyecto NestJS + TypeScript con módulos `auth`, `users`, `stores`, `products`, `orders`, `routes`, `deliveries` y `health`, más OpenAPI/Swagger. |
| `backend/prisma/` | Nuevo | Backend | Esquema relacional PostgreSQL (`schema.prisma`), migraciones versionadas y script `seed.ts` con datos reales de distribución. |
| `docs/` y `evidence/` | Nuevo | Transversal | Documentación de arquitectura, modelo de datos, contratos API, estrategia offline y evidencias trazables de las pruebas `P01`–`P10`. |
| `.env.example` y `README.md` | Nuevo | Transversal | Plantillas de variables de entorno sin secretos e instrucciones reproducibles de despliegue, compilación APK y ejecución de pruebas. |

---

## 6. Riesgos y Mitigaciones

| Riesgo | Probabilidad | Impacto | Mitigación |
| :--- | :---: | :---: | :--- |
| Bloqueo tardío al compilar APK por dependencias nativas (`expo-sqlite`, `expo-secure-store`, configuración de red cleartext/HTTPS en Android) tras desarrollar solo en Expo Go. | Media | Crítico | Generar e instalar en dispositivo físico una **APK autónoma de prueba en la primera etapa técnica**, antes de construir el resto de pantallas (`RF01`, `RNF11`). |
| Corrupción o vaciado de datos locales en SQLite cuando una sincronización falla a mitad de camino o el backend devuelve payloads incompletos. | Media | Alto | Validar esquemas de respuesta antes de persistir y envolver toda escritura de sincronización en **transacciones SQLite atómicas**; ante cualquier error se ejecuta `ROLLBACK` y se preserva `last_sync_at` previo (`RNF08`). |
| Falsa asunción de disponibilidad del servidor por verificar únicamente si el teléfono tiene Wi-Fi o datos activos. | Alta | Alto | Combinar el listener de red del dispositivo con verificación explícita y timeout corto (p. ej. 5 s) contra `GET /api/health` y clasificación tipada de errores de red/HTTP (`RF08`, `P09`, `P10`). |
| Confirmación optimista indebida o duplicación de entregas ante microcortes de red en ruta. | Media | Alto | Prohibir mutación a estado confirmado sin respuesta `2xx` del backend (`RF11`) e incluir validación de transición de estado + clave de idempotencia en `POST /api/deliveries`. |
| Acceso a pedidos o tiendas de otro repartidor al cambiar de turno en el mismo dispositivo Android. | Media | Alto | Asociar datos locales al `user_id` autenticado y ejecutar purga transaccional de tablas locales + borrado en `Expo SecureStore` al cerrar sesión o detectar cambio de usuario (`RF12`). |
| Retraso en requisitos obligatorios por implementar prematuramente escritura offline compleja (Nivel 3). | Media | Alto | Congelar la cola de escritura offline como extensión opcional condicionada a superar primero el 100 % de `RF01`–`RF12` y `P01`–`P10`. |

---

## 7. Plan de Reversión (Rollback Plan)

1. **Frontend Móvil y Empaquetado APK (`mobile/`)**:
   - Mantener etiquetas Git verificadas por hito (`v0.1.0-apk-smoke`, `v0.2.0-online`, `v0.3.0-offline`, `v1.0.0`). Si una librería o cambio nativo impide compilar o iniciar la APK fuera de Metro, se revierte `mobile/package.json` y `mobile/app.json` al último tag con APK funcional comprobada.
   - Si en fase avanzada se explora la mejora opcional de Nivel 3 y presenta inconsistencias, el diseño por repositorios permite desactivar el encolado local mediante configuración y revertir inmediatamente al flujo obligatorio de degradación controlada en línea (`RF11`) sin afectar las lecturas offline.
2. **Esquema Local SQLite (`mobile/src/database/`)**:
   - Controlar la evolución del esquema mediante `PRAGMA user_version`. Si una migración local falla durante una actualización de versión, el inicializador captura el fallo, reconstruye limpiamente las tablas locales sin bloquear el arranque de la app y solicita resincronización segura desde el backend.
   - En tiempo de ejecución, cualquier sincronización fallida revierte su transacción SQLite automáticamente, restaurando el estado previo exacto.
3. **Backend y Base de Datos Central (`backend/`)**:
   - Gestionar cambios de esquema exclusivamente con migraciones versionadas de Prisma y respaldo previo de PostgreSQL antes de desplegar cambios en el entorno público de demostración.
   - Mantener compatibilidad hacia atrás en los contratos JSON consumidos por la APK publicada; ante regresión en un despliegue del backend, revertir al contenedor/commit estable previo y restaurar semilla o snapshot consistente sin requerir reinstalación de la APK en los dispositivos (`P10`).

---

## 8. Dependencias

- **Entorno de compilación y desarrollo**: Node.js LTS, gestor de paquetes consistente, cuenta/CLI de **EAS Build** o **Android SDK / Gradle** local para generar archivos `.apk` independientes.
- **Infraestructura de Backend**: instancia **PostgreSQL** (local mediante contenedor/servicio para desarrollo y desplegada con acceso **HTTPS** público para las pruebas reales desde la APK instalada en red móvil).
- **Hardware de validación**: al menos un dispositivo físico Android (o emulador sin puente Metro activo, priorizando terminal físico para `P01`, `P03`, `P04` y grabación del video de defensa).

---

## 9. Criterios de Éxito

### Frontend Móvil y Autonomía Offline (`mobile/`)
- [ ] **APK autónoma (`RF01`, `RNF11`)**: el archivo `.apk` se instala y ejecuta en un dispositivo Android físico sin Expo Go, sin IDE y sin servidor de desarrollo activo.
- [ ] **Navegación completa (`RF02`, `RNF05`)**: las 9 pantallas propuestas operan conectadas, con estados de carga finitos (`RNF06`), búsqueda/filtros locales y mensajes comprensibles.
- [ ] **Persistencia, arranque y lectura offline (`RF05`, `RF06`, `RF07`, `RNF01`)**: tras iniciar sesión y sincronizar una vez, la aplicación puede cerrarse por completo desde el sistema operativo, reabrirse en modo avión y permitir la consulta íntegra de ruta, tiendas, productos, pedidos y sus detalles desde SQLite.
- [ ] **Estados de red/servidor y sincronización (`RF08`, `RF09`, `RF10`, `RNF08`)**: la interfaz distingue visiblemente los 5 estados (`Online`, `Offline`, `Backend no disponible`, `Sincronizando`, `Error de sincronización`), muestra la fecha/hora exacta de última sincronización exitosa y conserva intactos los datos locales ante fallos o respuestas inválidas.
- [ ] **Degradación controlada y cierre de sesión (`RF11`, `RF12`)**: ningún intento de entrega sin confirmación del servidor se marca como entregado, y al cerrar sesión se eliminan tokens de `SecureStore` e información privada en SQLite impidiendo el acceso por otro usuario.

### Backend, Seguridad e Integración (`backend/`)
- [ ] **API REST real y documentada (`RF03`, `RF04`, `RNF03`)**: NestJS + Prisma + PostgreSQL sirven datos reales aprovisionados con semillas, autentican con JWT + roles (`Repartidor`, `Administrador`), exponen `/api/health` y documentan sus contratos en OpenAPI/Swagger.
- [ ] **Autoridad transaccional y seguridad (`RNF02`, `RNF07`, `RNF10`)**: `POST /api/deliveries` valida asignación, estado permitido e idempotencia básica; la comunicación pública opera bajo HTTPS, existen registros de diagnóstico sin datos sensibles y el repositorio no contiene secretos (`.env.example` verificado).

### Protocolo de Supervivencia y Entregables Académicos
- [ ] **Superación documentada de `P01` a `P10`**: evidencias verificables de instalación APK (`P01`), login y datos reales (`P02`), modo avión (`P03`), cierre total y reinicio offline (`P04`), lectura offline de listados/detalles (`P05`), intento de entrega offline rechazado con degradación controlada (`P06`), reconexión y sincronización (`P07`), reflejo local de cambio efectuado en servidor (`P08`), caída del backend con Internet activo (`P09`) y recuperación del backend sin reinstalar la APK (`P10`).
- [ ] **Entrega final completa**: repositorio público en GitHub con código de `mobile/` y `backend/`, APK descargable desde **GitHub Releases**, video demostrativo de 5 a 8 minutos y PDF único (`GrupoXX_BeyondTheBrowser.pdf`) cuyos enlaces públicos han sido validados en navegación privada.
