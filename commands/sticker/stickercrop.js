import { UserError } from '../../src/core/errors.js';
import { downloadMedia, findVisual } from '../../src/services/media.js';
import { visualToSticker } from '../../src/services/sticker.js';
import { formatBytes } from '../../src/utils/format.js';

export default {
  name: 'stickercrop',
  aliases: ['scrop', 'stikercrop'],
  description: 'Sticker dipotong penuh (tanpa area kosong)',
  usage: '(kirim/balas gambar, video, atau GIF)',
  tokenCost: 1,
  cooldown: 0,

  async execute(ctx) {
    const visual = findVisual(ctx);
    if (!visual) throw new UserError('Kirim atau balas gambar/video/GIF dengan command ini.');
    if (visual.info.lottie) throw new UserError('Sticker Lottie (animasi .was) belum didukung.');

    await ctx.reply('⏳ Sticker sedang diproses...');
    const log = ctx.logger.tag('STICKER');
    log.info(`stickercrop | unduh ${visual.info.kind}...`);
    const buffer = await downloadMedia(ctx.app, visual.source);
    log.info(`stickercrop | unduh selesai | ${formatBytes(buffer.length)}`);
    const webp = await visualToSticker(buffer, visual.info, { crop: true, logger: log });
    log.info(`stickercrop | kirim | ${formatBytes(webp.length)}`);
    await ctx.send({ sticker: webp, isAnimated: Boolean(visual.info.animated) }, { quoted: ctx.msg });
  }
};
