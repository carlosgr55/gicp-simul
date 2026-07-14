# GICP — Simulación (React + Node)

Simulación del ciclo de solicitud, preparación, transporte y cierre de contenedores
(`REQUESTED → READY → PICKUP → LINE_DELIVERED → FULL_RECEIVED → CLOSED`, + `CANCELLED`).

Sin backend real: la API Node/Express carga los `.json` de `server/data/` y mantiene
el estado en memoria (reiniciar el servidor restaura los datos de semilla).

## Ejecutar

```
npm run dev
```

- Cliente: http://localhost:5173
- API: http://localhost:4000

Para ver el flujo completo abre 3 pestañas del navegador e inicia sesión con un rol
distinto en cada una (el polling de 5 s sincroniza las pantallas solo).

## Usuarios de demo (contraseña: `1234`)

| Usuario   | Rol     | Asignación |
|-----------|---------|------------|
| CM48…CM51 | LINEA   | Su propia línea |
| almacen   | ALMACEN | Almacén único |
| ruta1/2   | RUTA    | R1 / R2 (líneas según turno actual) |

## Datos de semilla (`server/data/`)

- `usuarios.json` — userId, username, password, rol, asignacion
- `contenedores.json` — id, name, tipo (retornable | no retornable | carton), imagen
- `turnos.json` — shiftId, shiftName
- `lineas.json` — lineId, lineName, contenedores (tipos que puede solicitar esa línea)
- `rutas.json` — routeId, routeName, shiftId, lineasAsociadas
- `solicitudes.json` — id, contenedorId, linea, ruta, estado, solicitadoPor, fechaCreacion, historial[]

## Reglas implementadas

- El bloqueo es **por (línea, tipo de contenedor)**: cada línea puede tener un ciclo
  activo por cada tipo; que la línea A tenga el tipo X activo no impide que la línea B
  solicite el mismo tipo X.
- Cancelación solo durante los **primeros 15 segundos** tras solicitar (y mientras
  el almacén no marque LISTO).
- Al **entregar el vacío** en línea, el sistema marca en automático `FULL_RECEIVED`;
  el almacén confirma la recepción del lleno al **CERRAR** la solicitud.
- Alerta visual en Almacén si una solicitud lleva **> 10 min** en `REQUESTED`.
- Auto-cancelación por sistema a los **15 min** en `REQUESTED`.
- El turno actual se calcula por hora (06–14 T1, 14–22 T2, 22–06 T3) y define
  las líneas asociadas a cada ruta.
# gicp-simul
