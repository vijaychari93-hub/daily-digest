// Deterministic 80/20 rotation: per 10 days -> 8 anchor, 1 bridge, 1 wildcard.
export const ANCHORS = ['coffee-extraction', 'strength-mobility', 'japanese-architecture', 'guitar-tone'];
const EPOCH = Date.UTC(2026, 0, 1);

export function dayIndex(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - EPOCH) / 86400000);
}

export function pickRotation(dateStr, recent = []) {
  const idx = dayIndex(dateStr);
  const slot = ((idx % 10) + 10) % 10;
  if (slot === 9) return { tier: 'wildcard', primaryCluster: 'outside-orbit' };
  if (slot === 4) {
    const a = ANCHORS[((idx % 40) + 40) % 40 % 4];
    const b = ANCHORS[(ANCHORS.indexOf(a) + 1 + (Math.floor(idx / 10) % 3)) % 4];
    return { tier: 'bridge', primaryCluster: a, secondaryCluster: b };
  }
  // Anchor: cycle clusters, skipping the one used yesterday if possible
  let cluster = ANCHORS[idx % 4];
  const last = recent[0]?.primaryCluster;
  if (cluster === last) cluster = ANCHORS[(idx + 1) % 4];
  return { tier: 'anchor', primaryCluster: cluster };
}

export function sydneyToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney' }).format(now);
}
