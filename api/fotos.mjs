import { json, methodNotAllowed, reportFailure, uuidPattern } from '../lib/http.mjs';
import { getPhoto } from '../lib/redis.mjs';

export default {
  async fetch(request) {
    if (!['GET', 'HEAD'].includes(request.method)) return methodNotAllowed('GET, HEAD');
    const id = new URL(request.url).searchParams.get('id');
    if (!uuidPattern.test(id)) return json({ error: 'Foto no encontrada.' }, 404);
    try {
      const photo = await getPhoto(id.toLowerCase());
      if (!photo) return json({ error: 'Foto no encontrada.' }, 404);
      return new Response(request.method === 'HEAD' ? null : photo, {
        headers: {
          'Content-Type': 'image/jpeg', 'Content-Length': String(photo.length),
          'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff',
        },
      });
    } catch (error) {
      reportFailure('No se pudo consultar la foto en Redis', error);
      return json({ error: 'La foto no está disponible en este momento.' }, 503);
    }
  },
};
