/* Datos compartidos entre la tienda y el backoffice.
 * Fuente de verdad: Firestore, separado en colecciones por responsabilidad
 * (no un único documento como antes):
 *   - productos/{id}   lectura pública, escritura solo admin
 *   - ofertas/{id}     lectura pública, escritura solo admin
 *   - resenas/{id}     lectura pública, escritura solo admin
 *   - ajustes/general  lectura pública, escritura solo admin
 *   - pedidos/{id}     cualquiera puede crear (campos validados por las
 *                      reglas); solo el admin puede leer/editar/borrar
 * El documento viejo tienda/datos se deja de usar para lectura/escritura
 * normal (ver migración más abajo) pero no se borra.
 *
 * API pública para el resto de las páginas (sin cambios de forma):
 *   leer, cambiar, suscribir, crearPedido, cambiarEstado, fmt, ESTADOS,
 *   CATEGORIAS — leer()/suscribir() siguen devolviendo { productos, ofertas,
 *   resenas, ajustes }, ahora combinando varias colecciones por dentro.
 * API nueva para el admin (requiere haber iniciado sesión):
 *   auth.*, crearProducto, actualizarProducto, borrarProducto,
 *   duplicarProducto, crearOferta, actualizarOferta, borrarOferta,
 *   crearResena, actualizarResena, borrarResena, guardarAjustes,
 *   suscribirPedidos, cambiarEstadoPedido, migrarDesdeDocUnico. */
(function () {
  const CLAVE = 'companero-de-ronda-datos-v2';
  const WHATSAPP = '5493516159285';
  const ESTADOS = ['Nuevo', 'Confirmado', 'Enviado', 'Entregado', 'Cancelado'];
  const CATEGORIAS = ['Mates', 'Bombillas', 'Yerbas'];
  const FIREBASE_CONFIG = {
    apiKey: 'AIzaSyASXBfG6ytuWAoO0N3tkP8obDYa4lXWl5g',
    authDomain: 'compademate.firebaseapp.com',
    projectId: 'compademate',
    storageBucket: 'compademate.firebasestorage.app',
    messagingSenderId: '389430593792',
    appId: '1:389430593792:web:1f103cd5412e30ae4f0be5',
  };
  const P = (id, cat, nombre, desc, precio, stock, img, destacado) => ({ id, cat, nombre, desc, precio, stock, img: img || '', destacado: !!destacado, visible: true, ejemplo: true });
  const productosEjemplo = () => [
    P('linea-f', 'Mates', 'Mate Línea F', 'Calabaza forrada en cuero negro, virola cincelada y base de cuero.', 52000, 8, 'assets/linea-f.jpg', true),
    P('imperial', 'Mates', 'Mate Imperial', 'Calabaza forrada en cuero, virola de alpaca con guarda pampa.', 48000, 3, 'assets/mate-imperial.webp', true),
    P('camionero', 'Mates', 'Mate Camionero', 'Boca ancha, virola lisa de acero y base de cuero vacuno.', 36000, 12),
    P('torpedo', 'Mates', 'Mate Torpedo', 'Forrado en cuero. Liviano y firme.', 29000, 10),
    P('algarrobo', 'Mates', 'Mate de Algarrobo', 'Madera de algarrobo, curado y listo para usar.', 18500, 15),
    P('pico-loro', 'Bombillas', 'Bombilla Pico de Loro', 'Alpaca, pico curvo y filtro desarmable.', 16000, 20, 'assets/bombilla-pico-loro.jpg', true),
    P('resorte', 'Bombillas', 'Bombilla Resorte', 'Acero inoxidable con filtro de resorte, fácil de limpiar.', 9500, 25),
    P('chata', 'Bombillas', 'Bombilla Chata Cincelada', 'Alpaca y bronce con detalles cincelados.', 22000, 2),
    P('cuchara', 'Bombillas', 'Bombilla Cuchara', 'Acero inoxidable, filtro tipo cuchara. Ideal para yerba con polvo.', 8500, 18),
    P('suave', 'Yerbas', 'Yerba Compañero Suave', '500 g, con palo y 12 meses de estacionamiento.', 6800, 40),
    P('barbacua', 'Yerbas', 'La Merced Barbacuá', '500 g, secado a leña. Sabor ahumado y robusto.', 8200, 30, 'assets/yerba-barbacua.webp', true),
    P('compuesta', 'Yerbas', 'Yerba Compuesta', '500 g con hierbas serranas. Suave y aromática.', 7400, 22),
    P('serrana', 'Yerbas', 'Blend Serrano', '250 g con peperina, menta y cedrón.', 5400, 16),
  ];
  const ajustesIniciales = () => ({ whatsapp: WHATSAPP, envioGratis: 0, aviso: '' });

  // --- Normalización de un producto: agrega los campos nuevos si faltan, sin
  // romper productos viejos que no los tengan. ---
  function normalizarProducto(p) {
    const out = { ...p };
    if (!Array.isArray(out.imagenes) || !out.imagenes.length) {
      out.imagenes = out.img ? [{ url: out.img, alt: out.nombre || '', principal: true }] : [];
    }
    if (!out.imagenes.some(i => i.principal) && out.imagenes.length) out.imagenes[0].principal = true;
    if (!out.img && out.imagenes.length) out.img = (out.imagenes.find(i => i.principal) || out.imagenes[0]).url;
    if (typeof out.descLarga !== 'string') out.descLarga = '';
    if (!Array.isArray(out.ficha)) out.ficha = [];
    if (typeof out.cuidados !== 'string') out.cuidados = '';
    if (!Array.isArray(out.recomendados)) out.recomendados = [];
    if (out.modelo3d && typeof out.modelo3d !== 'object') out.modelo3d = null;
    if (out.stock !== null && out.stock !== undefined) out.stock = Number(out.stock) || 0;
    if (out.precio !== null && out.precio !== undefined && out.precio !== '') out.precio = Number(out.precio);
    else out.precio = null; // sin precio => "Consultar"
    out.visible = out.visible !== false;
    out.destacado = !!out.destacado;
    out.ejemplo = !!out.ejemplo;
    return out;
  }

  // Caché local: lo último visto, para no arrancar en blanco mientras
  // Firestore conecta (o si la red falla). Es solo copia de lectura.
  let memoria = { productos: [], ofertas: [], resenas: [], ajustes: ajustesIniciales() };
  try {
    const m = JSON.parse(localStorage.getItem(CLAVE));
    if (m && typeof m === 'object') memoria = { productos: m.productos || [], ofertas: m.ofertas || [], resenas: m.resenas || [], ajustes: m.ajustes || ajustesIniciales() };
  } catch (e) {}

  const oyentes = new Set();
  const oyentesPedidos = new Set();
  let pedidosMemoria = [];
  function leer() { return memoria; }
  function guardarCache() { try { localStorage.setItem(CLAVE, JSON.stringify(memoria)); } catch (e) {} }
  function avisar() { guardarCache(); oyentes.forEach(f => f(memoria)); }
  function avisarPedidos() { oyentesPedidos.forEach(f => f(pedidosMemoria)); }

  let fs = null; // { app, db, firestore-fns... } una vez cargado el SDK
  let authMod = null; // { auth, fns de firebase/auth }
  let storageMod = null; // { storage, fns de firebase/storage } — null si no está disponible
  let usuario = null;
  const oyentesAuth = new Set();
  const listo = (() => {
    let resolver;
    const p = new Promise(r => { resolver = r; });
    p.marcar = resolver;
    return p;
  })();

  (async () => {
    try {
      const [{ initializeApp }, firestore, authLib] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js'),
        import('https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js'),
      ]);
      const app = initializeApp(FIREBASE_CONFIG);
      const db = firestore.getFirestore(app);
      fs = { app, db, ...firestore };
      authMod = { auth: authLib.getAuth(app), ...authLib };
      authMod.onAuthStateChanged(authMod.auth, u => { usuario = u; oyentesAuth.forEach(f => f(u)); });
      try {
        const storageLib = await import('https://www.gstatic.com/firebasejs/11.6.0/firebase-storage.js');
        storageMod = { storage: storageLib.getStorage(app), ...storageLib };
      } catch (e) { storageMod = null; /* Storage no disponible: subirImagen() va a avisar */ }

      const colProductos = firestore.collection(db, 'productos');
      const colOfertas = firestore.collection(db, 'ofertas');
      const colResenas = firestore.collection(db, 'resenas');
      const refAjustes = firestore.doc(db, 'ajustes', 'general');

      firestore.onSnapshot(colProductos, snap => {
        memoria.productos = snap.docs.map(d => normalizarProducto({ id: d.id, ...d.data() }));
        avisar();
      }, () => {});
      firestore.onSnapshot(colOfertas, snap => {
        memoria.ofertas = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        avisar();
      }, () => {});
      firestore.onSnapshot(colResenas, snap => {
        memoria.resenas = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        avisar();
      }, () => {});
      firestore.onSnapshot(refAjustes, snap => {
        memoria.ajustes = snap.exists() ? { ...ajustesIniciales(), ...snap.data() } : ajustesIniciales();
        avisar();
      }, () => {});
      listo.marcar();
    } catch (e) { /* sin red, bloqueado, etc.: modo solo-caché local */ }
  })();

  function exigirAdmin() {
    if (!usuario) throw new Error('Hay que iniciar sesión como admin para hacer esto.');
  }
  function exigirFirestore() {
    if (!fs) throw new Error('Todavía no conectó con la base. Probá de nuevo en un segundo.');
  }

  async function crearProducto(datos) {
    exigirFirestore(); exigirAdmin();
    const ref = fs.doc(fs.collection(fs.db, 'productos'));
    const prod = normalizarProducto({ ...datos, id: ref.id, ejemplo: false });
    delete prod.id;
    await fs.setDoc(ref, prod);
    return ref.id;
  }
  async function actualizarProducto(id, cambios) {
    exigirFirestore(); exigirAdmin();
    const limpio = { ...cambios }; delete limpio.id;
    await fs.updateDoc(fs.doc(fs.db, 'productos', id), limpio);
  }
  async function borrarProducto(id) {
    exigirFirestore(); exigirAdmin();
    await fs.deleteDoc(fs.doc(fs.db, 'productos', id));
  }
  async function duplicarProducto(id) {
    exigirFirestore(); exigirAdmin();
    const original = memoria.productos.find(p => p.id === id);
    if (!original) throw new Error('No se encontró el producto a duplicar.');
    const copia = { ...original, nombre: original.nombre + ' (copia)', visible: false, ejemplo: false };
    delete copia.id;
    const ref = fs.doc(fs.collection(fs.db, 'productos'));
    await fs.setDoc(ref, copia);
    return ref.id;
  }

  function crudSimple(coleccion) {
    return {
      crear: async datos => { exigirFirestore(); exigirAdmin(); const ref = fs.doc(fs.collection(fs.db, coleccion)); const d = { ...datos }; delete d.id; await fs.setDoc(ref, d); return ref.id; },
      actualizar: async (id, cambios) => { exigirFirestore(); exigirAdmin(); const d = { ...cambios }; delete d.id; await fs.updateDoc(fs.doc(fs.db, coleccion, id), d); },
      borrar: async id => { exigirFirestore(); exigirAdmin(); await fs.deleteDoc(fs.doc(fs.db, coleccion, id)); },
    };
  }
  const ofertasCrud = crudSimple('ofertas');
  const resenasCrud = crudSimple('resenas');

  async function guardarAjustes(cambios) {
    exigirFirestore(); exigirAdmin();
    await fs.setDoc(fs.doc(fs.db, 'ajustes', 'general'), { ...ajustesIniciales(), ...memoria.ajustes, ...cambios });
  }

  // --- Pedidos ---
  // El número de pedido se genera en el momento, en el navegador de quien
  // compra, a partir de la hora: no depende de leer ni de tocar ningún
  // contador compartido (eso es lo que antes hacía vulnerable a "carreras"
  // entre dos compradores al mismo tiempo, y lo que permitía a cualquiera
  // escribir el contador). No hace falta que sea un entero prolijo: alcanza
  // con que sea corto, único y ordenable.
  function generarNumeroPedido() {
    return Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();
  }

  function crearPedido(cliente, cantidades) {
    const items = [];
    Object.entries(cantidades).forEach(([id, q]) => {
      const p = memoria.productos.find(x => x.id === id && x.visible); if (!p) return;
      const cant = p.stock == null ? q : Math.min(q, p.stock); if (cant <= 0 || p.precio == null) return;
      items.push({ id, nombre: p.nombre, precio: p.precio, cant });
    });
    if (!items.length) return null;
    const numero = generarNumeroPedido();
    const pedido = { numero, fecha: Date.now(), estado: 'Nuevo', cliente, items, total: items.reduce((a, i) => a + i.precio * i.cant, 0) };
    // Guardado best-effort: el visitante no necesita leer la confirmación de
    // Firestore (no puede leer pedidos), así que se devuelve ya mismo para
    // no bloquear la pantalla de "pedido confirmado".
    (async () => {
      try {
        exigirFirestore();
        await fs.setDoc(fs.doc(fs.db, 'pedidos', numero), { numero, fecha: fs.serverTimestamp(), estado: 'Nuevo', cliente, items, total: pedido.total });
      } catch (e) { console.error('No se pudo enviar el pedido a la base:', e); }
    })();
    return { num: numero, ...pedido };
  }

  function suscribirPedidos(cb) {
    oyentesPedidos.add(cb);
    cb(pedidosMemoria);
    let desuscribirSnap = null;
    (async () => {
      await listo;
      if (!fs) return;
      desuscribirSnap = fs.onSnapshot(fs.collection(fs.db, 'pedidos'), snap => {
        pedidosMemoria = snap.docs.map(d => ({ num: d.id, ...d.data(), fecha: d.data().fecha && d.data().fecha.toMillis ? d.data().fecha.toMillis() : Date.now() }))
          .sort((a, b) => b.fecha - a.fecha);
        avisarPedidos();
      }, () => {});
    })();
    return () => { oyentesPedidos.delete(cb); if (desuscribirSnap) desuscribirSnap(); };
  }

  /* Confirmar descuenta stock; cancelar un pedido ya confirmado lo devuelve.
   * Al confirmar, compara precio y total contra el catálogo actual y avisa
   * si no coinciden (no bloquea: el admin decide si igual lo confirma). */
  async function cambiarEstadoPedido(num, estado) {
    exigirFirestore(); exigirAdmin();
    const pedido = pedidosMemoria.find(p => p.num === num);
    if (!pedido || pedido.estado === estado) return { ok: true };
    let aviso = null;
    if (estado === 'Confirmado' && pedido.estado !== 'Confirmado') {
      const difs = [];
      let totalReal = 0;
      pedido.items.forEach(i => {
        const actual = memoria.productos.find(p => p.id === i.id);
        const precioActual = actual ? actual.precio : null;
        totalReal += (precioActual != null ? precioActual : i.precio) * i.cant;
        if (actual && precioActual != null && precioActual !== i.precio) difs.push(`${i.nombre}: pedido a ${i.precio}, catálogo ahora ${precioActual}`);
      });
      if (totalReal !== pedido.total) difs.push(`Total del pedido $${pedido.total} vs. catálogo actual $${totalReal}`);
      if (difs.length) aviso = 'Ojo: ' + difs.join(' · ');
    }
    const signo = estado === 'Cancelado' ? 1 : pedido.estado === 'Cancelado' ? -1 : 0;
    await fs.runTransaction(fs.db, async tx => {
      if (signo && !pedido.ejemplo) {
        for (const i of pedido.items) {
          const pRef = fs.doc(fs.db, 'productos', i.id);
          const pSnap = await tx.get(pRef);
          if (pSnap.exists() && pSnap.data().stock != null) {
            tx.update(pRef, { stock: Math.max(0, (pSnap.data().stock || 0) + signo * i.cant) });
          }
        }
      }
      tx.update(fs.doc(fs.db, 'pedidos', num), { estado });
    });
    return { ok: true, aviso };
  }

  /* Comprime a WebP (máx. 1600px de lado) y sube a Firebase Storage.
   * Devuelve la URL pública. Si Storage no está habilitado (o pide plan
   * pago), tira un error con un mensaje claro para que el admin pueda
   * avisar en vez de pegar contra un muro. */
  async function subirImagen(file, carpeta) {
    exigirAdmin();
    await listo;
    if (!storageMod) throw new Error('No se pudo conectar con Firebase Storage. Puede que no esté habilitado en el proyecto (o que pida un plan pago). Mientras tanto, pegá una URL de imagen ya alojada en otro lado.');
    const bitmap = await new Promise((res, rej) => {
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => { URL.revokeObjectURL(url); res(im); };
      im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('No pudimos abrir esa imagen.')); };
      im.src = url;
    });
    const k = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bitmap.width * k)); c.height = Math.max(1, Math.round(bitmap.height * k));
    const ctx = c.getContext('2d'); ctx.drawImage(bitmap, 0, 0, c.width, c.height);
    const blob = await new Promise(res => c.toBlob(res, 'image/webp', 0.85));
    if (!blob) throw new Error('No se pudo convertir la imagen a WebP.');
    const nombre = (carpeta || 'productos') + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + '.webp';
    const ref = storageMod.ref(storageMod.storage, nombre);
    await storageMod.uploadBytes(ref, blob, { contentType: 'image/webp' });
    return storageMod.getDownloadURL(ref);
  }

  /* Migración desde el documento viejo (tienda/datos) a las colecciones
   * nuevas. No borra el documento original. Solo puede ejecutarla un admin
   * ya logueado (además, las reglas de Firestore exigen lo mismo). */
  async function migrarDesdeDocUnico() {
    exigirFirestore(); exigirAdmin();
    const snap = await fs.getDoc(fs.doc(fs.db, 'tienda', 'datos'));
    if (!snap.exists()) return { ok: false, motivo: 'No existe tienda/datos.' };
    const viejo = snap.data();
    let migrados = 0;
    for (const p of viejo.productos || []) {
      const { id, ...resto } = p;
      await fs.setDoc(fs.doc(fs.db, 'productos', id), normalizarProducto(resto), { merge: true });
      migrados++;
    }
    for (const o of viejo.ofertas || []) {
      const { id, ...resto } = o;
      await fs.setDoc(fs.doc(fs.db, 'ofertas', id || fs.doc(fs.collection(fs.db, 'ofertas')).id), resto, { merge: true });
    }
    if (viejo.ajustes) await fs.setDoc(fs.doc(fs.db, 'ajustes', 'general'), { ...ajustesIniciales(), ...viejo.ajustes }, { merge: true });
    for (const d of viejo.pedidos || []) {
      if (d.ejemplo) continue; // los pedidos de ejemplo no se migran
      const numero = String(d.num);
      await fs.setDoc(fs.doc(fs.db, 'pedidos', numero), { numero, fecha: fs.serverTimestamp(), estado: d.estado, cliente: d.cliente, items: d.items, total: d.total }, { merge: true });
    }
    return { ok: true, migrados };
  }

  window.Tienda = {
    ESTADOS, CATEGORIAS, leer, suscribir: f => (oyentes.add(f), () => oyentes.delete(f)),
    fmt: n => n == null ? 'Consultar' : '$' + Math.round(n || 0).toLocaleString('es-AR'),
    crearPedido,
    suscribirPedidos, cambiarEstadoPedido,
    crearProducto, actualizarProducto, borrarProducto, duplicarProducto,
    crearOferta: ofertasCrud.crear, actualizarOferta: ofertasCrud.actualizar, borrarOferta: ofertasCrud.borrar,
    crearResena: resenasCrud.crear, actualizarResena: resenasCrud.actualizar, borrarResena: resenasCrud.borrar,
    guardarAjustes, migrarDesdeDocUnico, subirImagen,
    auth: {
      listo: () => listo,
      usuarioActual: () => usuario,
      onCambio: cb => { oyentesAuth.add(cb); cb(usuario); return () => oyentesAuth.delete(cb); },
      iniciarSesion: async (email, clave) => { await listo; if (!authMod) throw new Error('Auth no cargó.'); return authMod.signInWithEmailAndPassword(authMod.auth, email, clave); },
      cerrarSesion: async () => { await listo; if (authMod) await authMod.signOut(authMod.auth); },
    },
  };
})();
