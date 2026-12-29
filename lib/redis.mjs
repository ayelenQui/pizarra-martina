const environment = process.env.VERCEL_ENV || 'development';
const entriesKey = `pizarra-martina-2027:${environment}:mensajes`;
const photosKey = `pizarra-martina-2027:${environment}:fotos`;

const saveOnce = `
local existing = redis.call('HGET', KEYS[1], ARGV[1])
if existing then
  return {0, existing}
end
if ARGV[3] ~= '' then
  redis.call('HSET', KEYS[2], ARGV[1], ARGV[3])
end
redis.call('HSET', KEYS[1], ARGV[1], ARGV[2])
return {1, ARGV[2]}
`;

async function command(args) {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error('Redis configuration missing');
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(6000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || !Object.hasOwn(data, 'result'))
    throw new Error('Redis command failed');
  return data.result;
}

export async function listEntries() {
  const entries = await command(['HVALS', entriesKey]);
  return (entries ?? []).map(value => JSON.parse(value)).sort((a, b) =>
    Date.parse(b.publishedAt) - Date.parse(a.publishedAt) || b.id.localeCompare(a.id));
}

export async function saveEntry(entry, photo) {
  const [created, saved] = await command([
    'EVAL', saveOnce, '2', entriesKey, photosKey,
    entry.id, JSON.stringify(entry), photo?.toString('base64') ?? '',
  ]);
  return { created: created === 1, entry: JSON.parse(saved) };
}

export async function getPhoto(id) {
  const photo = await command(['HGET', photosKey, id]);
  return photo ? Buffer.from(photo, 'base64') : null;
}
