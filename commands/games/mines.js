import { UserError } from '../../src/core/errors.js';
import { betReport, parseBet, withBet } from '../../src/services/bet.js';
import { MINE_RANGE, playMines } from '../../src/services/games.js';
import { applyPity } from '../../src/services/pity.js';
import { formatNumber, formatWallet } from '../../src/utils/format.js';

export default {
  name: 'mines',
  groupOnly: true,
  aliases: ['mine', 'ranjau', 'tambang'],
  description: 'Pilih 1 dari 9 peti; makin banyak mine makin susah & makin besar ×',
  usage: '<jumlah|all> <jumlah mine 1-8>',
  tokenCost: 1,
  cooldown: 10,

  async execute(ctx) {
    const mineCount = Number(ctx.args[1]);
    if (!Number.isInteger(mineCount) || mineCount < MINE_RANGE.min || mineCount > MINE_RANGE.max) {
      throw new UserError(`Jumlah mine harus ${MINE_RANGE.min}-${MINE_RANGE.max}. Contoh: ${ctx.config.prefix}mines 1000 3`);
    }
    const bet = parseBet(ctx, ctx.args[0]);
    const beforeMoney = ctx.user.money;

    await withBet(ctx, bet, async () => {
      const result = applyPity(ctx, 'mines', playMines(mineCount));
      const won = ctx.economy.payout(ctx.user, bet, result.multiplier);
      const verdict = result.win
        ? '🎉 Aman!'
        : '💥 Kena mine. Taruhan hangus.';

      await ctx.reply(
        `💣 *MINES*\n` +
        `Jumlah mine: ${result.mines}\n` +
        `Kamu membuka peti *${result.pick}* → ${result.win ? '✅ aman' : '💣 meledak'}\n` +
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
