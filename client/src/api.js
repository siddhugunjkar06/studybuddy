export const tokenStore = {
  get: () => localStorage.getItem('sb_token'),
  set: (t) => localStorage.setItem('sb_token', t),
  clear: () => localStorage.removeItem('sb_token')
};

// Random id for this browser, used to count the free search before login.
export function guestId() {
  let g = localStorage.getItem('sb_guest');
  if (!g) {
    g = (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(16).slice(2)).replace(/[^A-Za-z0-9-]/g, '');
    localStorage.setItem('sb_guest', g);
  }
  return g;
}

export async function api(path, { method = 'GET', body, form, signal } = {}) {
  const headers = {};
  const t = tokenStore.get();
  if (t) headers.Authorization = 'Bearer ' + t;
  let payload;
  if (form) payload = form;
  else if (body) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const r = await fetch('/api' + path, { method, headers, body: payload, signal });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error(data.message || 'Something went wrong. Please try again.');
    e.status = r.status;
    e.data = data;
    throw e;
  }
  return data;
}
