import { json, methodNotAllowed, reportFailure, sameOrigin } from '../../lib/http.mjs';
import { negotiate } from '../../lib/signalr.mjs';

export default {
  async fetch(request) {
    if (request.method !== 'POST') return methodNotAllowed('POST');
    if (!sameOrigin(request)) return json({ error: 'Origen no permitido.' }, 403);
    try { return json(await negotiate()); }
    catch (error) {
      reportFailure('No se pudo negociar SignalR', error);
      return json({ error: 'Falta configurar la conexión en vivo.' }, 503);
    }
  },
};
