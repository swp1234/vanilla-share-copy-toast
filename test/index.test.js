import test from 'node:test';
import assert from 'node:assert/strict';
import { copyText, createToast, shareOrCopy } from '../index.js';

function createMockDoc(execResult = true) {
  const appended = [];
  return {
    location: { href: 'https://dopabrain.com/portal/' },
    body: {
      appendChild(el) {
        el.parentNode = this;
        appended.push(el);
      },
      removeChild(el) {
        el.parentNode = null;
      },
    },
    execCommandCalls: 0,
    execCommand() {
      this.execCommandCalls++;
      return execResult;
    },
    createElement(tag) {
      return {
        tagName: tag.toUpperCase(),
        attrs: {},
        style: {},
        dataset: {},
        hidden: false,
        textContent: '',
        value: '',
        setAttribute(k, v) {
          this.attrs[k] = v;
        },
        select() {},
      };
    },
    appended,
  };
}

test('copyText prefers navigator.clipboard.writeText', async () => {
  let written = '';
  const method = await copyText('https://dopabrain.com/', {
    navigator: {
      clipboard: {
        async writeText(val) {
          written = val;
        },
      },
    },
    document: createMockDoc(),
  });
  assert.equal(method, 'clipboard');
  assert.equal(written, 'https://dopabrain.com/');
});

test('copyText falls back to hidden textarea execCommand when clipboard throws', async () => {
  const doc = createMockDoc(true);
  const method = await copyText('hello world', {
    navigator: {
      clipboard: {
        async writeText() {
          throw new Error('Permission denied');
        },
      },
    },
    document: doc,
  });
  assert.equal(method, 'execCommand');
  assert.equal(doc.execCommandCalls, 1);
  assert.equal(doc.appended[0].parentNode, null);
});

test('createToast creates accessible aria-live polite region and hides cleanly', async () => {
  const doc = createMockDoc();
  const toast = createToast({ document: doc, durationMs: 0 });
  toast.show('Copied cleanly!');
  const el = toast.getElement();
  assert.equal(el.attrs.role, 'status');
  assert.equal(el.attrs['aria-live'], 'polite');
  assert.equal(el.hidden, false);
  assert.equal(el.textContent, 'Copied cleanly!');
  toast.hide();
  assert.equal(el.hidden, true);
  toast.destroy();
  assert.equal(toast.getElement(), null);
});

test('shareOrCopy uses navigator.share when supported and skips toast on AbortError', async () => {
  const doc = createMockDoc();
  const toast = createToast({ document: doc, durationMs: 0 });
  let sharedPayload = null;
  const res1 = await shareOrCopy({
    title: 'DopaBrain',
    url: 'https://dopabrain.com/portal/',
    toast,
    navigator: {
      async share(p) {
        sharedPayload = p;
      },
    },
    document: doc,
  });
  assert.equal(res1.method, 'web-share');
  assert.equal(sharedPayload.url, 'https://dopabrain.com/portal/');
  assert.equal(toast.getElement().textContent, 'Thanks for sharing!');

  toast.hide();
  const err = new Error('User canceled');
  err.name = 'AbortError';
  const res2 = await shareOrCopy({
    url: 'https://dopabrain.com/portal/',
    toast,
    navigator: {
      async share() {
        throw err;
      },
    },
    document: doc,
  });
  assert.equal(res2.method, 'aborted');
  assert.equal(toast.getElement().hidden, true);
});

test('shareOrCopy falls back to clipboard + shows toast when Web Share fails or is absent', async () => {
  const doc = createMockDoc();
  const toast = createToast({ document: doc, durationMs: 0 });
  let copied = '';
  const res = await shareOrCopy({
    title: 'Tool',
    url: 'https://dopabrain.com/portal/tools/wellness-lab.html',
    copiedMessage: 'Copied URL!',
    toast,
    navigator: {
      clipboard: {
        async writeText(val) {
          copied = val;
        },
      },
    },
    document: doc,
  });
  assert.equal(res.method, 'clipboard');
  assert.equal(copied, 'https://dopabrain.com/portal/tools/wellness-lab.html');
  assert.equal(toast.getElement().textContent, 'Copied URL!');
});
