/**
 * vanilla-share-copy-toast
 * Zero-dependency Web Share API + Clipboard helper with accessible aria-live toast notifications.
 * @license MIT
 */

/**
 * Resolve runtime environment globals safely without assuming browser globals at import time.
 */
function resolveEnv(env = {}) {
  const nav = env.navigator !== undefined ? env.navigator : (typeof navigator !== 'undefined' ? navigator : null);
  const doc = env.document !== undefined ? env.document : (typeof document !== 'undefined' ? document : null);
  const win = env.window !== undefined ? env.window : (typeof window !== 'undefined' ? window : null);
  return { nav, doc, win };
}

/**
 * Copy plain text to the clipboard using Clipboard API first, with a hidden-textarea fallback.
 * @param {string} text
 * @param {{ navigator?: object, document?: object }} [env]
 * @returns {Promise<'clipboard' | 'execCommand' | 'failed'>}
 */
export async function copyText(text, env = {}) {
  const str = String(text ?? '');
  if (!str) return 'failed';
  const { nav, doc } = resolveEnv(env);

  if (nav && nav.clipboard && typeof nav.clipboard.writeText === 'function') {
    try {
      await nav.clipboard.writeText(str);
      return 'clipboard';
    } catch (_) {
      // Fall through to legacy textarea copy
    }
  }

  if (doc && typeof doc.createElement === 'function' && doc.body && typeof doc.execCommand === 'function') {
    const ta = doc.createElement('textarea');
    ta.value = str;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    doc.body.appendChild(ta);
    ta.select();
    try {
      const ok = doc.execCommand('copy');
      return ok ? 'execCommand' : 'failed';
    } catch (_) {
      return 'failed';
    } finally {
      if (ta.parentNode) ta.parentNode.removeChild(ta);
    }
  }

  return 'failed';
}

/**
 * Create an accessible aria-live toast announcer anchored to a container (or document.body).
 * @param {{ container?: HTMLElement, durationMs?: number, className?: string, document?: object }} [options]
 */
export function createToast(options = {}) {
  const { durationMs = 2600, className = 'vsct-toast' } = options;
  const { doc } = resolveEnv(options);
  let node = null;
  let timer = null;

  function ensureNode() {
    if (node) return node;
    if (!doc || typeof doc.createElement !== 'function') return null;
    const host = options.container || doc.body;
    if (!host) return null;
    node = doc.createElement('div');
    node.className = className;
    node.setAttribute('role', 'status');
    node.setAttribute('aria-live', 'polite');
    node.setAttribute('aria-atomic', 'true');
    node.hidden = true;
    host.appendChild(node);
    return node;
  }

  function show(message, customDuration) {
    const el = ensureNode();
    if (timer) clearTimeout(timer);
    if (el) {
      el.textContent = String(message ?? '');
      el.hidden = false;
      el.dataset.visible = 'true';
    }
    const ms = typeof customDuration === 'number' ? customDuration : durationMs;
    if (ms > 0) {
      timer = setTimeout(() => hide(), ms);
    }
    return String(message ?? '');
  }

  function hide() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (node) {
      node.dataset.visible = 'false';
      node.hidden = true;
    }
  }

  function destroy() {
    hide();
    if (node && node.parentNode) node.parentNode.removeChild(node);
    node = null;
  }

  return { show, hide, destroy, getElement: () => node };
}

/**
 * Share payload via navigator.share() when supported (not AbortError), otherwise copy URL/text and announce toast.
 * @param {{ title?: string, text?: string, url?: string, copiedMessage?: string, sharedMessage?: string, failedMessage?: string, toast?: ReturnType<createToast>, navigator?: object, document?: object }} options
 * @returns {Promise<{ method: 'web-share' | 'clipboard' | 'execCommand' | 'aborted' | 'failed', copiedText: string | null }>}
 */
export async function shareOrCopy(options = {}) {
  const {
    title = '',
    text = '',
    url = '',
    copiedMessage = 'Link copied to clipboard!',
    sharedMessage = 'Thanks for sharing!',
    failedMessage = 'Unable to copy automatically.',
    toast = null,
    navigator: customNav,
    document: customDoc,
  } = options;

  const { nav, doc } = resolveEnv({ navigator: customNav, document: customDoc });
  const targetUrl = url || (doc && doc.location ? doc.location.href : '');
  const payload = {};
  if (title) payload.title = title;
  if (text) payload.text = text;
  if (targetUrl) payload.url = targetUrl;

  if (nav && typeof nav.share === 'function' && (!nav.canShare || nav.canShare(payload))) {
    try {
      await nav.share(payload);
      if (toast && sharedMessage) toast.show(sharedMessage);
      return { method: 'web-share', copiedText: null };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { method: 'aborted', copiedText: null };
      }
      // Non-abort errors fall through to clipboard fallback
    }
  }

  const copyPayload = targetUrl || text || title;
  const copyMethod = await copyText(copyPayload, { navigator: nav, document: doc });
  if (copyMethod === 'clipboard' || copyMethod === 'execCommand') {
    if (toast && copiedMessage) toast.show(copiedMessage);
    return { method: copyMethod, copiedText: copyPayload };
  }

  if (toast && failedMessage) toast.show(failedMessage);
  return { method: 'failed', copiedText: null };
}
