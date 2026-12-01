import { UserError } from '../../src/core/errors.js';
import { downloadMedia, findVisual } from '../../src/services/media.js';
import { visualToSticker } from '../../src/services/sticker.js';
import { formatBytes } from '../../src/utils/format.js';

export default {
  name: 'sticker',
  aliases: ['s', 'stiker'],
  description: 'Ubah gambar, video, atau GIF jadi sticker',
  usage: '(kirim/balas gambar, video, atau GIF)',
  tokenCost: 1,
  cooldown: 0,

  async execute(ctx) {
    const visual = findVisual(ctx);
    if (!visual) throw new UserError('Kirim atau balas gambar/video/GIF dengan command ini.');
    if (visual.info.lottie) throw new UserError('Sticker Lottie (animasi .was) belum didukung.');

    await ctx.reply('⏳ Sticker sedang diproses...');
    const log = ctx.logger.tag('STICKER');
    log.info(`sticker | unduh ${visual.info.kind}...`);
    const buffer = await downloadMedia(ctx.app, visual.source);
    log.info(`sticker | unduh selesai | ${formatBytes(buffer.length)}`);
    const webp = await visualToSticker(buffer, visual.info, { logger: log });
    log.info(`sticker | kirim | ${formatBytes(webp.length)}`);
    await ctx.send({ sticker: webp }, { quoted: ctx.msg });
  }
};
