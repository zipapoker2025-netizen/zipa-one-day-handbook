(() => {
  'use strict';
  const script = document.currentScript;
  const form = document.getElementById('gateForm');
  const input = document.getElementById('pass');
  const button = document.getElementById('submit');
  const message = document.getElementById('message');
  const savedKey = 'zipa-one-day-access';
  const decode = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));
  let payloadPromise;

  async function payload() {
    if (!payloadPromise) {
      payloadPromise = fetch(script.dataset.payload, {cache: 'no-cache'}).then(response => {
        if (!response.ok) throw new Error('load');
        return response.json();
      }).catch(error => { payloadPromise = null; throw error; });
    }
    return payloadPromise;
  }

  async function open(pass, silent = false) {
    button.disabled = true;
    message.textContent = '';
    try {
      if (!window.crypto || !window.crypto.subtle) throw new Error('secure-context');
      const p = await payload();
      const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
      const key = await crypto.subtle.deriveKey({name:'PBKDF2', hash:'SHA-256', salt:decode(p.salt), iterations:p.iterations}, material, {name:'AES-GCM', length:256}, false, ['decrypt']);
      let plain;
      try {
        plain = await crypto.subtle.decrypt({name:'AES-GCM', iv:decode(p.iv)}, key, decode(p.data));
      } catch (_) {
        throw new Error('wrong-pass');
      }
      try { sessionStorage.setItem(savedKey, pass); } catch (_) {}
      const html = new TextDecoder().decode(plain);
      document.open();
      document.write(html);
      document.close();
      const anchor = decodeURIComponent(location.hash.slice(1));
      if (anchor && !anchor.startsWith('/')) {
        requestAnimationFrame(() => document.getElementById(anchor)?.scrollIntoView());
      }
    } catch (error) {
      if (error.message === 'wrong-pass') {
        try { sessionStorage.removeItem(savedKey); } catch (_) {}
        if (!silent) message.textContent = '通關碼不正確，請再試一次。';
      } else {
        message.textContent = '載入失敗，請檢查網路並重新整理。';
      }
      button.disabled = false;
    }
  }
  form.addEventListener('submit', event => { event.preventDefault(); open(input.value.trim()); });
  let saved = '';
  try { saved = sessionStorage.getItem(savedKey) || ''; } catch (_) {}
  if (saved) open(saved, true);
  else input.focus();
})();
