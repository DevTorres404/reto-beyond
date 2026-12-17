**Asunto:** Grupo 06 — Aplicaciones Local-First y Offline-First

**Integrantes:**
- Damian Torres
- Jean Pierre Cedeño
- Melanie Tomalá

**1. Escenario empresarial:**

Una distribuidora minorista de abarrotes y bebidas que abastece tiendas y despensas en los cantones **Santa Elena** y **La Libertad** (provincia de Santa Elena, Ecuador) coordina recorridos diarios de repartidores mediante teléfonos Android de gama media/baja, en ocasiones compartidos entre turnos.

- **Necesidades del cliente:** consultar la hoja de ruta ordenada, direcciones de tiendas, catálogo de productos y detalle de pedidos asignados en cualquier punto del recorrido, y registrar la confirmación de entrega sin generar descuadres de inventario.
- **Restricciones económicas, tecnológicas y operativas:** presupuesto limitado (evitar pagos mensuales por usuario en BaaS comerciales o APIs de mapas de pago), cobertura móvil intermitente en sectores periféricos, servidor local propio detrás de NAT sin IP pública fija, dispositivos sin dependencia de Google Play Store y prohibición estricta de reportar una entrega como confirmada sin respaldo real del servidor ni exponer datos entre repartidores al cambiar de turno.
- **Supuestos declarados:** el repartidor realiza una primera autenticación y descarga con conexión antes de iniciar su jornada; la primera versión opera para una sola distribuidora y el backend central mantiene la autoridad final sobre el estado de pedidos y entregas.

**2. Alternativas consideradas:**

Evaluamos tres alternativas en función de costos, infraestructura, seguridad, disponibilidad offline, mantenimiento, dependencia de terceros y crecimiento:

1. **Alternativa A — Aplicación Web / WebView Online-Only:** costo y mantenimiento inicial mínimos, pero **disponibilidad offline nula** (pantalla en blanco o error ante pérdida de señal), descartada por bloquear la operación en campo.
2. **Alternativa B — BaaS Offline-First gestionado (Firebase Firestore / PowerSync):** ofrece lectura y escritura offline listas, pero implica **alto *vendor lock-in***, costos variables por lecturas/escrituras al crecer la operación y resolución por defecto *last-write-wins* riesgosa para entregas comerciales, además de dificultar el aislamiento/purga determinista por usuario en dispositivos compartidos.
3. **Alternativa C — Arquitectura Local-First propia con backend autoalojado (Decisión inicial):** APK Android autónoma (**React Native + Expo + TypeScript + SQLite en modo WAL + Expo SecureStore**) con patrón Repositorio Local-First, conectada a un backend propio en Docker (**NestJS + Prisma + PostgreSQL 16**) expuesto mediante **Cloudflare Tunnel HTTPS** (costo cloud \$0/mes y portabilidad total). Se priorizó lectura Local-First obligatoria (Niveles 1 y 2) con confirmación remota idempotente (`POST /api/deliveries`), dejando la escritura offline diferida (Nivel 3) aislada bajo bandera para experimentar sus límites reales.

**3. Experimentación:**

Comprobamos experimentalmente la solución sobre el prototipo real **RutaStock** (`rutastock-v1.0.0.apk`, backend en `https://rutastock-api.labtorres.me` y 174 pruebas automatizadas) mediante tres pruebas controladas, incluyendo dos situaciones adversas:

- **Experimento 1 — Autonomía offline, cierre total y degradación controlada (`P03`–`P06`):** tras sincronizar datos reales de Santa Elena, activamos modo avión, forzamos el cierre completo del proceso en Android y reabrimos sin red. La app arrancó en frío directo desde `SecureStore` + SQLite, permitió navegar todas las vistas y bloqueó el intento de confirmar una entrega sin conexión sin falsos positivos (`RF11`). *Limitación detectada:* el primer inicio de sesión siempre requiere conectividad previa y abrir enlaces externos de Google Maps requiere red o mapas descargados.
- **Experimento 2 (Situación adversa 1) — Caída del backend con Internet activo (`P09`, `P10`) y fallo a mitad de sincronización:** mantuvimos el Wi-Fi activo en el teléfono y detuvimos el contenedor `rutastock-backend` en Docker (`docker compose stop backend`). La sonda `GET /api/health` venció a los `5 s` mostrando **Backend no disponible** (diferenciado de *Offline*) mientras las lecturas locales siguieron funcionando; ante respuestas corruptas/503, `FullSyncService` ejecutó `ROLLBACK` en SQLite preservando intactos los datos y `last_sync_at`. Al levantar el contenedor, la app se recuperó sin reinstalarse. *Limitación detectada:* un único servidor local representa un punto único de fallo para escrituras remotas ante cortes eléctricos o de red en oficina.
- **Experimento 3 (Situación adversa 2) — Conflicto concurrente en escritura offline Nivel 3 (`409 Conflict`):** probamos la cola persistente `pending_operations` cuando dos clientes o un cambio previo en el servidor chocan sobre el mismo pedido (`409 ORDER_ALREADY_FINALIZED` e `IDEMPOTENCY_KEY_MISMATCH`, verificados en `pending-operations.spec.ts` y `deliveries.e2e-spec.ts`). El sistema protegió la integridad marcando la operación como `CONFLICTO` visible sin sobrescribir datos silenciosamente. *Limitación detectada:* resolver conflictos `409` añade carga cognitiva al repartidor en campo y requiere intervención de supervisión.

**4. Decisión final:**

La **Alternativa C** sigue siendo la más adecuada para las restricciones del negocio, pero la experimentación nos llevó a **modificar decisiones concretas**:

- **Lo que mantuvimos:** SQLite (`WAL`) con transacciones atómicas y `ROLLBACK`, separación explícita entre pérdida de red y caída del backend (`/api/health` con timeout de `5 s`), autoalojamiento Docker + Cloudflare Tunnel HTTPS y purga transaccional por usuario al cerrar sesión (`RF12`).
- **Lo que modificamos tras experimentar:**
  1. **Reemplazamos el mapa embebido/nativo por enlaces directos a Google Maps** (`https://www.google.com/maps/search/?api=1&query=...`) conservando las direcciones reales de Santa Elena en SQLite: evitamos API keys de pago, tiles rotos en modo avión y sobrecarga en la APK.
  2. **Dejamos la escritura offline Nivel 3 desactivada por defecto (`EXPO_PUBLIC_ENABLE_OFFLINE_WRITE_QUEUE=false`)**: tras evidenciar en el Experimento 3 la fricción operativa de los conflictos `409`, resulta más seguro operar con degradación controlada por defecto y activar la cola diferida solo en rutas rurales donde se capacite un flujo de resolución de conflictos.
  3. **Blindamos el empaquetado monorrepo** (`.easignore` en raíz y normalización del prefijo `/api` con tests de regresión) tras fallos reales encontrados en EAS Build y producción.
- **Pendiente de investigación:** flujo de resolución de conflictos `409` desde un rol supervisor, sincronización incremental con *tombstones* para borrados y respaldos automatizados externos de PostgreSQL para mitigar el punto único de fallo local.

**5. Video explicativo y demostrativo:**

`[PENDIENTE: pegar aquí la URL pública del video de 5–8 minutos de esta actividad]`

**6. Recursos y evidencias:**

- **Repositorio público (código, diagramas, pruebas y evidencias):** https://github.com/DevTorres404/reto-beyond
- **Informe técnico completo en PDF:** https://github.com/DevTorres404/reto-beyond/blob/main/docs/entregables/Grupo06_RestriccionesReales_OfflineFirst.pdf
- **APK Android compilada (`v1.0.0`):** https://github.com/DevTorres404/reto-beyond/releases/tag/v1.0.0
- **Capturas de evidencias en Android físico (`P01`–`P10` + `RF12`):** https://github.com/DevTorres404/reto-beyond/tree/main/evidence/screenshots
