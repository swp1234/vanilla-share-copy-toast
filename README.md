# vanilla-share-copy-toast

Zero-dependency vanilla JavaScript helper (~1.2 KB) unifying `navigator.share()`, Clipboard API + `execCommand` fallback, and accessible `aria-live="polite"` toast feedback. Built for fast static web apps at [DopaBrain](https://dopabrain.com/).

- **Live Demo:** https://dopabrain.com/vanilla-share-copy-toast/
- **License:** MIT

## Features

- **Web Share API first, Clipboard fallback:** Uses `navigator.share()` when available; automatically falls back to `navigator.clipboard.writeText()` and legacy hidden-textarea `execCommand('copy')`.
- **Clean Abort handling:** Ignores user-cancelled native share sheets (`AbortError`) instead of triggering error or copied toasts.
- **Accessible Toasts (`aria-live="polite"`):** Auto-manages timer cleanup and screen-reader-friendly status announcements.
- **Zero Dependencies & Testable:** Runs in browsers and Node (`node --test`).

## Usage

```js
import { copyText, createToast, shareOrCopy } from './index.js';

const toast = createToast({ durationMs: 2600 });

document.getElementById('shareBtn').addEventListener('click', async () => {
  await shareOrCopy({
    title: document.title,
    url: window.location.href,
    copiedMessage: 'Link copied to clipboard!',
    toast,
  });
});
```

## Tests

```bash
npm test
```
