import { UserError } from '../../src/core/errors.js';
import { parseBet, withBet } from '../../src/services/bet.js';
import { playDice } from '../../src/services/games.js';
import { formatNumber, formatWallet } from '../../src/utils/format.js';

export default {
  name: 'dadu',
  aliases: ['dice'],
  description: 'Tebak dadu (1/6 menang, ×6)',
  usage: '<jumlah|all> <1-6>',
  tokenCost: 1,
  cooldown: 5,

  async execute(ctx) {
    const guess = Number(ctx.args[1]);
    if (!Number.isInteger(guess) || guess < 1 || guess > 6) {
      throw new UserError(`Pilih angka 1-6. Contoh: ${ctx.config.prefix}dadu 1000 4`);
    }
    const bet = parseBet(ctx, ctx.args[0]);

    await withBet(ctx, bet, async () => {
      const result = playDice(guess);
      const won = ctx.economy.payout(ctx.user, bet, result.multiplier);
      const verdict = result.win
        ? `🎉 Tebakanmu tepat! +${formatNumber(won)} uang (×${result.multiplier})`
        : '😢 Tebakanmu meleset. Taruhan hangus.';

      await ctx.reply(
        `🎲 *DADU*\n` +
        `💵 Taruhan: ${formatNumber(bet)}\n` +
        `Tebakanmu: ${guess}\n` +
        `Hasil dadu: *${result.value}*\n\n` +
        `${verdict}\n\n` +
        formatWallet(ctx.user)
      );
    });
  }
};
