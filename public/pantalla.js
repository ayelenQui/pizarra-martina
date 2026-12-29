const book = document.querySelector('#book');
const openBook = document.querySelector('#open-book');
const zones = new Map([...book.querySelectorAll('[data-position]')]
  .map(zone => [zone.dataset.position, zone]));
const signaturesPerZone = 2;
const signaturesPerBoard = zones.size * signaturesPerZone;
const previous = document.querySelector('#previous');
const next = document.querySelector('#next');
const latest = document.querySelector('#latest');
const pageControls = document.querySelector('#page-controls');
const pageNumber = document.querySelector('#page-number');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const typing = document.querySelector('#typing');
const connection = document.querySelector('#connection');
const link = document.querySelector('#join-link');
const qrImage = document.querySelector('#qr');
const fullscreen = document.querySelector('#fullscreen');
const messages = new Map();
const typers = new Map();
let refreshId = 0;
let selectedBoard = null;
let rotatingBoard = null;
let rotationTimer;
let shownBoard = -1;
let shownEntries = '';
let boardCount = 0;

const guestUrl = new URL('/', location.href);
link.href = guestUrl.href;
try {
  const code = qrcode(0, 'M');
  code.addData(guestUrl.href, 'Byte');
  code.make();
  qrImage.src = code.createDataURL(5, 15);
  qrImage.hidden = false;
} catch {
  link.textContent = guestUrl.href;
}

fullscreen.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    connection.textContent = 'Podés activar pantalla completa desde el menú del navegador.';
  }
});

document.addEventListener('fullscreenchange', () => {
  fullscreen.textContent = document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa';
});

const layoutObserver = new ResizeObserver(changes => {
  for (const {target} of changes) {
    const note = target.closest('.dedication');
    const box = note.querySelector('.dedication-letter-box');
    const letter = box.firstElementChild;
    if (!box.clientHeight || !letter.offsetHeight) continue;
    const scale = Math.min(1, box.clientHeight / letter.offsetHeight);
    letter.style.setProperty('--dedication-scale', scale);
  }
});

function scheduleRotation() {
  clearTimeout(rotationTimer);
  if (book.hidden || selectedBoard !== null || boardCount <= 1) return;
  rotationTimer = setTimeout(() => {
    rotatingBoard = (shownBoard + 1) % boardCount;
    render();
    scheduleRotation();
  }, 15000);
}

function makeDedication(entry, useCamera) {
  const note = document.createElement('article');
  note.className = 'dedication dedication-style';
  note.dataset.entryId = entry.id;
  styleDedication(note, entry);

  const content = document.createElement('div');
  content.className = 'dedication-content';
  note.append(content);

  const message = document.createElement('p');
  message.textContent = entry.message;
  const name = document.createElement('h2');
  name.textContent = entry.name;
  const letterBox = document.createElement('div');
  letterBox.className = 'dedication-letter-box';
  const letter = document.createElement('div');
  letter.className = 'dedication-letter';
  letter.append(message, name);
  letterBox.append(letter);
  content.append(letterBox);

  if (entry.hasPhoto) {
    const frame = document.createElement('figure');
    frame.className = useCamera ? 'camera-photo' : 'paper-photo';
    frame.innerHTML = useCamera ? `
      <div class="camera-body">
        <div class="camera-screen"><img loading="lazy"></div>
        <div class="camera-controls" aria-hidden="true">
          <i class="camera-rocker"></i>
          <i class="camera-dial"></i>
          <i class="camera-buttons"></i>
        </div>
      </div>
    ` : '<div class="paper-mat"><img loading="lazy"></div>';
    const image = frame.querySelector('img');
    image.src = `/api/fotos?id=${encodeURIComponent(entry.id)}`;
    image.alt = `Foto compartida por ${entry.name}`;
    content.append(frame);
  }
  return note;
}

function render(newEntryId = null) {
  const ordered = [...messages.values()].sort((a, b) =>
    Date.parse(a.publishedAt) - Date.parse(b.publishedAt) || a.id.localeCompare(b.id));

  boardCount = Math.ceil(ordered.length / signaturesPerBoard);
  const last = Math.max(0, boardCount - 1);
  const current = Math.min(selectedBoard ?? rotatingBoard ?? last, last);
  const boardEntries = ordered.slice(current * signaturesPerBoard, (current + 1) * signaturesPerBoard);
  const key = boardEntries.map(entry => entry.id).join(',');
  pageControls.hidden = book.hidden || boardCount <= 1;
  previous.disabled = current === 0;
  next.disabled = current >= last;
  latest.hidden = selectedBoard === null;
  pageNumber.textContent = boardCount ? `Cuadro ${current + 1} de ${boardCount}` : '';
  if (current === shownBoard && key === shownEntries) return;
  shownBoard = current;
  shownEntries = key;

  const cameras = new Set(boardEntries.filter(entry => entry.hasPhoto)
    .filter((_, index) => index % 2 === 0).map(entry => entry.id));
  const byPosition = new Map([...zones.keys()].map(position => [position, []]));
  const unplaced = [];
  for (const entry of boardEntries.reverse()) {
    const preferred = byPosition.get(entry.position);
    if (preferred && preferred.length < signaturesPerZone) preferred.push(entry);
    else unplaced.push(entry);
  }
  const groups = [...byPosition.values()];
  for (const entry of unplaced) {
    const leastFilled = groups.reduce((best, group) => group.length < best.length ? group : best);
    leastFilled.push(entry);
  }

  layoutObserver.disconnect();
  for (const [position, zone] of zones) {
    const entries = byPosition.get(position);
    zone.dataset.count = entries.length;
    zone.replaceChildren(...entries.map(entry => makeDedication(entry, cameras.has(entry.id))));
    for (const note of zone.children) {
      layoutObserver.observe(note);
      layoutObserver.observe(note.querySelector('.dedication-letter-box'));
      layoutObserver.observe(note.querySelector('.dedication-letter'));
    }
  }
  if (newEntryId && !reducedMotion.matches) {
    for (const zone of zones.values()) {
      const note = [...zone.children].find(item => item.dataset.entryId === newEntryId);
      note?.animate([
        { opacity: .3, transform: 'translateY(9px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ], { duration: 420, easing: 'ease-out' });
    }
  }
}

function turnPage(step) {
  const current = shownBoard;
  const target = current + step;
  if (target < 0 || target >= boardCount) return;
  selectedBoard = target;
  render();
  scheduleRotation();
}

function revealBook(manual = false) {
  if (!book.hidden) return;
  openBook.setAttribute('aria-expanded', 'true');
  openBook.hidden = true;
  book.hidden = false;
  render();
  scheduleRotation();
  if (manual) book.focus({ preventScroll: true });
}

openBook.addEventListener('click', () => revealBook(true));

previous.addEventListener('click', () => turnPage(-1));
next.addEventListener('click', () => turnPage(1));
latest.addEventListener('click', () => {
  selectedBoard = null;
  rotatingBoard = null;
  render();
  scheduleRotation();
});

document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (book.hidden || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  turnPage(event.key === 'ArrowLeft' ? -1 : 1);
});

async function refresh() {
  const revision = ++refreshId;
  try {
    const response = await fetch('/api/mensajes', { cache: 'no-store' });
    if (!response.ok) throw new Error();
    const loaded = await response.json();
    if (revision !== refreshId) return;
    let changed = false;
    for (const entry of loaded) {
      if (messages.has(entry.id)) continue;
      messages.set(entry.id, entry);
      changed = true;
    }
    if (changed) {
      if (selectedBoard === null) rotatingBoard = null;
      render();
      scheduleRotation();
    }
  } catch {
    if (revision === refreshId && !messages.size) connection.textContent = 'La pizarra se está conectando…';
  }
}

const hub = new signalR.HubConnectionBuilder().withUrl('/api/signalr').withAutomaticReconnect().build();
hub.on('MessagePublished', entry => {
  if (messages.has(entry.id)) return;
  messages.set(entry.id, entry);
  if (selectedBoard === null) rotatingBoard = null;
  if (book.hidden) revealBook();
  else {
    render(entry.id);
    scheduleRotation();
  }
});

hub.on('TypingChanged', (id, active) => {
  clearTimeout(typers.get(id));
  if (active) {
    typers.set(id, setTimeout(() => {
      typers.delete(id);
      updateTyping();
    }, 5500));
  } else {
    typers.delete(id);
  }
  updateTyping();
});

function updateTyping() {
  typing.textContent = typers.size > 1 ? 'Están escribiendo…' : typers.size ? 'Alguien está escribiendo…' : '';
}

async function watch() {
  connection.textContent = 'En vivo';
  await refresh();
}

async function connect() {
  try {
    await hub.start();
    await watch();
  } catch {
    connection.textContent = 'Reconectando la pizarra…';
    if (hub.state === signalR.HubConnectionState.Connected) await hub.stop();
    else setTimeout(connect, 2000);
  }
}
hub.onreconnecting(() => { connection.textContent = 'Reconectando la pizarra…'; });
hub.onreconnected(() => watch().catch(() => hub.stop()));
hub.onclose(() => setTimeout(connect, 2000));
connect();
refresh();
setInterval(refresh, 15000);
