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

export function downloadMedia(app, source) {
  return downloadMediaMessage(source, 'buffer', {}, {
    logger: app.baileysLogger,
    reuploadRequest: app.sock.updateMediaMessage
  });
}
