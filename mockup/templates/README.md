# Plantillas de referencia

Plantillas descargadas desde GitHub para comparar estilos de UI antes de definir
el diseño definitivo de RutaStock.

## flutter-parcel-app

- **Fuente:** https://github.com/FluttX/flutter-parcel-app
- **Rama:** `master`
- **Commit:** `5d4cad73ec6f69fe1416fe7fd37b7316cd9e565f`
- **Descargado:** 2026-12-13
- **Stack:** Flutter / Dart (`sdk: >=2.18.6 <4.0.0`)
- **Tamaño:** 9.7 MB, 183 archivos

### Qué incluye

UI de una app de courier/parcel con datos mock y sin backend:

| Pantalla | Archivo |
|---|---|
| Inicio + bottom nav | `lib/ui/views/home/home_screen.dart` |
| Mis paquetes | `lib/ui/views/my_parcel/my_parcel_screen.dart` |
| Enviar paquete | `lib/ui/views/send_parcel/send_parcel_screen.dart` |
| Centro de paquetes | `lib/ui/views/parcel_center/parcel_center_screen.dart` |
| Detalle del paquete | `lib/ui/views/details/parcel_details_screen.dart` |
| Checkout | `lib/ui/views/checkout/parcel_checkout_screen.dart` |

Incluye tema propio (`lib/utils/parcel_app_theme.dart`), bottom navigation
personalizado, assets SVG en `assets/images/` y 11 capturas en `screenshots/`.

### Cómo verlo

- **Sin compilar:** abre las imágenes de `screenshots/` (por ejemplo
  `parcel_tracker_mockup.jpeg` o `parcel_tracker_home_ui.png`).
- **Ejecutando:** `flutter pub get` y luego `flutter run` desde
  `mockup/templates/flutter-parcel-app/`.
- `google_fonts` descarga las tipografías en la primera ejecución, así que
  necesita conexión esa vez.

### Licencia

El repositorio **no incluye archivo `LICENSE`**. El README original acredita el
diseño (Aleksandra Krasnowska, Dribbble) y el código (Alamín Karno). Úsalo como
referencia visual con atribución; no lo presentes como propio ni redistribuyas
el código sin permiso del autor.

### Diferencias con RutaStock

Es un flujo de courier de cliente (enviar y rastrear paquetes), no de repartidor
en ruta. No tiene modo offline, cola de sincronización ni confirmación de
entrega. Sirve para el lenguaje visual, no como base funcional.
