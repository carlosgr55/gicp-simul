const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const PORT = 4000;

// ---- Carga de datos de semilla (simulacion: todo vive en memoria) ----
const loadJson = (name) =>
  JSON.parse(fs.readFileSync(path.join(__dirname, 'data', name), 'utf8'));

const usuarios = loadJson('usuarios.json');
const contenedores = loadJson('contenedores.json');
const turnos = loadJson('turnos.json');
const lineas = loadJson('lineas.json');
const rutas = loadJson('rutas.json');
let solicitudes = loadJson('solicitudes.json');

let nextId = solicitudes.reduce((m, s) => Math.max(m, s.id), 100) + 1;

// ---- Reglas de negocio ----
const ESTADOS_ACTIVOS = ['REQUESTED', 'READY', 'PICKUP', 'LINE_DELIVERED', 'FULL_RECEIVED'];
const TRANSICIONES = {
  REQUESTED: ['READY', 'CANCELLED'],
  READY: ['PICKUP'],
  PICKUP: ['LINE_DELIVERED'],
  LINE_DELIVERED: ['FULL_RECEIVED'],
  FULL_RECEIVED: ['CLOSED'],
};
const ALERTA_MS = 10 * 60 * 1000;      // REQUESTED > 10 min -> alerta a almacen
const AUTOCANCEL_MS = 15 * 60 * 1000;  // REQUESTED > 15 min -> auto-cancelacion
const CANCEL_VENTANA_MS = 15 * 1000;   // la linea solo puede cancelar en los primeros 15 s

function shiftActual() {
  const h = new Date().getHours();
  const shiftId = h >= 6 && h < 14 ? 1 : h >= 14 && h < 22 ? 2 : 3;
  const turno = turnos.find((t) => t.shiftId === shiftId) || turnos[0];
  return turno;
}

function rutaParaLinea(lineId) {
  const { shiftId } = shiftActual();
  const enTurno = rutas.find((r) => r.shiftId === shiftId && r.lineasAsociadas.includes(lineId));
  // fallback: cualquier turno, para que la simulacion funcione a toda hora
  return enTurno || rutas.find((r) => r.lineasAsociadas.includes(lineId)) || null;
}

function rutaDeUsuario(user) {
  const { shiftId } = shiftActual();
  return (
    rutas.find((r) => r.routeId === user.asignacion && r.shiftId === shiftId) ||
    rutas.find((r) => r.routeId === user.asignacion) ||
    null
  );
}

function pushEstado(cr, estado, por) {
  cr.estado = estado;
  cr.historial.push({ estado, fecha: new Date().toISOString(), por });
}

// Timeout del .md: auto-cancelar solicitudes REQUESTED con mas de 15 min
function aplicarTimeouts() {
  const ahora = Date.now();
  for (const cr of solicitudes) {
    if (cr.estado === 'REQUESTED' && ahora - Date.parse(cr.fechaCreacion) > AUTOCANCEL_MS) {
      pushEstado(cr, 'CANCELLED', 'sistema (timeout 15 min)');
    }
  }
}

function conDerivados(cr) {
  return {
    ...cr,
    contenedor: contenedores.find((c) => c.id === cr.contenedorId) || null,
    alertaRetraso:
      cr.estado === 'REQUESTED' && Date.now() - Date.parse(cr.fechaCreacion) > ALERTA_MS,
  };
}

// ---- API ----
const app = express();
app.use(cors());
app.use(express.json());

app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  const user = usuarios.find((u) => u.username === username && u.password === password);
  if (!user) return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });

  const { password: _omit, ...safe } = user;
  const turno = shiftActual();
  const contexto = { turno };
  if (user.rol === 'RUTA') {
    const ruta = rutaDeUsuario(user);
    contexto.ruta = ruta;
    contexto.lineasAsociadas = ruta ? ruta.lineasAsociadas : [];
  }
  res.json({ user: safe, contexto });
});

app.get('/api/meta', (_req, res) => {
  res.json({ contenedores, lineas, rutas, turnos, turnoActual: shiftActual() });
});

app.get('/api/solicitudes', (_req, res) => {
  aplicarTimeouts();
  res.json(solicitudes.map(conDerivados));
});

// UL solicita un contenedor
app.post('/api/solicitudes', (req, res) => {
  const { contenedorId, linea, username } = req.body || {};
  const contenedor = contenedores.find((c) => c.id === contenedorId);
  if (!contenedor) return res.status(400).json({ error: 'Contenedor inexistente' });

  // Regla: bloqueo por (linea, tipo de contenedor). Cada linea puede tener un ciclo
  // activo por cada tipo; otras lineas pueden solicitar el mismo tipo sin problema.
  const activa = solicitudes.find(
    (s) =>
      s.linea === linea &&
      s.contenedorId === contenedorId &&
      ESTADOS_ACTIVOS.includes(s.estado)
  );
  if (activa) {
    return res.status(409).json({
      error: `La linea ${linea} ya tiene un ciclo activo de ${contenedorId} (solicitud #${activa.id})`,
    });
  }

  const ruta = rutaParaLinea(linea);
  const ahora = new Date().toISOString();
  const cr = {
    id: nextId++,
    contenedorId,
    linea,
    ruta: ruta ? ruta.routeId : null,
    estado: 'REQUESTED',
    solicitadoPor: username,
    fechaCreacion: ahora,
    historial: [{ estado: 'REQUESTED', fecha: ahora, por: username }],
  };
  solicitudes.push(cr);
  res.status(201).json(conDerivados(cr));
});

// Transiciones de estado (LISTO, RECOGER, ENTREGAR, RECOGER LLENO, CERRAR)
app.post('/api/solicitudes/:id/transicion', (req, res) => {
  const cr = solicitudes.find((s) => s.id === Number(req.params.id));
  if (!cr) return res.status(404).json({ error: 'Solicitud no encontrada' });

  const { estado, por } = req.body || {};
  const permitidas = TRANSICIONES[cr.estado] || [];
  if (!permitidas.includes(estado)) {
    return res
      .status(409)
      .json({ error: `Transicion invalida: ${cr.estado} -> ${estado}` });
  }
  pushEstado(cr, estado, por || 'desconocido');
  // Al entregar el vacio en linea, el sistema marca en automatico la recepcion del lleno;
  // almacen lo confirma al CERRAR la solicitud.
  if (estado === 'LINE_DELIVERED') {
    pushEstado(cr, 'FULL_RECEIVED', 'sistema (auto al entregar vacio)');
  }
  res.json(conDerivados(cr));
});

// UL cancela: solo mientras el almacen no haya preparado (estado REQUESTED)
app.post('/api/solicitudes/:id/cancelar', (req, res) => {
  const cr = solicitudes.find((s) => s.id === Number(req.params.id));
  if (!cr) return res.status(404).json({ error: 'Solicitud no encontrada' });
  if (cr.estado !== 'REQUESTED') {
    return res
      .status(409)
      .json({ error: 'Solo se puede cancelar antes de que almacen prepare el contenedor' });
  }
  if (Date.now() - Date.parse(cr.fechaCreacion) > CANCEL_VENTANA_MS) {
    return res
      .status(409)
      .json({ error: 'Ventana de cancelacion vencida (15 segundos)' });
  }
  pushEstado(cr, 'CANCELLED', (req.body && req.body.por) || 'linea');
  res.json(conDerivados(cr));
});

app.listen(PORT, () => {
  console.log(`GICP simulacion API en http://localhost:${PORT}`);
});
