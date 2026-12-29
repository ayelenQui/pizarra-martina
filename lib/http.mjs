export const maxPhotoBytes = 600_000;
export const maxRequestBytes = 700_000;
export const uuidPattern = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;

export function json(value, status = 200, headers = {}) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

export function methodNotAllowed(allow) {
  return json({ error: 'Método no disponible.' }, 405, { Allow: allow });
}

export function sameOrigin(request) {
  const origin = request.headers.get('origin');
  return !origin || origin === new URL(request.url).origin;
}

export function reportFailure(context, error) {
  // Provider responses and URLs can contain account information.
  console.error(context, error?.name || 'Error');
}
