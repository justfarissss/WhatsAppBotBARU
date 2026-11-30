import { parseBet, withBet } from '../../src/services/bet.js';
import { playBlackjack } from '../../src/services/games.js';
import { formatNumber, formatWallet } from '../../src/utils/format.js';

const VERDICT = {
  blackjack: (money) => `🃏 *BLACKJACK!* +${formatNumber(money)} uang`,
  menang: (money) => `🎉 Kamu menang! +${formatNumber(money)} uang`,
  seri: () => '🤝 Seri. Taruhan kembali.',
  kalah: () => '😢 Kalah. Taruhan hangus.',
  bust: () => '💥 Kamu melebihi 21. Taruhan hangus.'
};

export default {
  name: 'blackjack',
  aliases: ['bj'],
  description: 'Blackjack otomatis (menang ×2, blackjack ×2,5)',
  usage: '<jumlah|all>',
  tokenCost: 1,
  cooldown: 10,

  async execute(ctx) {
    const bet = parseBet(ctx, ctx.args[0]);

    await withBet(ctx, bet, async () => {
      const result = playBlackjack();
      const won = ctx.economy.payout(ctx.user, bet, result.multiplier);
      const text = VERDICT[result.result](won);

      await ctx.reply(
        `🃏 *BLACKJACK*\n` +
        `💵 Taruhan: ${formatNumber(bet)}\n\n` +
        `Kamu: [${result.player.join(', ')}] = *${result.playerTotal}*\n` +
        `Dealer: [${result.dealer.join(', ')}] = *${result.dealerTotal}*\n\n` +
        `${text}\n\n` +
        formatWallet(ctx.user)
      );
    });
  }
};
