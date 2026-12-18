// ============ PixForge Shared Logic ============
const STATE_KEY = 'pixforge_state';
const MAX_FREE = 2;

export function getState() {
  const raw = localStorage.getItem(STATE_KEY);
  if (!raw) {
    const s = { plan:'free', remaining:MAX_FREE, deviceId:crypto.randomUUID() };
    localStorage.setItem(STATE_KEY, JSON.stringify(s));
    return s;
  }
  return JSON.parse(raw);
}

export function saveState(s) {
  localStorage.setItem(STATE_KEY, JSON.stringify(s));
}

export function consumeAction() {
  const s = getState();
  if (s.remaining <= 0) {
    showToast('Free limit reached. Upgrade to continue.');
    return false;
  }
  s.remaining -= 1;
  saveState(s);
  updateBadge();
  return true;
}

export function updateBadge() {
  const s = getState();
  const el = document.getElementById('usage-badge');
  if (el) el.textContent = `${s.plan}: ${s.remaining} left`;
}

export function showToast(msg) {
  const t = document.getElementById('toast');
  if (!t) { alert(msg); return; }
  t.textContent = msg; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3500);
}

// ============ File handling helper ============
export function setupUpload(zoneId, inputId, onFile) {
  const zone = document.getElementById(zoneId);
  const input = document.getElementById(inputId);
  zone.addEventListener('click', () => input.click());
  zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('dragover'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
  zone.addEventListener('drop', e => {
    e.preventDefault(); zone.classList.remove('dragover');
    if (e.dataTransfer.files.length) onFile(e.dataTransfer.files[0]);
  });
  input.addEventListener('change', () => { if (input.files.length) onFile(input.files[0]); });
}

// ============ Canvas helpers ============
export function loadImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

export function canvasToBlob(canvas, type, quality) {
  return new Promise(resolve => canvas.toBlob(resolve, type, quality));
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}