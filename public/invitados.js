const form = document.querySelector('#guestbook');
const message = document.querySelector('#message');
const photoInput = document.querySelector('#photo');
const preview = document.querySelector('#preview');
const removePhoto = document.querySelector('#remove-photo');
const status = document.querySelector('#status');
const signaturePreview = document.querySelector('#signature-preview');
const fontSelect = form.elements.namedItem('font');
const colorSelect = form.elements.namedItem('color');
const button = form.querySelector('[type="submit"]');

let photo = null;
let previewUrl = '';
let photoVersion = 0;
let photoLoading = false;
let sending = false;
let lastTyping = 0;
let typingTimer;
let draftId = newId();

function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

function typing(active) {
  fetch('/api/signalr/escribiendo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: draftId, active }),
    keepalive: true,
  }).catch(() => {});
}

function stopTyping() {
  clearTimeout(typingTimer);
  if (lastTyping) typing(false);
  lastTyping = 0;
}

function updateSignaturePreview() {
  const style = {font: fontSelect.value, color: colorSelect.value};
  styleDedication(signaturePreview, style);
  styleDedication(message, style);
  signaturePreview.textContent = message.value.trim() || 'Así se va a ver tu letra';
}

form.querySelector('.font-picker').addEventListener('change', updateSignaturePreview);
colorSelect.addEventListener('change', updateSignaturePreview);
updateSignaturePreview();

message.addEventListener('input', () => {
  updateSignaturePreview();
  if (!message.value.trim()) { stopTyping(); return; }
  const now = Date.now();
  if (now - lastTyping > 2400) {
    typing(true);
    lastTyping = now;
  }
  clearTimeout(typingTimer);
  typingTimer = setTimeout(stopTyping, 3200);
});

message.addEventListener('blur', stopTyping);
addEventListener('pagehide', stopTyping);

function clearPhoto() {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = '';
  photo = null;
  preview.hidden = true;
  preview.removeAttribute('src');
  removePhoto.hidden = true;
}

async function preparePhoto(file) {
  const image = new Image();
  const source = URL.createObjectURL(file);
  try {
    image.src = source;
    await image.decode();
    const canvas = document.createElement('canvas');
    const pixels = canvas.getContext('2d');
    for (const [side, quality] of [[1200, .83], [1200, .67], [900, .64], [720, .58]]) {
      const scale = Math.min(1, side / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      pixels.fillStyle = '#fff';
      pixels.fillRect(0, 0, canvas.width, canvas.height);
      pixels.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (blob?.type === 'image/jpeg' && blob.size <= 600_000) return blob;
    }
    throw new Error('No pudimos comprimir la foto.');
  } finally {
    URL.revokeObjectURL(source);
  }
}

photoInput.addEventListener('change', async () => {
  const version = ++photoVersion;
  clearPhoto();
  const file = photoInput.files[0];
  if (!file) { photoLoading = false; button.disabled = sending; return; }
  photoLoading = true;
  button.disabled = true;
  status.textContent = 'Preparando la foto…';
  try {
    const prepared = await preparePhoto(file);
    if (version !== photoVersion) return;
    photo = prepared;
    previewUrl = URL.createObjectURL(photo);
    preview.src = previewUrl;
    preview.hidden = removePhoto.hidden = false;
    status.textContent = '';
  } catch {
    if (version !== photoVersion) return;
    photoInput.value = '';
    status.textContent = 'No pudimos abrir esa foto. Probá con otra.';
  } finally {
    if (version === photoVersion) {
      photoLoading = false;
      button.disabled = sending;
    }
  }
});

removePhoto.addEventListener('click', () => {
  photoVersion++;
  photoInput.value = '';
  clearPhoto();
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (photoLoading || sending) return;
  if (!message.value.trim() || !form.elements.namedItem('name').value.trim()) {
    status.textContent = 'Completá tu nombre y tu mensaje.';
    return;
  }
  const data = new FormData(form);
  data.set('id', draftId);
  if (photo) data.set('photo', photo, 'foto.jpg');
  sending = true;
  button.disabled = photoInput.disabled = removePhoto.disabled = true;
  status.textContent = 'Publicando…';
  stopTyping();
  try {
    const response = await fetch('/api/mensajes', { method: 'POST', body: data });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'No pudimos publicar. Probá de nuevo.');
    form.reset();
    updateSignaturePreview();
    clearPhoto();
    draftId = newId();
    status.textContent = '¡Tu recuerdo ya está en la pizarra!';
  } catch (error) {
    status.textContent = error.message || 'Se cortó la conexión. Probá de nuevo.';
  } finally {
    sending = false;
    button.disabled = photoInput.disabled = removePhoto.disabled = false;
  }
});
