import express, { Request, Response } from 'express';
import { env } from './config/env';
import { mapDetalle, mapResumen } from './mapper';
import { PeerError, peerConfigurado, peerGet } from './peerClient';

/**
 * Servicio de integracion (federacion): unico componente de YoUSAC que habla
 * con el catalogo del grupo aliado. Solo es alcanzable desde el api-gateway
 * (Service ClusterIP, sin Ingress), que es quien autentica al usuario.
 */
const app = express();

const origen = () => ({
  id: env.peer.idOrigen,
  nombre: env.peer.nombre,
  etiqueta: env.peer.etiqueta,
});

app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', service: 'federation-service', configurado: peerConfigurado() });
});

/**
 * Busqueda en el catalogo del aliado. Si el aliado no responde NO se
 * propaga el error: se devuelve una lista vacia con disponible=false para
 * que el buscador unificado siga mostrando al menos las clases locales.
 */
app.get('/clases', async (req: Request, res: Response) => {
  const busqueda = typeof req.query.busqueda === 'string' ? req.query.busqueda : '';
  const pagina = Math.max(1, Math.floor(Number(req.query.pagina) || 1));
  const vacio = { origen: origen(), total: 0, pagina, totalPaginas: 0, items: [] as unknown[] };

  if (!peerConfigurado()) {
    return res.status(200).json({ ...vacio, disponible: false, motivo: 'Federacion no configurada.' });
  }
  try {
    const raw = await peerGet<any>(`/clases?busqueda=${encodeURIComponent(busqueda)}&pagina=${pagina}`);
    const items = (Array.isArray(raw?.items) ? raw.items : []).map(mapResumen).filter(Boolean);
    return res.status(200).json({
      origen: origen(),
      disponible: true,
      total: Number(raw?.total) || 0,
      pagina: Number(raw?.pagina) || pagina,
      totalPaginas: Number(raw?.totalPaginas) || 0,
      items,
    });
  } catch (err) {
    console.error('[federation-service] Error consultando clases del aliado:', (err as Error).message);
    return res.status(200).json({ ...vacio, disponible: false, motivo: (err as Error).message });
  }
});

/** Detalle (marcadores + material) de una clase del aliado, por SU id. */
app.get('/clases/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  // Solo digitos: el id se interpola en la URL del aliado.
  if (!/^\d{1,9}$/.test(id)) {
    return res.status(400).json({ success: false, message: 'Id de clase externa invalido.' });
  }
  if (!peerConfigurado()) {
    return res.status(503).json({ success: false, message: 'Federacion no configurada.' });
  }
  try {
    const raw = await peerGet<any>(`/clases/${id}`);
    const detalle = mapDetalle(raw);
    if (!detalle) {
      return res.status(404).json({ success: false, message: 'La clase externa no es reproducible en YoUSAC.' });
    }
    return res.status(200).json({ origen: origen(), ...detalle });
  } catch (err) {
    if (err instanceof PeerError && err.status === 404) {
      return res.status(404).json({ success: false, message: 'Clase externa no encontrada.' });
    }
    console.error('[federation-service] Error consultando detalle del aliado:', (err as Error).message);
    return res.status(502).json({ success: false, message: 'El catalogo del aliado no esta disponible.' });
  }
});

app.listen(env.port, () => {
  console.log(
    `[federation-service] Escuchando en :${env.port} (aliado: ${env.peer.nombre}, ` +
      `${peerConfigurado() ? env.peer.url : 'SIN CONFIGURAR'})`
  );
});
