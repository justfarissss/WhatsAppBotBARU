import { UserError } from '../../src/core/errors.js';

export default {
  name: 'pinterest',
  aliases: ['pin', 'searchpin'],
  description: 'Cari gambar di Pinterest',
  usage: '<query>',
  category: 'search',
  tokenCost: 0,
  cooldown: 5,

  async execute(ctx) {
    const query = ctx.argText;
    if (!query) throw new UserError(`Tulis pencarian. Contoh: ${ctx.config.prefix}pinterest wallpaper aesthetic`);

    await ctx.reply('🔎 Mencari di Pinterest...');
    let html;
    try {
      const response = await fetch(`https://www.pinterest.com/search/pins/?q=${encodeURIComponent(query)}`, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(20000)
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      html = await response.text();
    } catch {
      throw new UserError('Gagal mengakses Pinterest. Coba lagi nanti.');
    }

    const urls = [...new Set(
      (html.match(/https:\/\/i\.pinimg\.com\/[^"\\ ]+\.(jpg|jpeg|png|webp)/gi) || [])
        .map((url) => url.replace(/\\\//g, '/'))
    )].slice(0, 5);

    if (!urls.length) return ctx.reply('❌ Tidak ada gambar yang ditemukan.');

    const lines = urls.map((url, index) => `${index + 1}. ${url}`);
    return ctx.reply(`🔎 *HASIL PINTEREST — ${query.toUpperCase()}*\n\n${lines.join('\n')}`);
  }
};
