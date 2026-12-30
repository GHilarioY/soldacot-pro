/* SoldaCot Pro · conexión con la nube (Firebase).
   Pega aquí el firebaseConfig de tu proyecto: consola de Firebase › Configuración del proyecto › Tus apps › App web.
   Estos datos no son secretos: quién puede leer y escribir lo deciden las reglas de seguridad de Firestore.
   Si se deja en null, la app trabaja solo en el equipo. */
window.SC_FIREBASE = {
  apiKey: 'AIzaSyD7KpeMHm1ew50je5KJgwTu1cUi3r_wDYQ',
  authDomain: 'soldacot.firebaseapp.com',
  projectId: 'soldacot',
  storageBucket: 'soldacot.firebasestorage.app',
  messagingSenderId: '988307982221',
  appId: '1:988307982221:web:185ac7e18c6cc762e21fc4'
};
/* Ejemplo de cómo debe quedar (con los valores de tu proyecto):
window.SC_FIREBASE = {
  apiKey: '...',
  authDomain: 'soldacot.firebaseapp.com',
  projectId: 'soldacot',
  storageBucket: 'soldacot.appspot.com',
  messagingSenderId: '...',
  appId: '...'
};
*/
/* Nombre del taller en la nube: todas las cuentas permitidas ven y editan los mismos datos. */
window.SC_TALLER = 'multiservicios-angel';
