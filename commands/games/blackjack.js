import { betReport, parseBet, withBet } from '../../src/services/bet.js';
import { playBlackjack } from '../../src/services/games.js';
import { applyPity } from '../../src/services/pity.js';
import { formatNumber, formatWallet } from '../../src/utils/format.js';

const VERDICT = {
  blackjack: () => '🃏 *BLACKJACK!* Kamu menang!',
  menang: () => '🎉 Kamu menang!',
  seri: () => '🤝 Seri. Taruhan kembali.',
  kalah: () => '😢 Kalah. Taruhan hangus.',
  bust: () => '💥 Kamu melebihi 21. Taruhan hangus.'
};

export default {
  name: 'blackjack',
  groupOnly: true,
  aliases: ['bj', 'kartu', 'bj21'],
  description: 'Blackjack otomatis (menang ×2, blackjack ×2,5)',
  usage: '<jumlah|all>',
  tokenCost: 1,
  cooldown: 10,

  async execute(ctx) {
    const bet = parseBet(ctx, ctx.args[0]);
    const beforeMoney = ctx.user.money;

    await withBet(ctx, bet, async () => {
      const result = applyPity(ctx, 'blackjack', playBlackjack());
      const won = ctx.economy.payout(ctx.user, bet, result.multiplier);
      const text = VERDICT[result.result]();

      await ctx.reply(
        `🃏 *BLACKJACK*\n` +
        `Kamu: [${result.player.join(', ')}] = *${result.playerTotal}*\n` +
        `Dealer: [${result.dealer.join(', ')}] = *${result.dealerTotal}*\n` +
        `${text}\n` +
        (result.pityForced ? '🍀 Pity aktif! Kemenangan dijamin.\n' : '') +
        (result.pityLosses ? `📉 Kalah beruntun: ${result.pityLosses}\n` : '') +
        `\n` +
        betReport(ctx, bet, { won, multiplier: result.multiplier, win: result.win, beforeMoney }).join('\n') +
        `\n\n` +
        formatWallet(ctx.user)
      );
    });
  }
};
