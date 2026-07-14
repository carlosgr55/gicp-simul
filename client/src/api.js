async function request(url, options) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
  return data;
}

export const api = {
  login: (username, password) =>
    request('/api/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  meta: () => request('/api/meta'),
  solicitudes: () => request('/api/solicitudes'),
  crearSolicitud: (contenedorId, linea, username) =>
    request('/api/solicitudes', {
      method: 'POST',
      body: JSON.stringify({ contenedorId, linea, username }),
    }),
  transicion: (id, estado, por) =>
    request(`/api/solicitudes/${id}/transicion`, {
      method: 'POST',
      body: JSON.stringify({ estado, por }),
    }),
  cancelar: (id, por) =>
    request(`/api/solicitudes/${id}/cancelar`, {
      method: 'POST',
      body: JSON.stringify({ por }),
    }),
};

export function tiempoRelativo(iso) {
  const seg = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
  if (seg < 60) return `hace ${seg} s`;
  const min = Math.floor(seg / 60);
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  return `hace ${h} h ${min % 60} min`;
}
