import { formatDate, formatDuration, formatNumber, formatWallet } from '../../src/utils/format.js';

export default {
  name: 'daily',
  aliases: ['claim', 'harian'],
  description: 'Claim token dan uang harian (gratis)',
  tokenCost: 0,
  cooldown: 3,

  execute(ctx) {
    const result = ctx.economy.claimDaily(ctx.user);

    if (!result.ok) {
      return ctx.reply(
        `⏳ Kamu sudah claim daily.\n` +
        `Bisa klaim lagi: *${formatDate(result.nextClaimAt)}*\n` +
        `Tunggu *${formatDuration(result.waitMs)}* lagi.`
      );
    }

    return ctx.reply(
      `🎁 *DAILY CLAIM*\n` +
      `+${formatNumber(result.tokens)} Token\n` +
      `+${formatNumber(result.money)} Uang\n\n` +
      `🕐 Bisa klaim lagi setelah 24 jam:\n` +
      `*${formatDate(result.nextClaimAt)}*\n\n` +
      formatWallet(ctx.user)
    );
  }
};
