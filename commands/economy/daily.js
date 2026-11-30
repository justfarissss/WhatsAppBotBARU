import { formatDate, formatDuration, formatNumber, formatWallet } from '../../src/utils/format.js';

export default {
  name: 'daily',
  aliases: ['claim', 'harian'],
  description: 'Claim token dan uang harian (gratis)',
  tokenCost: 0,
  cooldown: 3,

  execute(ctx) {
    const user = ctx.user;
    const beforeTokens = user.tokens;
    const beforeMoney = user.money;

    const result = ctx.economy.claimDaily(user);

    if (!result.ok) {
      return ctx.reply(
        `⏳ Kamu sudah claim daily.\n` +
        `Bisa klaim lagi: *${formatDate(result.nextClaimAt)}*\n` +
        `Tunggu *${formatDuration(result.waitMs)}* lagi.`
      );
    }

    const tokenLine = user.god
      ? `Token: ∞ (mode god)`
      : `Token: ${formatNumber(beforeTokens)} → ${formatNumber(user.tokens)} (+${formatNumber(result.tokens)})`;
    const moneyLine = user.god
      ? `Uang: ∞ (mode god)`
      : `Uang: ${formatNumber(beforeMoney)} → ${formatNumber(user.money)} (+${formatNumber(result.money)})`;

    return ctx.reply(
      `🎁 *DAILY CLAIM*\n` +
      `+${formatNumber(result.tokens)} Token\n` +
      `+${formatNumber(result.money)} Uang\n\n` +
      `${tokenLine}\n` +
      `${moneyLine}\n\n` +
      `🕐 Bisa klaim lagi setelah 24 jam:\n` +
      `*${formatDate(result.nextClaimAt)}*\n\n` +
      formatWallet(user)
    );
  }
};
