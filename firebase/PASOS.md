# Sincronizar SoldaCot Pro entre equipos (Firebase, plan gratuito Spark)

1. Consola de Firebase › Crear proyecto `soldacot` (con la cuenta de Gmail del administrador).
2. Authentication › Comenzar › Método de acceso › Google › Habilitar.
   Authentication › Configuración › Dominios autorizados › Agregar `ghilarioy.github.io`.
3. Firestore Database › Crear base de datos › modo producción › ubicación `us-central1` (no se puede cambiar después).
4. Firestore Database › Reglas › pegar el contenido de `firestore.rules` con los dos correos reales › Publicar.
   Mientras no se publiquen estas reglas, nadie puede entrar (la app dirá "no tiene permiso").
   Las reglas incluyen los enlaces cortos para el cliente (colección enlaces): sin ellas la app manda el enlace largo.
5. Configuración del proyecto › Tus apps › App web (`</>`) › registrar "SoldaCot Pro" (sin Hosting) › copiar `firebaseConfig`.
6. Pegar ese `firebaseConfig` en `js/firebase-config.js` (`window.SC_FIREBASE = { ... }`) y publicar la app.
7. En cada equipo: Ajustes › "Tus datos en todos tus equipos" › Entrar con Google.
   Conviene entrar primero en el celular que tiene los datos de trabajo. Cada equipo guarda un respaldo local antes de su primera sincronización.

Notas
- El `firebaseConfig` no es secreto; la seguridad está en las reglas del paso 4.
- Para agregar o cambiar una cuenta, se edita la lista de correos en las reglas y se vuelve a publicar.
- Plan Spark: sin costo y sin tarjeta. Las fotos se guardan comprimidas en Firestore (no se usa Storage, que pide plan de pago).
