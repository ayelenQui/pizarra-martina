import { json, methodNotAllowed, reportFailure, sameOrigin, uuidPattern } from '../../lib/http.mjs';
import { publish } from '../../lib/signalr.mjs';

export default {
  async fetch(request) {
    if (request.method !== 'POST') return methodNotAllowed('POST');
    if (!sameOrigin(request)) return json({ error: 'Origen no permitido.' }, 403);
    if (!request.headers.get('content-type')?.startsWith('application/json') ||
        Number(request.headers.get('content-length')) > 256) return json({ error: 'Aviso no válido.' }, 400);
    const input = await request.json().catch(() => null);
    if (!input || typeof input.id !== 'string' || !uuidPattern.test(input.id) || typeof input.active !== 'boolean') {
      return json({ error: 'Aviso no válido.' }, 400);
    }
    try {
      await publish('TypingChanged', [input.id, input.active]);
      return new Response(null, { status: 204 });
    } catch (error) {
      reportFailure('No se pudo avisar escritura por SignalR', error);
      return json({ error: 'Aviso en vivo no disponible.' }, 503);
    }
  },
};
