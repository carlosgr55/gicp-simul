import { useState } from 'react';
import Login from './views/Login.jsx';
import LineaView from './views/LineaView.jsx';
import AlmacenView from './views/AlmacenView.jsx';
import RutaView from './views/RutaView.jsx';

export default function App() {
  const [sesion, setSesion] = useState(() => {
    const raw = sessionStorage.getItem('gicp-sesion');
    return raw ? JSON.parse(raw) : null;
  });

  const onLogin = (data) => {
    sessionStorage.setItem('gicp-sesion', JSON.stringify(data));
    setSesion(data);
  };
  const onSalir = () => {
    sessionStorage.removeItem('gicp-sesion');
    setSesion(null);
  };

  if (!sesion) return <Login onLogin={onLogin} />;

  const { user } = sesion;
  if (user.rol === 'LINEA') return <LineaView sesion={sesion} onSalir={onSalir} />;
  if (user.rol === 'ALMACEN') return <AlmacenView sesion={sesion} onSalir={onSalir} />;
  if (user.rol === 'RUTA') return <RutaView sesion={sesion} onSalir={onSalir} />;
  return null;
}
