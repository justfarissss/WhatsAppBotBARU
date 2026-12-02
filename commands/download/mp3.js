import { UserError } from '../../src/core/errors.js';
import { downloadAudio } from '../../src/services/downloader.js';

export default {
  name: 'mp3',
  aliases: ['ytmp3', 'song', 'lagu', 'ytaudio'],
  description: 'Download audio MP3 dari link YouTube/sosial media atau judul lagu',
  usage: '<link atau judul>',
  tokenCost: 1,
  cooldown: 30,

  async execute(ctx) {
    const query = ctx.argText;
    if (!query) throw new UserError(`Contoh: ${ctx.config.prefix}mp3 https://youtu.be/xxxx atau ${ctx.config.prefix}mp3 judul lagu`);

    await ctx.reply('⏳ Sedang mengunduh audio, mohon tunggu...');
    const { buffer, title } = await downloadAudio(query);

    await ctx.send({ text: `🎵 *${title}*` });
    await ctx.send({ audio: buffer, mimetype: 'audio/mpeg' }, { quoted: ctx.msg });
  }
};
