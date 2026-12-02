import { UserError } from '../../src/core/errors.js';
import { betReport, parseBet, withBet } from '../../src/services/bet.js';
import { LOTTERY, playLottery } from '../../src/services/games.js';
import { applyPity } from '../../src/services/pity.js';
import { formatNumber, formatWallet } from '../../src/utils/format.js';

export default {
  name: 'lottery',
  groupOnly: true,
  aliases: ['lotto', 'togel'],
  description: 'Lottery 3 angka (1-30): 1 cocok ×1,5; 2 cocok ×8; 3 cocok ×100',
  usage: '<jumlah|all> <a> <b> <c>',
  tokenCost: 1,
  cooldown: 15,

  async execute(ctx) {
    const picks = ctx.args.slice(1).map(Number);
    const valid = picks.length === LOTTERY.picks
      && picks.every((number) => Number.isInteger(number) && number >= LOTTERY.min && number <= LOTTERY.max)
      && new Set(picks).size === LOTTERY.picks;

    if (!valid) {
      throw new UserError(
        `Pilih ${LOTTERY.picks} angka unik ${LOTTERY.min}-${LOTTERY.max}. ` +
        `Contoh: ${ctx.config.prefix}lottery 1000 7 14 22`
      );
    }
    const bet = parseBet(ctx, ctx.args[0]);
    const beforeMoney = ctx.user.money;

    await withBet(ctx, bet, async () => {
      const result = applyPity(ctx, 'lottery', playLottery(picks));
      const won = ctx.economy.payout(ctx.user, bet, result.multiplier);
      const verdict = result.matches === LOTTERY.picks
        ? '🏆 JACKPOT!'
        : result.matches > 0
          ? `🎉 ${result.matches} angka cocok!`
          : '😢 Tidak ada yang cocok. Taruhan hangus.';

      await ctx.reply(
        `🎫 *LOTTERY*\n` +
        `Pilihanmu: ${picks.join(' - ')}\n` +
        `Hasil undian: ${result.drawn.join(' - ')}\n` +
        `${verdict}\n` +
        (result.pityForced ? '🍀 Pity aktif! Kemenangan dijamin.\n' : '') +
        (result.pityLosses ? `📉 Kalah beruntun: ${result.pityLosses}\n` : '') +
        `\n` +
        betReport(ctx, bet, { won, multiplier: result.multiplier, win: result.multiplier > 0, beforeMoney }).join('\n') +
        `\n\n` +
        formatWallet(ctx.user)
      );
    });
  }
};
