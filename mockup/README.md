# RutaStock — Mockup UI

Prototipo visual con identidad propia de una app móvil **offline-first** para repartidores de una
distribuidora minorista. El prototipo incluye seis pantallas navegables,
construidas con HTML, CSS y JavaScript sin frameworks, sin build y sin recursos
externos: funciona por completo con `file://`.

Proyecto académico de la **UPSE** para el reto *Beyond The Browser*.

## Pantallas

| # | Archivo / hash | Contenido |
|---|---|---|
| 01 | `app.html#login` | Marca RutaStock, correo y contraseña, aviso de modo offline y versión. |
| 02 | `app.html#home` | Ruta del día con KPIs, próxima parada y lista de paradas con estados. |
| 03 | `app.html#order` | Pedido #1042: cliente, productos, totales, notas y acciones. |
| 04 | `app.html#track` | Mapa simplificado con ruta y pines, hoja inferior y aviso de mapa offline. |
| 05 | `app.html#confirm` | Verificación, escaneo QR, foto de evidencia, firma y cola de sincronización. |
| 06 | `app.html#history` | Entregas recientes, filtros, cola de sincronización y perfil del repartidor. |

La navegación inferior aparece en Inicio, Ruta, Pedido e Historial. El cambio de
pantalla se controla con `location.hash`; si el hash está vacío o no es válido,
la app muestra el acceso (`#login`).

## Cómo abrirlo

1. Abre `mockup/index.html` con doble clic (Chrome, Edge o Firefox).
2. El tablero muestra las seis pantallas en marcos de 390 × 844 con iframes
   interactivos.
3. Para recorrer el flujo completo, abre `app.html` o usa el enlace
   «Explorar la experiencia» del tablero.

No hace falta servidor, npm ni conexión a internet.

## Sistema visual

Tokens definidos como variables CSS en `styles.css`:

- Tinta `#192824`, grafito `#43534D`, acero `#6C7771`.
- Fondo cálido `#F6F5F1`, línea `#E7E9E2`, blanco `#FFFFFF`.
- Acciones `#C94320`, marca `#EA5429`, acento suave `#FFF0E8`; progreso lima `#D9F28B`.
- Éxito `#12805C` / `#E7F5EF`; advertencia `#B45309` / `#FEF3C7`.
- Radios 8 / 14 / 20 / 24; marco del teléfono 40.
- Sombras `0 4px 12px rgba(16,24,40,.06)` y `0 12px 30px rgba(16,24,40,.10)`.
- Tipografía: `Inter, "Segoe UI", system-ui, -apple-system, sans-serif`.
  Base 13 px, títulos 17–22 px, etiquetas 10–11 px en mayúsculas con
  `letter-spacing` de .06em.

## Archivos

- `index.html` — tablero de diseño con los seis marcos.
- `app.html` — app de una sola pantalla con las seis secciones.
- `styles.css` — tokens y estilos compartidos de ambas páginas.
- `app.js` — ruteo por hash, navegación activa e interacciones menores.
- `README.md` — este documento.
- `templates/` — plantillas descargadas de GitHub como referencia visual
  (ver `templates/README.md`).

## Identidad y alcance

El logo se comparte con la aplicación móvil desde `../mobile/assets/brand/logo.svg`. La guía de marca y los PNG para Android están en esa misma carpeta. La especificación, decisiones y evidencia del rediseño están en `../openspec/changes/rutastock-visual-identity/`.

El tablero es una demostración con datos ficticios y conserva seis pantallas. La aplicación nativa en `mobile/` tiene cuatro pestañas (Inicio, Mi ruta, Pedidos y Más), persistencia real y confirmación remota; no se debe asumir que las interacciones de este prototipo implementan esos servicios.

La comprobación de rutas y recursos locales se realizó mediante análisis estático y un arnés JavaScript aislado. La revisión visual en navegador y dispositivo queda pendiente; consultar `tasks.md` del cambio para los límites de validación.

## Referencia histórica

El prototipo inicial estuvo inspirado en el template "Real Logistics Mobile App UI" (Figma Community, Logistics App Case Study). No se descargó el archivo original: la versión actual incorpora la nueva identidad propia de RutaStock.

Referencia: https://www.figma.com/community/file/fLTp9qUKMI3tgdwe5alwxZ
