// Save backup (iPhone: the home-screen app and Safari keep separate storage, and Safari may clear it after
// 7 idle days): every abyss.* key in one JSON text, and back. Storage is injected (localStorage in the browser).
const PREFIX = 'abyss.';

export function exportBackup(storage, now = Date.now()) {
  const keys = {};
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && k.startsWith(PREFIX)) keys[k] = storage.getItem(k);
  }
  return JSON.stringify({ game: 'abyss', at: now, keys });
}

// writes the backup's keys over the stored ones; the number written, or 0 when the text is not an abyss backup
export function importBackup(storage, text) {
  let data;
  try { data = JSON.parse(text); } catch (_) { return 0; }
  if (!data || data.game !== 'abyss' || !data.keys || typeof data.keys !== 'object') return 0;
  const list = Object.entries(data.keys).filter(([k, v]) => k.startsWith(PREFIX) && typeof v === 'string');
  for (const [k, v] of list) storage.setItem(k, v);
  return list.length;
}
