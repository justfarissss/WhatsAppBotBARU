import { downloadMediaMessage } from '@whiskeysockets/baileys';
import { describeMedia } from '../core/messages.js';

const VISUAL_KINDS = ['image', 'video', 'sticker'];

export function findVisual(ctx) {
  for (const source of [ctx.msg, ctx.quoted]) {
    if (!source?.message) continue;
    const info = describeMedia(source.message);
    if (info && VISUAL_KINDS.includes(info.kind)) return { source, info };
  }
  return null;
}

export async function downloadMedia(app, source, { retries = 2 } = {}) {
  let lastError = null;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await downloadMediaMessage(source, 'buffer', {}, {
        logger: app.baileysLogger,
        reuploadRequest: app.sock.updateMediaMessage
      });
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}
