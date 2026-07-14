import { useEffect, useRef, useState } from 'react';
import { api, tiempoRelativo } from '../api.js';
import { usePolling, FooterBar, ContainerIcon, Toast, useToast } from '../components/common.jsx';

// LINE_DELIVERED es transitorio (el sistema pasa en automatico a FULL_RECEIVED)
const PASOS = [
  { estados: ['REQUESTED'], lbl: 'Solicitado' },
  { estados: ['READY'], lbl: 'Preparado' },
  { estados: ['PICKUP'], lbl: 'En ruta' },
  { estados: ['LINE_DELIVERED', 'FULL_RECEIVED'], lbl: 'En línea' },
  { estados: ['CLOSED'], lbl: 'Cerrado' },
];

const ETIQUETA = {
  REQUESTED: 'Esperando almacén',
  READY: 'Preparado — la ruta va por él',
  PICKUP: 'Vacío en camino a tu línea',
  LINE_DELIVERED: 'En tu línea - esperando entrega a almacén',
  FULL_RECEIVED: 'En tu línea ',
};

const CANCEL_VENTANA_S = 15;

export default function LineaView({ sesion, onSalir }) {
  const { user } = sesion;
  const linea = user.asignacion;
  const [catalogo, setCatalogo] = useState([]);
  const [sols, setSols] = useState([]);
  const [toast, showToast] = useToast();
  const prevIds = useRef(new Set());

  // tick de 1 s para el contador de cancelacion y tiempos relativos
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const refetch = usePolling(async (alive) => {
    try {
      const [meta, data] = await Promise.all([api.meta(), api.solicitudes()]);
      if (!alive) return;
      // cada linea tiene sus propios tipos de contenedores (lineas.json)
      const miLinea = meta.lineas.find((l) => l.lineId === linea);
      const tipos = miLinea?.contenedores || [];
      setCatalogo(meta.contenedores.filter((c) => tipos.includes(c.id)));
      setSols(data);

      // aviso cuando una solicitud propia termina
      const activasIds = new Set(
        data
          .filter((s) => s.linea === linea && !['CLOSED', 'CANCELLED'].includes(s.estado))
          .map((s) => s.id)
      );
      for (const id of prevIds.current) {
        if (!activasIds.has(id)) {
          const fin = data.find((s) => s.id === id);
          if (fin?.estado === 'CLOSED') showToast(`Solicitud #${id} cerrada`);
          if (fin?.estado === 'CANCELLED') showToast(`Solicitud #${id} cancelada`);
        }
      }
      prevIds.current = activasIds;
    } catch { /* servidor no disponible; el siguiente poll reintenta */ }
  });

  // ciclo activo propio por tipo de contenedor
  const activaDe = (contenedorId) =>
    sols.find(
      (s) =>
        s.linea === linea &&
        s.contenedorId === contenedorId &&
        !['CLOSED', 'CANCELLED'].includes(s.estado)
    );

  const solicitar = async (c) => {
    try {
      await api.crearSolicitud(c.id, linea, user.username);
      refetch();
    } catch (err) {
      showToast(err.message);
    }
  };

  const cancelar = async (cr) => {
    try {
      await api.cancelar(cr.id, user.username);
      refetch();
    } catch (err) {
      showToast(err.message);
    }
  };

  const segRestantes = (cr) =>
    CANCEL_VENTANA_S - Math.floor((Date.now() - Date.parse(cr.fechaCreacion)) / 1000);

  return (
    <div className="screen">
      <div className="screen-title">Solicitar Contenedor</div>
      <div className="screen-body">
        <div className="card-grid">
          {catalogo.map((c) => {
            const cr = activaDe(c.id);
            const pasoIdx = cr ? PASOS.findIndex((p) => p.estados.includes(cr.estado)) : -1;
            const restante = cr ? segRestantes(cr) : 0;
            const puedeCancelar = cr && cr.estado === 'REQUESTED' && restante > 0;
            return (
              <div key={c.id} className={`cr-card ${cr ? 'active' : ''}`}>
                <div className="cr-info">
                  <span className="name">{c.name}</span>
                  <span className="sub">Tipo: <b>{c.tipo}</b></span>

                  {!cr ? (
                    <button className="btn-action" onClick={() => solicitar(c)}>
                      Solicitar
                    </button>
                  ) : (
                    <>
                      <div className="mini-steps">
                        {PASOS.map((p, i) => (
                          <span key={p.lbl} style={{ display: 'contents' }}>
                            {i > 0 && <span className={`conn ${i <= pasoIdx ? 'done' : ''}`} />}
                            <span
                              className={`md ${i < pasoIdx ? 'done' : i === pasoIdx ? 'cur' : ''}`}
                              title={p.lbl}
                            />
                          </span>
                        ))}
                      </div>
                      <span className="cr-state">{ETIQUETA[cr.estado]}</span>
                      <span className="sub">
                        Solicitud #{cr.id} · {tiempoRelativo(cr.fechaCreacion)}
                      </span>
                      {puedeCancelar && (
                        <button className="btn-ghost" onClick={() => cancelar(cr)}>
                          Cancelar ({restante} s)
                        </button>
                      )}
                    </>
                  )}
                </div>
                <div className="cr-img"><ContainerIcon tipo={c.tipo} /></div>
              </div>
            );
          })}
        </div>
      </div>

      <FooterBar left={<span>LINEA {'{'}{linea}{'}'}</span>} onSalir={onSalir} />
      <Toast msg={toast} />
    </div>
  );
}
