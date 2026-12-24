// Splits text into overlapping chunks of about `size` words.
function chunkText(text, size = 400, overlap = 50) {
  const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (!words.length) return [];
  const out = [];
  const step = Math.max(1, size - overlap);
  for (let i = 0; i < words.length; i += step) {
    out.push(words.slice(i, i + size).join(' '));
    if (i + size >= words.length) break;
  }
  return out;
}
module.exports = { chunkText };
