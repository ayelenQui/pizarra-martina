import { SignJWT } from 'jose';

const hub = process.env.VERCEL_ENV === 'production' ? 'pizarraMartina' : 'pizarraMartinaPruebas';

function service() {
  const connectionString = process.env.AZURE_SIGNALR_CONNECTION_STRING || '';
  const fields = new Map(connectionString.split(';').filter(Boolean).map(part => {
    const separator = part.indexOf('=');
    return [part.slice(0, separator).trim().toLowerCase(), part.slice(separator + 1).trim()];
  }));
  const endpoint = new URL(fields.get('endpoint') || 'https://invalid.invalid');
  const key = fields.get('accesskey');
  if (!key || endpoint.protocol !== 'https:' || !endpoint.hostname.endsWith('.service.signalr.net')) {
    throw new Error('Azure SignalR configuration missing or invalid');
  }
  return { origin: endpoint.origin, key: new TextEncoder().encode(key) };
}

function sign(audience, key, lifespan) {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime(lifespan)
    .sign(key);
}

export async function negotiate() {
  const { origin, key } = service();
  const url = `${origin}/client/?hub=${encodeURIComponent(hub)}`;
  return { url, accessToken: await sign(url, key, '1h') };
}

export async function publish(target, args) {
  const { origin, key } = service();
  const url = `${origin}/api/v1/hubs/${encodeURIComponent(hub)}`;
  const token = await sign(url, key, '2m');
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ target, arguments: args }),
    signal: AbortSignal.timeout(2500),
  });
  if (!response.ok) throw new Error('Azure SignalR publish failed');
}
