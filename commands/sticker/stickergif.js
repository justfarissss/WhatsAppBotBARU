import { UserError } from '../../src/core/errors.js';
import { downloadMedia, findVisual } from '../../src/services/media.js';
import { visualToSticker } from '../../src/services/sticker.js';
import { formatBytes } from '../../src/utils/format.js';

export default {
  name: 'stickergif',
  aliases: ['sgif', 'stikergif'],
  description: 'Ubah video/GIF jadi sticker animasi',
  usage: '(kirim/balas video atau GIF)',
  tokenCost: 1,
  cooldown: 10,

  async execute(ctx) {
    const visual = findVisual(ctx);
    if (!visual) throw new UserError('Kirim atau balas video/GIF dengan command ini.');
    if (!visual.info.animated) {
      throw new UserError(`Command ini untuk video/GIF. Untuk gambar biasa pakai ${ctx.config.prefix}sticker.`);
    }

    await ctx.reply('⏳ Sticker GIF sedang diproses...');
    const log = ctx.logger.tag('STICKER');
    log.info(`stickergif | unduh ${visual.info.kind}...`);
    const buffer = await downloadMedia(ctx.app, visual.source);
    log.info(`stickergif | unduh selesai | ${formatBytes(buffer.length)}`);
    const webp = await visualToSticker(buffer, visual.info, { logger: log });
    log.info(`stickergif | kirim | ${formatBytes(webp.length)}`);
    await ctx.send({ sticker: webp, isAnimated: true }, { quoted: ctx.msg });
  }
};
