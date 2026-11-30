import { UserError } from '../../src/core/errors.js';
import { betReport, parseBet, withBet } from '../../src/services/bet.js';
import { playCoinflip } from '../../src/services/games.js';
import { applyPity, withChoice } from '../../src/services/pity.js';
import { formatNumber, formatWallet } from '../../src/utils/format.js';

export default {
  name: 'coinflip',
  aliases: ['cf', 'koin'],
  description: 'Lempar koin pakai uang (menang ×2)',
  usage: '<jumlah|all> <kepala|ekor>',
  tokenCost: 1,
  cooldown: 5,

  async execute(ctx) {
    const choice = ctx.args[1]?.toLowerCase();
    if (!['kepala', 'ekor'].includes(choice)) {
      throw new UserError(`Pilih *kepala* atau *ekor*. Contoh: ${ctx.config.prefix}coinflip 1000 kepala`);
    }
    const bet = parseBet(ctx, ctx.args[0]);

    await withBet(ctx, bet, async () => {
      const result = applyPity(ctx, 'coinflip', withChoice(playCoinflip(choice), { choice }));
      const won = ctx.economy.payout(ctx.user, bet, result.multiplier);
      const verdict = result.win
        ? '🎉 Kamu menang!'
        : '😢 Kamu kalah. Taruhan hangus.';

      await ctx.reply(
        `🪙 *COIN FLIP*\n` +
        `Pilihanmu: ${choice}\n` +
        `Hasil lemparan: *${result.side}*\n` +
        `${verdict}\n` +
        (result.pityForced ? '🍀 Pity aktif! Kemenangan dijamin.\n' : '') +
        (result.pityLosses ? `📉 Kalah beruntun: ${result.pityLosses}\n` : '') +
        `\n` +
        betReport(ctx, bet, { won, multiplier: result.multiplier, win: result.win }).join('\n') +
        `\n\n` +
        formatWallet(ctx.user)
      );
    });
  }
};
