# RutaStock / En movimiento

El monograma R representa un recorrido con puntos de origen y destino. La firma combina `ruta` en peso medio, `stock` en negrita y un punto naranja. Lema: **Cada parada cuenta.**

| Uso | Color |
| --- | --- |
| Símbolo de marca | `#EA5429` |
| Acciones y texto naranja | `#C94320` |
| Grafito, títulos y cabeceras | `#192824` |
| Fondo cálido | `#F6F5F1` |
| Progreso sobre grafito | `#D9F28B` |
| Texto secundario sobre grafito | `#C3D2C8` |

`logo.svg` es el maestro vectorial. `logo.png` se usa en la interfaz; `icon.png` es el icono de aplicación de 1024 × 1024 y `adaptive-icon.png` es el primer plano transparente, con margen para las máscaras de Android. El fondo adaptativo se configura en `app.config.ts`.

Regeneración reproducible, sin paquetes adicionales:

```powershell
python mobile/scripts/generate-brand.py
```

El recurso generado como exploración creativa se tradujo a geometría propia y reproducible para uso en producto. Los activos de la aplicación se empaquetan localmente; no se descargan durante el uso. El prototipo HTML reutiliza el mismo SVG.

Conservar proporciones y dejar al menos un cuarto del ancho del símbolo como separación respecto a otros elementos. Tamaño recomendado del símbolo en interfaz: 32–56 unidades. No utilizar el naranja brillante para texto pequeño sobre blanco: usar el naranja de acciones. Los estados de entrega deben tener etiquetas además de color.
