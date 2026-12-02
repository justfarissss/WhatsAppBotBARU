import { UserError } from '../../src/core/errors.js';
import { downloadMedia, findVisual } from '../../src/services/media.js';
import { webpToPng } from '../../src/services/sticker.js';

export default {
  name: 'toimg',
  aliases: ['toimage', 'img', 'gambar'],
  description: 'Ubah sticker jadi gambar (frame pertama untuk sticker animasi)',
  usage: '(balas sticker)',
  tokenCost: 1,
  cooldown: 0,

  async execute(ctx) {
    const visual = findVisual(ctx);
    if (!visual || visual.info.kind !== 'sticker') {
      throw new UserError('Balas sebuah sticker dengan command ini.');
    }
    if (visual.info.lottie) throw new UserError('Sticker Lottie (animasi .was) belum didukung.');

    await ctx.reply('⏳ Gambar sedang diproses...');
    const buffer = await downloadMedia(ctx.app, visual.source);
    const png = await webpToPng(buffer);
    await ctx.send({ image: png, caption: '🖼️ Sticker → gambar' }, { quoted: ctx.msg });
  }
};
