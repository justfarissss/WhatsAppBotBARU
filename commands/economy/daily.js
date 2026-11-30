import { formatDuration, formatNumber, formatWallet } from '../../src/utils/format.js';

export default {
  name: 'daily',
  aliases: ['claim', 'harian'],
  description: 'Claim token dan uang harian (gratis)',
  tokenCost: 0,
  cooldown: 3,

  execute(ctx) {
    const rules = ctx.config.economy || {};
    const result = ctx.economy.claimDaily(ctx.user);
    const resetHour = rules.dailyResetHour ?? 0;
    const timeZone = rules.dailyTimeZone || 'Asia/Jakarta';
    const jam = `${String(resetHour).padStart(2, '0')}:00 ${timeZone}`;

    if (!result.ok) {
      return ctx.reply(
        `⏳ Kamu sudah claim daily hari ini.\n` +
        `Reset berikutnya: *${jam}*.\n` +
        `Tunggu *${formatDuration(result.waitMs)}* lagi.`
      );
    }

    return ctx.reply(
      `🎁 *DAILY CLAIM*\n` +
      `+${formatNumber(result.tokens)} Token\n` +
      `+${formatNumber(result.money)} Uang\n\n` +
      `🕐 Reset harian: *${jam}*\n` +
      formatWallet(ctx.user)
    );
  }
};
