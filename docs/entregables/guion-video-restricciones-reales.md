# Guion de Video (5–8 min) — Ingeniería bajo Restricciones Reales (Temática 02)

- **Duración objetivo:** **6 min 15 s** *(rango obligatorio: 5 a 8 minutos)*.
- **Enfoque:** responde en orden exacto las **6 preguntas obligatorias** de la Sección 06 de `extra.md`, priorizando **toma de decisiones, experimentos con situación adversa y reconsideración final**.

---

### 1. ¿Qué problema intentamos resolver? (`0:00 – 0:55`)
> **En pantalla:** Portada del PDF `Grupo06_RestriccionesReales_OfflineFirst.pdf` + Tabla 1 (Restricciones reales).

**Guion:**
> "Hola, somos el Grupo 6 —Damian Torres, Melanie Tomalá y Jean Pierre Cedeño— y elegimos la **Temática 02: Aplicaciones Local-First y Offline-First**.
>
> Nuestro escenario es una distribuidora minorista de abarrotes en **Santa Elena y La Libertad**. Sus repartidores usan teléfonos Android modestos, a veces compartidos entre turnos, en zonas donde la señal móvil se corta y con un presupuesto muy ajustado: no pueden pagar licencias mensuales por usuario ni APIs de mapas costosas. Si la app depende de Internet constante, el repartidor se queda bloqueado frente a la tienda o anota entregas en papel generando descuadres. Además, ninguna entrega puede marcarse como confirmada si el servidor no la validó."

---

### 2. ¿Qué alternativas consideramos y por qué? (`0:55 – 2:00`)
> **En pantalla:** Tabla 2 del PDF (Comparativa de Alternativas A, B y C).

**Guion:**
> "Antes de programar comparamos tres alternativas con criterios de costo, infraestructura, seguridad, disponibilidad offline, mantenimiento, dependencia de terceros y crecimiento:
> - **Alternativa A (Web / WebView online):** la más barata de construir, pero inútil sin señal: en modo avión queda en blanco.
> - **Alternativa B (BaaS offline como Firebase Firestore):** resuelve rápido la sincronización, pero introduce alto *vendor lock-in*, costos variables por lecturas/escrituras y su resolución por defecto *last-write-wins* es riesgosa para entregas comerciales, además de complicar la purga estricta por usuario en teléfonos compartidos.
> - **Alternativa C (Local-First propia con backend autoalojado):** APK Android autónoma con React Native, Expo, **SQLite en modo WAL** y **Expo SecureStore**, conectada a un backend propio en Docker (**NestJS + Prisma + PostgreSQL 16**) publicado con **Cloudflare Tunnel HTTPS** a costo cloud cero."

---

### 3. ¿Qué decisión tomamos inicialmente? (`2:00 – 2:40`)
> **En pantalla:** Diagrama de arquitectura o resumen de la Alternativa C.

**Guion:**
> "Elegimos inicialmente la **Alternativa C**, aplicando una estrategia **Local-First** obligatoria para lecturas (rutas, tiendas de Santa Elena, productos y pedidos siempre desde SQLite), transacciones atómicas con `ROLLBACK` para no corromper datos locales, y confirmación de entregas idempotente controlada por el backend (`POST /api/deliveries`). También implementamos una cola de escritura offline Nivel 3 detrás de una bandera para someterla a pruebas."

---

### 4. ¿Qué comprobamos mediante los experimentos? (`2:40 – 4:25`)
> **En pantalla:** Mostrar las capturas reales (`P04`, `P06`, `P09`, `P10`) o video corto del celular + salida de `pending-operations.spec.ts` / `deliveries.e2e-spec.ts`.

**Guion:**
> "No nos quedamos en teoría; ejecutamos **tres experimentos reales**, incluyendo dos situaciones adversas:
> 1. **Experimento 1 (Modo avión y cierre en frío — `P03` a `P06`):** sincronizamos datos reales de Santa Elena, activamos modo avión, cerramos por completo la app y la reabrimos sin red. Arrancó en frío desde `SecureStore` + SQLite, permitió navegar todo y, al intentar confirmar una entrega sin señal, aplicó degradación controlada bloqueando falsos positivos.
> 2. **Experimento 2 (Situación adversa — caída del backend con Wi-Fi activo — `P09` y `P10`):** dejamos el Wi-Fi encendido en el celular y detuvimos el contenedor `backend` en Docker. Nuestra sonda `/api/health` venció a los 5 segundos y mostró **Backend no disponible** —distinto de *Offline*— sin perder la caché local; y ante respuestas fallidas, SQLite hizo `ROLLBACK` conservando `last_sync_at`. Al levantar Docker, la app se recuperó sin reinstalarse.
> 3. **Experimento 3 (Situación adversa — conflicto concurrente `409` en Nivel 3):** probamos la cola diferida cuando un pedido ya fue cerrado o llega un payload distinto para la misma clave de idempotencia. El servidor devolvió `409 Conflict` y el móvil marcó la operación como `CONFLICTO` visible sin sobrescribir silenciosamente."

---

### 5. ¿Qué limitaciones encontramos? (`4:25 – 5:15`)
> **En pantalla:** Columna de limitaciones de la Tabla 3 del PDF.

**Guion:**
> "Los experimentos nos mostraron tres limitaciones reales:
> - **Primera:** sin una sincronización inicial online, un repartidor nuevo no puede autenticar ni descargar su ruta.
> - **Segunda:** al autoalojar en un solo servidor local, una caída eléctrica o de red en la oficina impide confirmar entregas hasta que vuelva el servicio (punto único de fallo para escrituras).
> - **Tercera:** la escritura offline Nivel 3 introduce conflictos `409` que un repartidor en ruta no siempre sabe resolver por sí solo sin apoyo de un supervisor."

---

### 6. ¿Qué decisión tomaríamos finalmente? (`5:15 – 6:15`)
> **En pantalla:** Tabla 4 del PDF (Reconsideración de decisiones) + repositorio GitHub.

**Guion:**
> "Con esa evidencia, **mantenemos** la Alternativa C (SQLite transaccional, `/api/health` de 5 s, autoalojamiento Docker + Cloudflare Tunnel y purga por usuario `RF12`), pero **modificamos tres decisiones clave**:
> 1. **Quitamos el mapa embebido/nativo** y lo reemplazamos por enlaces directos a **Google Maps** con las direcciones reales de Santa Elena guardadas offline en SQLite: cero API keys, cero tiles en blanco y APK más estable.
> 2. **Dejamos la escritura offline Nivel 3 apagada por defecto** (`false`): es más seguro operar con degradación controlada que exponer a usuarios no técnicos a colas con conflictos `409` sin un panel de supervisión.
> 3. **Dejamos como investigación futura** la resolución guiada de conflictos `409`, borrados incrementales con *tombstones* y respaldos externos automáticos de PostgreSQL.
>
> En conclusión, la ingeniería bajo restricciones reales no consiste en usar la arquitectura más compleja, sino la que sigue siendo confiable y mantenible cuando las condiciones fallan. Muchas gracias."
