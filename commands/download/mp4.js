import { UserError } from '../../src/core/errors.js';
import { downloadVideo } from '../../src/services/downloader.js';

export default {
  name: 'mp4',
  aliases: ['ytmp4', 'video', 'videoyt', 'youtube'],
  description: 'Download video MP4 dari YouTube (langsung kirim video, tanpa caption)',
  usage: '<link atau judul>',
  tokenCost: 1,
  cooldown: 30,

  async execute(ctx) {
    const query = ctx.argText;
    if (!query) {
      throw new UserError(`Contoh: ${ctx.config.prefix}mp4 https://youtu.be/xxxx atau ${ctx.config.prefix}mp4 judul video`);
    }

    await ctx.reply('⏳ Sedang mengunduh video, mohon tunggu...');
    const { buffer } = await downloadVideo(query);
    await ctx.send({ video: buffer, mimetype: 'video/mp4' }, { quoted: ctx.msg });
  }
};
