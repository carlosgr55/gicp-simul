import { useEffect, useRef, useState } from 'react';

// Polling cada 5 s (segun el diagrama de secuencia). refetch() fuerza una lectura inmediata.
export function usePolling(fn, intervalMs = 5000) {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    const run = () => fnRef.current && fnRef.current(alive);
    run();
    const id = setInterval(run, intervalMs);
    return () => { alive = false; clearInterval(id); };
  }, [intervalMs, tick]);
  return () => setTick((t) => t + 1);
}

export function RelojAhora() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const p = (n) => String(n).padStart(2, '0');
  return (
    <span className="footer-clock">
      {p(now.getDate())}-{p(now.getMonth() + 1)}-{now.getFullYear()} {p(now.getHours())}:{p(now.getMinutes())}:{p(now.getSeconds())}
    </span>
  );
}

export function FooterBar({ left, onSalir, children }) {
  return (
    <div className="footer-bar">
      {left}
      {children}
      <span className="spacer" />
      <RelojAhora />
      <button className="btn-salir" onClick={onSalir}>SALIR</button>
    </div>
  );
}

// Imagen del contenedor: SVG segun tipo (retornable / no retornable / carton)
export function ContainerIcon({ tipo }) {
  const stroke = '#cfcfcf';
  const common = { fill: 'none', stroke, strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' };
  return (
    <svg width="96" height="96" viewBox="0 0 100 100" aria-label={tipo}>
      {tipo === 'carton' ? (
        <g {...common}>
          <path d="M20 38 L50 24 L80 38 L80 74 L50 88 L20 74 Z" />
          <path d="M20 38 L50 52 L80 38" />
          <path d="M50 52 L50 88" />
          <path d="M35 31 L65 45" strokeWidth="2" />
        </g>
      ) : tipo === 'no retornable' ? (
        <g {...common}>
          <rect x="18" y="34" width="64" height="46" rx="3" />
          <path d="M18 48 L82 48" strokeWidth="2" />
          <path d="M30 34 L30 80 M50 34 L50 80 M70 34 L70 80" strokeWidth="2" opacity="0.6" />
          <path d="M40 12 L60 12 M50 12 L50 26 M44 20 L50 26 L56 20" strokeWidth="2.5" />
        </g>
      ) : (
        <g {...common}>
          <rect x="18" y="34" width="64" height="46" rx="3" />
          <path d="M18 48 L82 48" strokeWidth="2" />
          <path d="M30 34 L30 80 M50 34 L50 80 M70 34 L70 80" strokeWidth="2" opacity="0.6" />
          <path d="M36 16 a14 8 0 0 1 28 0" strokeWidth="2.5" />
          <path d="M64 16 L64 22 M64 16 L58 18" strokeWidth="2.5" />
          <path d="M36 16 L36 10 M36 16 L42 14" strokeWidth="2.5" />
        </g>
      )}
    </svg>
  );
}

export function Toast({ msg }) {
  if (!msg) return null;
  return <div className="toast">{msg}</div>;
}

export function useToast() {
  const [msg, setMsg] = useState('');
  const timer = useRef(null);
  const show = (m) => {
    setMsg(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(''), 4000);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return [msg, show];
}
