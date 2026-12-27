// Tampermonkey sends login credentials to the same fixed Bilibili API origin.
// No cookie string is sent to the page, stored by the script or logged.
const readPaths = new Set(['/x/web-interface/nav', '/x/web-interface/nav/stat', '/x/relation/tags',
  '/x/relation/tag', '/x/relation/relations', '/x/v2/medialist/resource/list']);
const writePaths = new Set(['/x/relation/modify', '/x/relation/tags/addUsers', '/x/relation/tag/create']);

function apiRequest(url, { method, body, signal }) {
  signal.throwIfAborted();
  const visible = !disposed && panelVisible && view.isConnected && pathOwner();
  const read = method === 'GET' && !body && readPaths.has(url.pathname);
  const submit = method === 'POST' && writing && !state.demo && !state.locked &&
    !stopRequested && body && writePaths.has(url.pathname);
  if (!visible || url.origin !== ORIGIN || (!read && !submit)) throw problem('INVALID_RESPONSE');
  return new Promise((resolve, reject) => {
    let request;
    function finish(callback, value) {
      signal.removeEventListener('abort', cancel);
      callback(value);
    }
    function cancel() {
      reject(signal.reason);
      request?.abort();
    }
    signal.addEventListener('abort', cancel, { once: true });
    try {
      request = GM_xmlhttpRequest({
        method, url: url.href, redirect: 'error', nocache: true,
        headers: body ? { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' } : {},
        data: body?.toString(),
        onload(response) {
          const status = response.status;
          finish(resolve, { ok: status >= 200 && status < 300, status, text: () => response.responseText });
        },
        onerror() { finish(reject, problem('NETWORK')); },
        ontimeout() { finish(reject, problem('TIMEOUT')); },
        onabort() { finish(reject, signal.reason || problem('NETWORK')); },
      });
    } catch (error) {
      finish(reject, error);
    }
  });
}

async function cookie(name) {
  if (name !== 'DedeUserID' && !(name === 'bili_jct' && writing && panelVisible)) {
    throw problem('COOKIE_ACCESS');
  }
  // Limit reads to the visible account ID, plus the CSRF value at manual submit.
  if (window.cookieStore?.get) {
    try {
      const entry = await window.cookieStore.get(name);
      if (entry) return entry.value;
    } catch { /* Some userscript sandboxes do not expose Cookie Store. */ }
  }
  const prefix = name + '=';
  return document.cookie.split(';').map(part => part.trim())
    .find(part => part.startsWith(prefix))?.slice(prefix.length);
}
