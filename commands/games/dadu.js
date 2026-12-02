import { UserError } from '../../src/core/errors.js';
import { betReport, parseBet, withBet } from '../../src/services/bet.js';
import { playDice } from '../../src/services/games.js';
import { applyPity, withChoice } from '../../src/services/pity.js';
import { formatNumber, formatWallet } from '../../src/utils/format.js';

export default {
  name: 'dice',
  groupOnly: true,
  aliases: ['dice', 'dadu'],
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
    const beforeMoney = ctx.user.money;

    await withBet(ctx, bet, async () => {
      const result = applyPity(ctx, 'dadu', withChoice(playDice(guess), { guess }));
      const won = ctx.economy.payout(ctx.user, bet, result.multiplier);
      const verdict = result.win
        ? '🎉 Tebakanmu tepat!'
        : '😢 Tebakanmu meleset. Taruhan hangus.';

      await ctx.reply(
        `🎲 *DADU*\n` +
        `Tebakanmu: ${guess}\n` +
        `Hasil dadu: *${result.value}*\n` +
        `${verdict}\n` +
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
