# Guion de Video de Demostración y Defensa Técnica — RutaStock

- **Duración objetivo**: **6 min 30 s** *(dentro del rango obligatorio de 5 a 8 minutos)*.
- **Presentador**: Jean Pierre Cedeño *(Grupo 6 — Damian Torres, Jean Cedeño, Melanie Tomalá · UPSE)*.
- **Cobertura**: cumple los **13 puntos obligatorios** de la Sección 12 de `Reto_Beyond_The_Browser.md` con demostración real en dispositivo Android físico (sin Expo Go ni servidor de desarrollo).

---

## Preparación antes de grabar (checklist de 2 minutos)

1. Tener `rutastock-v1.0.0.apk` ya instalada en el celular Android (y sesión **cerrada** para empezar desde la pantalla de inicio de sesión).
2. Tener Wi-Fi o datos móviles activos al inicio.
3. Tener abierta una terminal en la PC lista con estos dos comandos para el bloque del minuto `4:25`:
   - Detener backend (`P09`): `ssh ubuntu@server-torres "cd ~/apps/reto-beyond && docker compose stop backend"`
   - Levantar backend (`P10`): `ssh ubuntu@server-torres "cd ~/apps/reto-beyond && docker compose start backend"`
4. Credenciales a mano: `carlos.mendoza@rutastock.local` / `RutaStock2026!` (y `elena.vasquez@rutastock.local` si deseas mostrar el cambio de usuario `RF12`).

---

## Guion Cronometrado (0:00 – 6:30)

### Bloque 1 · Presentación, propósito y tecnología (`0:00 – 1:00`) — *Puntos 1 y 2*
> **En pantalla**: portada breve o el celular mostrando el ícono de **RutaStock** instalado en Android (opcional: mostrar 10 segundos el diagrama de arquitectura de `docs/arquitectura.md`).

**Texto para hablar**:
> "Hola, somos el Grupo 6 de Aplicaciones Distribuidas de la UPSE: Damian Torres, Melanie Tomalá y quien les habla, Jean Pierre Cedeño. Les presentamos **RutaStock**, una aplicación móvil **Offline-First** para repartidores que distribuyen productos a tiendas minoristas en la provincia de Santa Elena.
>
> En campo, los repartidores pierden señal o el servidor puede quedar temporalmente fuera de servicio. Si la app depende siempre de Internet, el trabajo se detiene. Por eso seleccionamos **React Native con Expo y TypeScript** para compilar una **APK Android autónoma** sin depender de Expo Go ni servidores de desarrollo, junto a **SQLite** para persistencia local duradera y **Expo SecureStore** para proteger el token de sesión. En el backend utilizamos **NestJS, Prisma ORM y PostgreSQL 16** desplegados en Docker detrás de un túnel **HTTPS** en `rutastock-api.labtorres.me`."

---

### Bloque 2 · Arquitectura y persistencia local (`1:00 – 1:50`) — *Puntos 3 y 6*
> **En pantalla**: diagrama de capas en `docs/arquitectura.md` o `README.md` (solo 30–40 segundos; no extenderse en teoría).

**Texto para hablar**:
> "Nuestra arquitectura móvil separa estrictamente las responsabilidades en capas: **Presentación**, **Casos de uso**, **Repositorios** y **Fuentes de datos**. Ninguna pantalla realiza peticiones HTTP directas —incluso lo reforzamos con reglas de ESLint—.
>
> Todas las consultas siguen una estrategia **Local-First**: los repositorios leen inmediatamente desde **SQLite** (en modo `WAL`), donde guardamos tiendas, productos, pedidos, líneas de pedido, ruta activa y metadatos de sincronización (`last_sync_at` y `owner_user_id`). Además, cada sincronización se ejecuta dentro de una **transacción atómica con `ROLLBACK`**: si falla la red o llega una respuesta inválida, jamás se corrompen ni se borran los datos locales previos. Y el token JWT vive cifrado en **Expo SecureStore**, nunca en texto plano."

---

### Bloque 3 · APK instalada, login real y consumo remoto (`1:50 – 2:40`) — *Puntos 4 y 5*
> **En pantalla (celular Android real)**:
> 1. Mostrar el escritorio de Android y abrir **RutaStock** desde su ícono (`P01`).
> 2. Iniciar sesión con `carlos.mendoza@rutastock.local` / `RutaStock2026!` (`P02`).
> 3. Mostrar **Inicio / Resumen operativo**, el estado **Online**, la hora de **Última sincronización** y abrir **Mi ruta** para mostrar las tiendas reales de Santa Elena y La Libertad (*Despensa Su Economía*, *Mantekilla Markett*, *Despensa T&D*, *Despensa 3 Hermanos*) y el botón **Abrir en Google Maps**.

**Texto para hablar**:
> "Pasamos a la demostración real en Android. Aquí ven la **APK instalada de forma independiente**, sin Metro ni Expo Go. Al abrir **RutaStock**, iniciamos sesión contra nuestro backend HTTPS real en producción con el repartidor Carlos Mendoza.
>
> El backend valida el JWT y roles, y la aplicación descarga y persiste en SQLite los datos reales de PostgreSQL: la **Ruta Santa Elena — La Libertad**, sus 4 tiendas reales, el catálogo de 12 productos y los pedidos asignados. Arriba podemos ver el estado **Online** y la fecha y hora exacta de la última sincronización exitosa."

---

### Bloque 4 · Modo avión, cierre total, lectura offline y degradación controlada (`2:40 – 4:00`) — *Puntos 7, 8 y 9*
> **En pantalla (celular Android real)**:
> 1. Bajar el panel de Android y activar **Modo Avión** (que se vea el ícono del avión en la barra superior). Volver a la app y señalar el banner **Offline** (`P03`).
> 2. Abrir apps recientes y **cerrar completamente RutaStock** (deslizar hacia arriba). Volver a abrir el ícono **con el Modo Avión todavía activo** (`P04`).
> 3. Mostrar que entra directo al resumen sin pedir login ni quedarse en blanco. Navegar por **Mi ruta**, **Tiendas** (buscar `"Despensa"`), **Detalle de tienda** y **Productos** (`P05`).
> 4. Abrir **Pedidos** → entrar a un pedido `PENDIENTE` (`ORD-2026-1001`) y mostrar que el registro de entrega está bloqueado/protegido avisando que requiere confirmación del servidor (`P06`).

**Texto para hablar**:
> "Ahora ponemos a prueba la autonomía offline. Activamos el **Modo Avión** —Wi-Fi y datos quedan completamente apagados— y la app cambia de inmediato al estado **Offline** sin bloquearse.
>
> Para demostrar persistencia real y no memoria temporal, **cerramos completamente la aplicación** desde el sistema operativo y la volvemos a abrir sin conexión. Como ven, arranca en frío validando `SecureStore` y SQLite, y entra directo a los datos guardados.
>
> Sin Internet podemos navegar toda la ruta, buscar tiendas localmente, consultar direcciones de Santa Elena, revisar el catálogo de productos y abrir el detalle de cualquier pedido, siempre mostrando la última fecha de sincronización. Y algo fundamental: si intentamos confirmar una entrega en modo avión, la aplicación aplica **degradación controlada** —bloquea la confirmación e informa que se requiere respuesta del servidor, evitando falsos positivos—."

---

### Bloque 5 · Reconexión y actualización de datos (`4:00 – 4:25`) — *Punto 10*
> **En pantalla (celular Android real)**:
> 1. Desactivar el **Modo Avión**.
> 2. Entrar a **Sincronización**, pulsar **Actualizar ahora** y señalar cómo cambia el estado a **Online** y se actualiza la hora de **Última sincronización** (`P07`).

**Texto para hablar**:
> "Al desactivar el Modo Avión y recuperar Internet, vamos a **Sincronización** y pulsamos **Actualizar ahora**. La aplicación detecta la conectividad, verifica el backend, sincroniza atómicamente en SQLite y actualiza la marca horaria de última sincronización exitosa."

---

### Bloque 6 · Indisponibilidad del Backend con Internet activo y recuperación (`4:25 – 5:20`) — *Punto 11*
> **En pantalla (PC + celular Android real)**:
> 1. En la terminal, ejecutar `docker compose stop backend` (mostrar 3 segundos que se detuvo).
> 2. En el celular (**con el ícono de Wi-Fi/4G ACTIVO**), pulsar **Actualizar ahora** en **Sincronización**. Esperar 5 segundos y mostrar el banner **Backend no disponible** (distinto de *Offline*). Navegar a **Pedidos** o **Tiendas** para demostrar que los datos locales siguen intactos (`P09`).
> 3. En la terminal, ejecutar `docker compose start backend`. Esperar 5 segundos, pulsar **Actualizar ahora** en el celular **sin reinstalar la app** y mostrar el retorno a **Online** (`P10`).

**Texto para hablar**:
> "Tener Internet no significa que el servidor esté disponible. Ahora mantenemos el Wi-Fi activo en el teléfono, pero detenemos nuestro contenedor backend en el servidor.
>
> Al pulsar **Actualizar ahora**, nuestra sonda contra `GET /api/health` vence con un timeout finito de 5 segundos y la app pasa a **Backend no disponible** —un estado distinto a *Offline*— mientras las consultas locales en SQLite siguen funcionando con normalidad.
>
> Ahora levantamos nuevamente el backend en Docker. Sin reinstalar ni reiniciar la APK, volvemos a sincronizar y la aplicación recupera la comunicación pasando limpiamente a **Online**."

---

### Bloque 7 · Funcionalidades adicionales y cierre de sesión seguro (`5:20 – 5:55`) — *Punto 12*
> **En pantalla (celular Android real)**:
> 1. Mostrar en **Mi ruta** / **Detalle de tienda** el botón **Abrir en Google Maps** (que abre la ubicación real en Santa Elena).
> 2. En **Sincronización**, mostrar la sección de **Cola de sincronización** (Nivel 3 opcional preparado) y pulsar **Cerrar sesión segura** (si da el tiempo, mencionar que al entrar con `elena.vasquez@rutastock.local` se purgan los datos previos y solo aparecen sus tiendas de La Libertad Sur).

**Texto para hablar**:
> "Como funcionalidades adicionales, incorporamos enlaces directos a **Google Maps** con ubicaciones reales de tiendas en Santa Elena y La Libertad, soporte preparado para **Nivel 3** con cola persistente `pending_operations` e idempotencia (`idempotencyKey`) más sincronización incremental en `GET /api/sync/changes`, y **cierre de sesión seguro**, que limpia `SecureStore` y purga atómicamente las tablas SQLite por usuario para proteger los datos en dispositivos compartidos."

---

### Bloque 8 · Conclusiones técnicas y dificultades encontradas (`5:55 – 6:30`) — *Punto 13*
> **En pantalla**: pantalla final de la app o el repositorio público en GitHub (`DevTorres404/reto-beyond` + Release `v1.0.0`).

**Texto para hablar**:
> "Como conclusiones técnicas, comprobamos que diseñar Offline-First desde el inicio cambia por completo la arquitectura: las pantallas nunca deben acoplarse a llamadas HTTP y cada fallo de red debe manejarse con timeouts finitos y transacciones reversibles.
>
> Entre las principales dificultades que resolvimos estuvieron la configuración del monorrepo para compilar la APK autónoma en Expo EAS (corrigiendo `.easignore` y `app.config.ts`), la normalización del prefijo `/api` en producción y la cobertura completa con **174 pruebas automatizadas en verde** entre backend y móvil. Todo el código, la documentación y la APK descargable se encuentran públicos en nuestro repositorio de GitHub. Muchas gracias."

---

## Recordatorio rápido antes de subir el video
- Verificar que la duración final esté entre **5:00 y 8:00 minutos**.
- Subirlo como **Público** o **No listado (Unlisted)** en YouTube / Google Drive (con acceso *Cualquier persona con el enlace*) y probar el enlace en una **ventana de incógnito** antes de pegarlo en `README.md` y el PDF.
