/* Datos compartidos entre la tienda y el backoffice.
 * Fuente de verdad: un único documento de Firestore (tienda/datos), con
 * sincronización en tiempo real entre todos los que tengan la página abierta.
 * localStorage queda solo como caché para el primer dibujo (mientras Firestore
 * conecta) y como respaldo si falla la red.
 * API pública sin cambios respecto a la versión anterior (leer/cambiar/
 * suscribir/crearPedido/cambiarEstado), así que el resto de las páginas no
 * necesita tocarse. */
(function () {
  const CLAVE = 'companero-de-ronda-datos-v1';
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
  const P = (id, cat, nombre, desc, precio, stock, img, destacado) => ({ id, cat, nombre, desc, precio, stock, img: img || '', destacado: !!destacado, visible: true });
  const productos = () => [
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
  function pedidosDeEjemplo(prods) {
    const h = 3600e3, ahora = Date.now();
    const filas = [
      [1008, 0.4, 'Nuevo', 'Cliente de ejemplo A', 'Córdoba', [['linea-f', 1], ['pico-loro', 1]]],
      [1007, 3, 'Nuevo', 'Cliente de ejemplo B', 'Rosario', [['barbacua', 2]]],
      [1006, 26, 'Confirmado', 'Cliente de ejemplo C', 'Mendoza', [['imperial', 1], ['suave', 1]]],
      [1005, 50, 'Enviado', 'Cliente de ejemplo D', 'La Plata', [['camionero', 1], ['resorte', 1]]],
      [1004, 75, 'Entregado', 'Cliente de ejemplo E', 'Salta', [['chata', 1], ['compuesta', 3]]],
      [1003, 99, 'Cancelado', 'Cliente de ejemplo F', 'Neuquén', [['torpedo', 1]]],
      [1002, 122, 'Entregado', 'Cliente de ejemplo G', 'Tandil', [['linea-f', 1]]],
      [1001, 145, 'Entregado', 'Cliente de ejemplo H', 'Paraná', [['algarrobo', 2], ['cuchara', 2]]],
    ];
    return filas.map(([num, horas, estado, nombre, localidad, its]) => {
      const items = its.map(([id, cant]) => { const p = prods.find(x => x.id === id); return { id, nombre: p.nombre, precio: p.precio, cant }; });
      return { num, fecha: ahora - horas * h, estado, ejemplo: true, cliente: { nombre, tel: '', entrega: 'envio', direccion: 'Dirección de ejemplo', localidad, provincia: '', nota: '' }, items, total: items.reduce((a, i) => a + i.precio * i.cant, 0) };
    });
  }
  const inicial = () => { const prods = productos(); return { rev: 1, proximo: 1009, productos: prods, pedidos: pedidosDeEjemplo(prods), ofertas: [], ajustes: { whatsapp: WHATSAPP, envioGratis: 0, aviso: '' } }; };
  const sanear = d => {
    if (!d || !Array.isArray(d.productos) || !Array.isArray(d.pedidos) || !d.ajustes) return inicial();
    if (!Array.isArray(d.ofertas)) d.ofertas = [];
    if (!d.ajustes.whatsapp) d.ajustes.whatsapp = WHATSAPP;
    return d;
  };

  // Caché local: lo que se vio por última vez, para no arrancar en blanco
  // mientras Firestore conecta (o si la red falla).
  let memoria = null;
  try { memoria = sanear(JSON.parse(localStorage.getItem(CLAVE))); } catch (e) {}
  if (!memoria) memoria = inicial();

  const oyentes = new Set();
  function leer() { return memoria; }
  function guardarCache(d) { try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) {} }
  function avisar() { oyentes.forEach(f => f(memoria)); }

  // Conexión a Firestore: un único documento compartido por la tienda y el
  // backoffice. setDocRemoto queda null hasta que el SDK termina de cargar;
  // los cambios hechos antes de eso se guardan igual en memoria/caché local
  // y se sincronizan apenas la conexión está lista.
  let setDocRemoto = null;
  (async () => {
    try {
      const [{ initializeApp }, { getFirestore, doc, onSnapshot, setDoc }] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js'),
      ]);
      const app = initializeApp(FIREBASE_CONFIG);
      const db = getFirestore(app);
      const ref = doc(db, 'tienda', 'datos');
      setDocRemoto = d => setDoc(ref, d).catch(() => {});
      onSnapshot(ref, snap => {
        if (snap.exists()) {
          memoria = sanear(snap.data());
        } else {
          memoria = inicial();
          setDocRemoto(memoria);
        }
        guardarCache(memoria);
        avisar();
      }, () => { /* sin conexión: seguimos con la caché local */ });
    } catch (e) { /* el SDK no cargó (sin red, bloqueado, etc.): modo solo-local */ }
  })();

  /* fn recibe una copia de los datos y la modifica; el cambio se ve al
   * instante en esta pestaña y se sincroniza en segundo plano con Firestore,
   * que a su vez empuja el mismo cambio a cualquier otra pestaña abierta. */
  function cambiar(fn) {
    const d = JSON.parse(JSON.stringify(leer()));
    const r = fn(d); d.rev = (d.rev || 0) + 1;
    memoria = d;
    guardarCache(d);
    avisar();
    if (setDocRemoto) setDocRemoto(d);
    return { ok: true, valor: r };
  }

  window.Tienda = {
    ESTADOS, CATEGORIAS, leer, cambiar,
    suscribir(f) { oyentes.add(f); return () => oyentes.delete(f); },
    fmt: n => '$' + Math.round(n || 0).toLocaleString('es-AR'),
    crearPedido(cliente, cantidades) {
      return cambiar(d => {
        const items = [];
        Object.entries(cantidades).forEach(([id, q]) => {
          const p = d.productos.find(x => x.id === id && x.visible); if (!p) return;
          const cant = p.stock == null ? q : Math.min(q, p.stock); if (cant <= 0) return;
          if (p.stock != null) p.stock -= cant;
          items.push({ id, nombre: p.nombre, precio: p.precio, cant });
        });
        if (!items.length) return null;
        const pedido = { num: d.proximo++, fecha: Date.now(), estado: 'Nuevo', cliente, items, total: items.reduce((a, i) => a + i.precio * i.cant, 0) };
        d.pedidos.unshift(pedido); return pedido;
      }).valor;
    },
    /* Cancelar devuelve el stock; reabrir un cancelado lo vuelve a descontar */
    cambiarEstado(num, estado) {
      cambiar(d => {
        const o = d.pedidos.find(x => x.num === num); if (!o || o.estado === estado) return;
        const signo = estado === 'Cancelado' ? 1 : o.estado === 'Cancelado' ? -1 : 0;
        if (signo && !o.ejemplo) o.items.forEach(i => { const p = d.productos.find(x => x.id === i.id); if (p && p.stock != null) p.stock = Math.max(0, p.stock + signo * i.cant); });
        o.estado = estado;
      });
    },
  };
})();
