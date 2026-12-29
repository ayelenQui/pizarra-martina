import { json, maxPhotoBytes, maxRequestBytes, methodNotAllowed, reportFailure, sameOrigin, uuidPattern } from '../lib/http.mjs';
import { listEntries, saveEntry } from '../lib/redis.mjs';
import { publish } from '../lib/signalr.mjs';

const fonts = new Set(['clasica', 'cursiva', 'moderna', 'manuscrita', 'retro', 'marcador', 'poster']);
const colors = new Set(['fucsia', 'violeta', 'azul', 'verde', 'negro']);
const positions = new Set(['auto', 'arriba-izq', 'arriba-der', 'abajo-izq', 'abajo-der']);

function choose(form, name, options, fallback) {
  const value = form.get(name);
  return options.has(value) ? value : fallback;
}

export default {
  async fetch(request) {
    if (request.method === 'GET') {
      try { return json(await listEntries()); }
      catch (error) {
        reportFailure('No se pudo consultar Redis', error);
        return json({ error: 'La lista no está disponible en este momento.' }, 503);
      }
    }
    if (request.method !== 'POST') return methodNotAllowed('GET, POST');
    if (!sameOrigin(request) || !request.headers.get('content-type')?.startsWith('multipart/form-data;')) {
      return json({ error: 'Abrí la pizarra desde el QR de la fiesta.' }, 400);
    }
    if (Number(request.headers.get('content-length')) > maxRequestBytes) {
      return json({ error: 'La foto es demasiado grande. Probá con otra.' }, 413);
    }

    let form;
    try { form = await request.formData(); }
    catch { return json({ error: 'No pudimos abrir el formulario.' }, 400); }

    const id = form.get('id');
    const rawName = form.get('name');
    const rawMessage = form.get('message');
    const name = typeof rawName === 'string' ? rawName.trim() : '';
    const message = typeof rawMessage === 'string' ? rawMessage.trim() : '';
    if (typeof id !== 'string' || !uuidPattern.test(id) || !name || name.length > 40 ||
        !message || message.length > 500 || /[\u0000-\u001f\u007f]/.test(name) ||
        /[\u0000-\u0008\u000b-\u000c\u000e-\u001f\u007f]/.test(message)) {
      return json({ error: 'Ingresá tu nombre y un mensaje de hasta 500 caracteres.' }, 400);
    }

    const photos = form.getAll('photo');
    let photo;
    if (photos.length) {
      const [file] = photos;
      if (photos.length !== 1 || !(file instanceof File) || file.type !== 'image/jpeg' ||
          file.size < 4 || file.size > maxPhotoBytes) {
        return json({ error: 'Elegí una foto JPG de hasta 600 KB.' }, 400);
      }
      photo = Buffer.from(await file.arrayBuffer());
      if (photo[0] !== 255 || photo[1] !== 216 || photo[2] !== 255 ||
          photo.at(-2) !== 255 || photo.at(-1) !== 217) {
        return json({ error: 'No pudimos leer esa foto. Elegí otra.' }, 400);
      }
    }

    const entry = {
      id: id.toLowerCase(), name, message, publishedAt: new Date().toISOString(),
      hasPhoto: Boolean(photo), font: choose(form, 'font', fonts, 'manuscrita'),
      color: choose(form, 'color', colors, 'fucsia'), position: choose(form, 'position', positions, 'auto'),
    };
    let saved;
    try { saved = await saveEntry(entry, photo); }
    catch (error) {
      reportFailure('No se pudo guardar en Redis', error);
      return json({ error: 'No pudimos guardar tu mensaje. Probá de nuevo.' }, 503);
    }
    if (saved.created) {
      try { await publish('MessagePublished', [saved.entry]); }
      catch (error) { reportFailure('Dedicatoria guardada sin aviso inmediato', error); }
    }
    return json(saved.entry);
  },
};
