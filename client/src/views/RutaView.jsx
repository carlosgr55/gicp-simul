import { useState } from 'react';
import { api, tiempoRelativo } from '../api.js';
import { usePolling, FooterBar, ContainerIcon, Toast, useToast } from '../components/common.jsx';

export default function RutaView({ sesion, onSalir }) {
  const { user, contexto } = sesion;
  const misLineas = contexto?.lineasAsociadas || [];
  const [sols, setSols] = useState([]);
  const [toast, showToast] = useToast();

  const refetch = usePolling(async (alive) => {
    try {
      const data = await api.solicitudes();
      if (alive) setSols(data.filter((s) => misLineas.includes(s.linea)));
    } catch { /* reintenta en el siguiente poll */ }
  });

  // RECOGER: vacios listos en almacen (READY)
  const porRecoger = sols.filter((s) => s.estado === 'READY');
  // ENTREGAR: vacios que la ruta ya trae a bordo (PICKUP). Al entregar,
  // el sistema marca en automatico la recepcion del lleno (FULL_RECEIVED).
  const porEntregar = sols.filter((s) => s.estado === 'PICKUP');

  const accion = async (cr, estado) => {
    try {
      await api.transicion(cr.id, estado, user.username);
      refetch();
    } catch (err) {
      showToast(err.message);
    }
  };

  const Card = ({ cr, origen, lleno, btn, onClick }) => (
    <div className="cr-card">
      <div className="cr-info">
        <span className="name">{origen}</span>
        <span className="sub">
          {cr.contenedor?.name} <span className={`tag ${lleno ? 'lleno' : 'vacio'}`}>{lleno ? 'Lleno' : 'Vacío'}</span>
        </span>
        <span className="sub">Solicitud #{cr.id} · {tiempoRelativo(cr.fechaCreacion)}</span>
        <button className="btn-action" onClick={onClick}>{btn}</button>
      </div>
      <div className="cr-img"><ContainerIcon tipo={cr.contenedor?.tipo} /></div>
    </div>
  );

  return (
    <div className="screen">
      <div className="screen-title">Ruta</div>
      <div className="screen-body">
        <div className="ruta-cols">
          <div className="ruta-col">
            <h3>
              Entregar
              <span className={`dot ${porEntregar.length === 0 ? 'zero' : ''}`}>{porEntregar.length}</span>
            </h3>
            <div className="list">
              {porEntregar.length === 0 && <div className="empty-note">Nada a bordo por entregar</div>}
              {porEntregar.map((cr) => (
                <Card
                  key={cr.id}
                  cr={cr}
                  origen={`Línea ${cr.linea}`}
                  lleno={false}
                  btn="Entregar"
                  onClick={() => accion(cr, 'LINE_DELIVERED')}
                />
              ))}
            </div>
          </div>

          <div className="ruta-col">
            <h3>
              Recoger
              <span className={`dot ${porRecoger.length === 0 ? 'zero' : ''}`}>{porRecoger.length}</span>
            </h3>
            <div className="list">
              {porRecoger.length === 0 && <div className="empty-note">Nada pendiente por recoger</div>}
              {porRecoger.map((cr) => (
                <Card
                  key={cr.id}
                  cr={cr}
                  origen="Almacén"
                  lleno={false}
                  btn="Recoger"
                  onClick={() => accion(cr, 'PICKUP')}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <FooterBar
        left={<span>RUTA {contexto?.ruta?.routeId || user.asignacion}</span>}
        onSalir={onSalir}
      >
        <span>SHIFT {contexto?.turno?.shiftId}</span>
        <span style={{ fontWeight: 400, color: '#bdbdbd' }}>
          LÍNEAS ASOCIADAS: {misLineas.join(', ') || '—'}
        </span>
      </FooterBar>
      <Toast msg={toast} />
    </div>
  );
}
