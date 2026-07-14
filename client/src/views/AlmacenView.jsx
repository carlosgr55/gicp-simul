import { useState } from 'react';
import { api, tiempoRelativo } from '../api.js';
import { usePolling, FooterBar, ContainerIcon, Toast, useToast } from '../components/common.jsx';

export default function AlmacenView({ sesion, onSalir }) {
  const { user } = sesion;
  const [tab, setTab] = useState('nuevas');
  const [sols, setSols] = useState([]);
  const [toast, showToast] = useToast();

  const refetch = usePolling(async (alive) => {
    try {
      const data = await api.solicitudes();
      if (alive) setSols(data);
    } catch { /* reintenta en el siguiente poll */ }
  });

  const nuevas = sols.filter((s) => s.estado === 'REQUESTED');
  const llenas = sols.filter((s) => s.estado === 'FULL_RECEIVED');

  const accion = async (cr, estado) => {
    try {
      await api.transicion(cr.id, estado, user.username);
      refetch();
    } catch (err) {
      showToast(err.message);
    }
  };

  const lista = tab === 'nuevas' ? nuevas : llenas;

  return (
    <div className="screen">
      <div className="screen-title">Almacén</div>
      <div className="screen-body">
        <div className="tabs">
          <button className={`tab ${tab === 'nuevas' ? 'active' : ''}`} onClick={() => setTab('nuevas')}>
            Solicitudes Nuevas
            <span className={`dot ${nuevas.length === 0 ? 'zero' : ''}`}>{nuevas.length}</span>
          </button>
          <button className={`tab ${tab === 'llenas' ? 'active' : ''}`} onClick={() => setTab('llenas')}>
            Recibir Contenedor Lleno
            <span className={`dot ${llenas.length === 0 ? 'zero' : ''}`}>{llenas.length}</span>
          </button>
        </div>

        {lista.length === 0 ? (
          <div className="empty-note">
            {tab === 'nuevas' ? 'Sin solicitudes nuevas' : 'Sin contenedores llenos por recibir'}
          </div>
        ) : (
          <div className="card-grid">
            {lista.map((cr) => (
              <div key={cr.id} className="cr-card">
                <div className="cr-info">
                  <span className="name">{cr.contenedor?.name}</span>
                  <span className="sub">Línea: <b>{cr.linea}</b> · Ruta: <b>{cr.ruta || '—'}</b></span>
                  <span className="sub">
                    Solicitud #{cr.id} · {tiempoRelativo(cr.fechaCreacion)}
                  </span>
                  {cr.alertaRetraso && (
                    <span className="badge-alert">⚠ +10 min sin preparar</span>
                  )}
                  <button
                    className="btn-action"
                    onClick={() => accion(cr, tab === 'nuevas' ? 'READY' : 'CLOSED')}
                  >
                    {tab === 'nuevas' ? 'Listo' : 'Cerrar'}
                  </button>
                </div>
                <div className="cr-img"><ContainerIcon tipo={cr.contenedor?.tipo} /></div>
              </div>
            ))}
          </div>
        )}
      </div>

      <FooterBar left={<span>ALMACÉN</span>} onSalir={onSalir} />
      <Toast msg={toast} />
    </div>
  );
}
