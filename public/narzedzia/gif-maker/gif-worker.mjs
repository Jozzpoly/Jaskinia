import { encodeGif } from './gif-engine.mjs?v=20261207-2';

let cancelRequested = false;
let activeJob = null;

self.addEventListener('message', async (event) => {
  const message = event.data || {};
  if (message.type === 'cancel') {
    if (activeJob === message.jobId) cancelRequested = true;
    return;
  }
  if (message.type !== 'encode' || !message.jobId) return;

  activeJob = message.jobId;
  cancelRequested = false;
  try {
    const blob = await encodeGif(message.files, message.settings, {
      createCanvas: (width, height) => new OffscreenCanvas(width, height),
      isCancelled: () => cancelRequested || activeJob !== message.jobId,
      progress: (progress) => self.postMessage({ type: 'progress', jobId: message.jobId, progress }),
    });
    if (cancelRequested) return;
    self.postMessage({ type: 'done', jobId: message.jobId, blob });
  } catch (error) {
    self.postMessage({
      type: 'error',
      jobId: message.jobId,
      name: error && error.name ? error.name : 'Error',
      message: error && error.message ? error.message : 'Nieznany błąd eksportu.',
    });
  } finally {
    if (activeJob === message.jobId) activeJob = null;
  }
});
