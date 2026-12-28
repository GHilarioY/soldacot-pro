# SoldaCot Pro

Cotizador de techos metálicos para **Multiservicios Angel** (La Merced, Chanchamayo).

En 4 pasos arma la lista de materiales, el costo, una vista 3D del techo y la proforma en PDF para enviar por WhatsApp.

## Qué hace

- **Cotizar en 4 pasos:** cliente y fotos, medidas y forma, estructura y acabados, revisar.
- **Materiales:** barras de tubo, planchas, autoperforantes (10 por plancha ondulada, 15 por TR5), pernos, pintura, thinner, soldadura y discos, con su costo.
- **Vista 3D** que se puede girar, con color de calamina y luz de día o de tarde.
- **Proforma en PDF** con la imagen 3D, y envío del resumen por WhatsApp.
- **Precios con historial:** cada precio nuevo se suma; el cálculo usa el más reciente.
- **Reglas editables:** m² por día, jornal del ayudante, factores por piso y dificultad, separación de correas, rendimiento de pintura, margen, IGV.
- **Obra:** estado (enviada, aceptada, cobrada), monto cobrado y fotos de antes y después.
- **Copia de seguridad** en un archivo, para pasar los datos a otro celular.

## Dónde se guardan los datos

Todo queda **en el celular** donde se usa (almacenamiento del navegador). Nada se sube a internet.
El código solo trae precios de ejemplo y del expediente; los precios que registre Angel quedan en su celular.

## Datos que faltan confirmar

Las reglas marcadas como **Regla de ejemplo** y los materiales con **Falta precio** se completan en la app, en Ajustes y en Precios.

## Publicar en GitHub Pages

1. En el repositorio: **Settings › General › Danger Zone › Change visibility › Public**.
2. **Settings › Pages › Build and deployment:** Source *Deploy from a branch*, rama `main`, carpeta `/ (root)`, **Save**.
3. A los pocos minutos queda en `https://<usuario>.github.io/soldacot-pro/`.
4. En el celular, abrir esa dirección en Chrome y usar **Agregar a la pantalla principal**.

## Para programadores

Sitio estático sin compilación: HTML, CSS y JavaScript. Librerías incluidas en `js/vendor/`: three.js r149 (MIT) y jsPDF 2.5.2 (MIT).
Para probar en la computadora: `python3 -m http.server` dentro de la carpeta y abrir `http://localhost:8000`.
