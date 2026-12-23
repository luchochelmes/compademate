# Pasos en Firebase (los hacés vos, en la consola)

Nada de esto lo despliega el código solo: las reglas (`firestore.rules`,
`storage.rules`) quedan en el repo, pero hay que subirlas a mano. Seguí el
orden.

## 1. Activar Authentication y crear tu usuario admin

1. Entrá a https://console.firebase.google.com/project/compademate/authentication
2. Si Authentication no está activado, hacé clic en "Comenzar" / "Get started".
3. En "Sign-in method", habilitá el proveedor **Correo electrónico/contraseña**.
4. Andá a la pestaña "Users" → "Add user" y creá tu usuario con el mail que
   vas a usar para entrar a `/admin` (por defecto dejé `onze1918@gmail.com`
   en las reglas y en el código de ejemplo).
5. Anotá la contraseña: es la que vas a usar para entrar a `/admin`.

Si preferís usar otro mail, cambialo en **dos** lugares antes de publicar
las reglas:
- `firestore.rules` → función `esAdmin()`
- `storage.rules` → función `esAdmin()`

## 2. Publicar las reglas de Firestore

1. Entrá a https://console.firebase.google.com/project/compademate/firestore/rules
2. Pegá el contenido de `firestore.rules` (de este repo) reemplazando lo
   que haya ahí, o subilo con la Firebase CLI:
   ```
   firebase deploy --only firestore:rules
   ```
3. Publicá ("Publish"). A partir de acá, nadie que no sea tu usuario admin
   puede leer pedidos ni escribir productos/ofertas/ajustes/reseñas.

## 3. Habilitar Firebase Storage (fotos de productos)

1. Entrá a https://console.firebase.google.com/project/compademate/storage
2. Si todavía no está habilitado, Firebase te va a pedir elegir un plan.
   **Importante:** si te pide pasar del plan Spark (gratis) al plan Blaze
   (pago por uso) para poder usar Storage, **no lo actives vos** — decime
   primero. Blaze tiene una franja gratuita bastante amplia y lo normal es
   que una tienda chica no pague nada, pero preferí que la decisión de
   vincular una tarjeta la tomes vos.
   - Si no podés o no querés habilitar Storage: avisame y en el admin dejo
     el campo de foto como "pegá una URL de imagen" (ya aloja afuera, por
     ejemplo en un servicio gratuito de imágenes), que es lo que hace hoy.
3. Si lo pudiste habilitar, publicá las reglas de Storage:
   ```
   firebase deploy --only storage
   ```
   o pegando el contenido de `storage.rules` a mano en la consola, pestaña
   "Rules" de Storage.

## 4. Migrar los datos viejos

El documento viejo (`tienda/datos`) sigue en la base, intacto. La
migración a las colecciones nuevas (`productos`, `ofertas`, `ajustes`,
`pedidos`) la corre el propio admin, una sola vez, desde adentro de
`/admin` (sección Ajustes → "Migrar datos viejos"), **después** de haber
iniciado sesión. No hace falta que hagas nada manual en la consola para
este paso — solo tené en cuenta que:

- Corre solo si estás logueado como admin (si no, da error de permisos).
- No borra `tienda/datos`. Podés revisar que los datos nuevos están bien y
  recién después, si querés, borrar el documento viejo vos mismo desde la
  consola.
- Los pedidos de ejemplo (los que dicen "Cliente de ejemplo") no se migran
  a propósito.

## 5. Probar que las reglas funcionan (opcional pero recomendado)

Con la Firebase CLI instalada:
```
firebase emulators:start --only firestore
```
Y corré pruebas contra el emulador para confirmar que un visitante sin
sesión no puede leer `pedidos` ni escribir en `productos`. Si no tenés la
CLI instalada, avisame y te paso los comandos de instalación — no lo hago
yo porque instala software en tu máquina.

## Resumen de qué cambia para vos como admin

- Para entrar a `/admin` ahora hace falta iniciar sesión con el mail y
  contraseña que creaste en el paso 1.
- El stock ya no se descuenta cuando alguien hace un pedido: se descuenta
  recién cuando vos lo confirmás desde `/admin`, y se devuelve si cancelás
  uno que ya estaba confirmado.
- Al confirmar un pedido, si el precio cargado en el pedido no coincide
  con el precio actual del producto (por ejemplo, lo cambiaste después),
  te avisa antes de confirmar — vos decidís si igual lo confirmás.
