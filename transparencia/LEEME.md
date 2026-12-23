# Recepción de archivos para Transparencia Activa

Página interna donde cada área ve sus artículos y entrega un archivo, un enlace o la confirmación de que lo publicado sigue vigente. Los archivos quedan en Google Drive y todo se controla desde una planilla. **No publica nada en la web de UTEC.**

## Instalar (una sola vez)

Usá una cuenta **institucional** de Google. Si puede ser una cuenta del área y no la de una persona, mejor: los archivos quedan a nombre de quien instala.

1. Entrá a https://script.google.com y creá un **Nuevo proyecto**.
2. Borrá lo que aparece en `Código.gs` y pegá el contenido de `Codigo.gs`.
3. Con **+ > HTML**, creá un archivo llamado exactamente `Index` y pegá el contenido de `Index.html`.
4. Guardá, elegí la función `instalar` arriba, apretá **Ejecutar** y aceptá los permisos. En el registro aparecen los enlaces a la planilla y a la carpeta.
5. **Implementar > Nueva implementación > Aplicación web**:
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier persona de tu organización**
6. Copiá la URL que termina en `/exec`. Esa es la que se comparte.

No elijas «Cualquier persona»: dejaría que cualquiera con el enlace suba archivos a tu Drive. Si no aparece la opción de tu organización, la cuenta es personal.

Antes de compartirla, hacé una entrega de prueba con otra cuenta de UTEC y después borrá la fila y el archivo.

## Usar

Todo se hace en la planilla **Transparencia Activa UTEC - Control**. No la compartas con las áreas: tiene correos y notas internas.

| Hoja | Para qué |
|---|---|
| Entregas | Una fila por entrega, con enlace a los archivos. Tildá **Recepción confirmada** (última columna) y el área ve «Recibido». Cambiá **Estado** a `Corregir` o `Publicado`. Lo que escribas en **Devolución** lo ve el área en la página; no le llega por correo. |
| Artículos | Títulos, responsables, qué hay publicado y observaciones. Los cambios se ven al recargar la página. |
| Config | Nombre de la ronda, fecha límite y correo que recibe los avisos. |

- **Varias áreas en un artículo:** separalas con `;`. Con `una` alcanza la entrega de cualquiera; con `todas` tienen que entregar todas.
- **Qué se muestra como «En la web»:** los artículos con algo en **Publicado hoy** o **Enlace actual** (hoja Artículos). Si además hay algo en **Qué falta**, aparece como «Incompleto» y se le pide al área.
- **Al publicar algo nuevo:** marcá la entrega como `Publicado`, completá **Publicado hoy** y **Enlace actual**, y borrá **Qué falta** si ya se resolvió.
- **Nueva actualización:** cambiá el nombre de la **Ronda** en Config. Se vuelve a pedir lo que no figure como publicado y lo anterior queda guardado.
- **Enlace directo por área:** entrá al área y usá «Copiar enlace de esta área».

No cambies el nombre de las hojas ni el orden de las columnas.

## Si se modifica el código

Pegá los cambios y usá **Implementar > Administrar implementaciones > Editar > Nueva versión**. Así se mantiene la misma URL.

Pruebas: `node --test pruebas/servidor.test.js`. Demo sin Google: `node pruebas/armar-demo.js` genera `demo.html`.

Si la planilla se instaló con una versión anterior, ejecutá una vez la función `actualizarPlanilla`: agrega la casilla de recepción y el 38.16b.

Si no llegan los correos de aviso, ejecutá `probarAviso`: pide los permisos que falten y manda un correo de prueba.
