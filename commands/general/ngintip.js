import { UserError } from '../../src/core/errors.js';
import { describeMedia } from '../../src/core/messages.js';
import { downloadMedia, findVisual } from '../../src/services/media.js';

function isViewOnceStub(message) {
  if (!message) return false;
  if (message.key?.isViewOnce) return true;
  if (Array.isArray(message.messageStubParameters) &&
      message.messageStubParameters.some((item) => String(item).includes('view_once'))) return true;
  return false;
}

export default {
  name: 'peek',
  aliases: ['peek', 'intip', 'ngintip'],
  description: 'Ambil gambar/video dari pesan yang dibalas (termasuk sekali lihat)',
  usage: '(balas gambar/video)',
  groupOnly: true,
  requireRegister: false,
  tokenCost: 0,
  cooldown: 3,

  async execute(ctx) {
    const quoted = ctx.quoted?.message ? ctx.quoted : null;
    const visual = findVisual(ctx);

    if (!quoted && !visual) {
      throw new UserError('Balas pesan gambar atau video yang mau diintip.');
    }

    if (!visual || !['image', 'video'].includes(visual.info.kind)) {
      if (isViewOnceStub(quoted) || quoted?.key?.isViewOnce) {
        return ctx.reply(
          '👁️ Pesan sekali lihat tidak bisa diambil dari sesi web.\n' +
          'Bot perlu terhubung sebagai perangkat Android (COMPANION_CLASS=android dan pairing ulang).'
        );
      }
      throw new UserError('Yang bisa diintip hanya gambar atau video. Balas pesan gambar/video ya.');
    }

    const info = describeMedia(visual.source.message);
    await ctx.reply('⏳ Mengambil media...');
    const buffer = await downloadMedia(ctx.app, visual.source);
    const caption = `👁️ Hasil intip${info?.seconds ? ` (${info.seconds}s)` : ''}`;

    if (visual.info.kind === 'video') {
      await ctx.send({ video: buffer, caption }, { quoted: ctx.msg });
    } else {
      await ctx.send({ image: buffer, caption }, { quoted: ctx.msg });
    }
  }
};
