import { UserError } from '../../src/core/errors.js';
import { findVisual, downloadMedia } from '../../src/services/media.js';
import { config } from '../../src/config.js';

export default {
  name: 'removebg',
  aliases: ['hapusbg', 'hapusbackground'],
  description: 'Hapus background foto dengan bersih (butuh API remove.bg)',
  usage: '(balas gambar)',
  requireRegister: false,
  tokenCost: 0,
  cooldown: 5,

  async execute(ctx) {
    if (!config.apis.removebg) {
      throw new UserError('Fitur hapus background belum dikonfigurasi (REMOVEBG_API_KEY kosong).');
    }

    const visual = findVisual(ctx);
    if (!visual || visual.info.kind !== 'image') {
      throw new UserError('Balas sebuah gambar untuk dihapus background-nya.');
    }

    await ctx.reply('⏳ Menghapus background, mohon tunggu...');
    const buffer = await downloadMedia(ctx.app, visual.source);

    const form = new FormData();
    form.append('image_file', new Blob([buffer], { type: 'image/jpeg' }), 'image.jpg');
    form.append('size', 'auto');

    let response;
    try {
      response = await fetch('https://api.remove.bg/v1.0/removebg', {
        method: 'POST',
        headers: { 'X-Api-Key': config.apis.removebg },
        body: form,
        signal: AbortSignal.timeout(60000)
      });
    } catch {
      throw new UserError('Gagal menghubungi layanan hapus background. Coba lagi nanti.');
    }
    if (!response.ok) throw new UserError('Gagal menghapus background. Coba gambar lain.');

    const png = Buffer.from(await response.arrayBuffer());
    await ctx.send({ image: png, caption: '✨ Background dihapus' }, { quoted: ctx.msg });
  }
};
