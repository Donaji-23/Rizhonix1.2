# Rizhonix · Panel web actualizado para etapa regional

Sitio estático listo para GitHub Pages.

## Ajustes realizados

- El **condensador** es la única fuente de agua del sistema.
- El depósito tiene capacidad máxima de **20 litros**.
- Se muestra un rendimiento de captación de **aproximadamente 20 L cada 12 horas**, de acuerdo con el dato proporcionado para la defensa.
- Cuando el depósito alcanza 20 L, la visualización ejecuta el **paro automático** del condensador y del conversor.
- Cuando se activa el riego y baja el nivel, inicia un nuevo ciclo de captación.
- Se representan el panel solar, las **2 baterías de 12 V**, el conversor del frigobar modificado, el ESP32 y el riego por goteo.
- Se añadió visualización animada del depósito, flujo del sistema, energía, riego y registro de eventos.

## Archivos que debes subir a GitHub

Sube todos estos archivos a la raíz del repositorio y acepta el reemplazo de `index.html`, `styles.css` y `app.js`:

```text
index.html
styles.css
app.js
logo-rizhonix.png
maqueta-rizhonix.png
.nojekyll
```

El archivo llamado `assets` que aparece actualmente en tu repositorio no es necesario para esta versión, porque el logo y la imagen se leen directamente desde la raíz.

## Nota técnica

La interfaz visualiza el ciclo operativo de la maqueta para presentación. Para mostrar mediciones del prototipo en tiempo real, posteriormente se puede conectar `app.js` a un ESP32 mediante Firebase, Supabase, MQTT o una API propia.
