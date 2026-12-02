import { UserError } from '../../src/core/errors.js';
import { findVisual, downloadMedia } from '../../src/services/media.js';
import { config } from '../../src/config.js';

async function leonardoRemoveBg(buffer) {
  const base64 = buffer.toString('base64');
  const response = await fetch('https://cloud.leonardo.ai/api/rest/v2/generationssync', {
    method: 'POST',
    headers: {
      'authorization': `Bearer ${config.apis.leonardo}`,
      'accept': 'application/json',
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      model: 'remove-bg',
      public: false,
      ephemeral: true,
      parameters: {
        size: 'auto',
        type: 'auto',
        format: 'png',
        guidances: {
          image_reference: [{ image: { type: 'BASE64', data: base64 } }]
        }
      }
    }),
    signal: AbortSignal.timeout(60000)
  });
  if (!response.ok) throw new Error(`Leonardo HTTP ${response.status}`);
  const json = await response.json();
  const url = json?.results?.[0]?.url;
  if (!url) throw new Error('Hasil Leonardo tidak ada');
  const image = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!image.ok) throw new Error('Gagal mengunduh hasil Leonardo');
  return Buffer.from(await image.arrayBuffer());
}

async function legacyRemoveBg(buffer) {
  const form = new FormData();
  form.append('image_file', new Blob([buffer], { type: 'image/jpeg' }), 'image.jpg');
  form.append('size', 'auto');
  const response = await fetch('https://api.remove.bg/v1.0/removebg', {
    method: 'POST',
    headers: { 'X-Api-Key': config.apis.removebg },
    body: form,
    signal: AbortSignal.timeout(60000)
  });
  if (!response.ok) throw new Error(`remove.bg HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

export default {
  name: 'removebg',
  aliases: ['hapusbg', 'hapusbackground'],
  description: 'Hapus background foto dengan bersih (butuh API key)',
  usage: '(balas gambar)',
  requireRegister: false,
  tokenCost: 0,
  cooldown: 5,

  async execute(ctx) {
    if (!config.apis.removebg && !config.apis.leonardo) {
      throw new UserError('Fitur hapus background belum dikonfigurasi. Isi REMOVEBG_API_KEY atau LEONARDO_API_KEY di .env');
    }

    const visual = findVisual(ctx);
    if (!visual || visual.info.kind !== 'image') {
      throw new UserError('Balas sebuah gambar untuk dihapus background-nya.');
    }

    await ctx.reply('⏳ Menghapus background, mohon tunggu...');
    const buffer = await downloadMedia(ctx.app, visual.source);

    let png;
    try {
      png = config.apis.leonardo
        ? await leonardoRemoveBg(buffer)
        : await legacyRemoveBg(buffer);
    } catch {
      throw new UserError('Gagal menghapus background. Cek API key / kuota, lalu coba lagi.');
    }

    await ctx.send({ image: png, caption: '✨ Background dihapus' }, { quoted: ctx.msg });
  }
};
