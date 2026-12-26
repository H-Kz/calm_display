// Bundled files live in <script type="text/plain" id="asset:NAME" data-mime> as base64. Decoded only when asked for.
const domDone = () => document.readyState !== 'loading' ? Promise.resolve()
  : new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true }));

export const hasAsset = name => !!document.getElementById('asset:' + name);

export async function assetBlob(name) {
  let el = document.getElementById('asset:' + name);
  if (!el) { await domDone(); el = document.getElementById('asset:' + name); }
  if (!el) throw new Error('asset not bundled: ' + name + ' (list it in def.assets)');
  const b64 = el.textContent.trim();
  let bytes;
  if (Uint8Array.fromBase64) bytes = Uint8Array.fromBase64(b64);
  else { const s = atob(b64); bytes = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i); }
  return new Blob([bytes], { type: el.dataset.mime || 'application/octet-stream' });
}

export async function posterBitmap(id, flipY) {
  if (!hasAsset('posters/' + id + '.webp')) await domDone();
  if (!hasAsset('posters/' + id + '.webp')) return null;
  return createImageBitmap(await assetBlob('posters/' + id + '.webp'), { imageOrientation: flipY ? 'flipY' : 'none' });
}

export async function loadThumbs(ids) {
  const out = {};
  await Promise.all(ids.map(async id => {
    out[id] = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22320%22 height=%22180%22%3E%3Crect width=%22320%22 height=%22180%22 fill=%22%23222a35%22/%3E%3C/svg%3E'; // poster not made yet
    if (hasAsset('posters/thumbs/' + id + '.webp')) out[id] = URL.createObjectURL(await assetBlob('posters/thumbs/' + id + '.webp'));
  }));
  return out;
}
