import { UserError } from '../../src/core/errors.js';

export default {
  name: 'anime',
  aliases: ['carianime', 'searchanime'],
  description: 'Cari info anime (MyAnimeList via Jikan)',
  usage: '<judul>',
  category: 'search',
  tokenCost: 0,
  cooldown: 5,

  async execute(ctx) {
    const query = ctx.argText;
    if (!query) throw new UserError(`Tulis judul anime. Contoh: ${ctx.config.prefix}anime frieren`);

    await ctx.reply('🔎 Mencari anime...');
    let data;
    try {
      const response = await fetch(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(query)}&limit=5`, {
        signal: AbortSignal.timeout(20000)
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      data = await response.json();
    } catch {
      throw new UserError('Gagal mencari anime. Coba lagi nanti.');
    }

    const results = data.data || [];
    if (!results.length) return ctx.reply('❌ Anime tidak ditemukan.');

    const lines = results.map((item, index) => {
      const title = item.title_english || item.title || '-';
      const score = item.score ? `⭐ ${item.score}` : '';
      const episodes = item.episodes ? `📺 ${item.episodes} eps` : '';
      return `${index + 1}. *${title}*\n   ${score} ${episodes}\n   ${item.url}`;
    });

    return ctx.reply(`🔎 *HASIL PENCARIAN ANIME*\n\n${lines.join('\n\n')}`);
  }
};
