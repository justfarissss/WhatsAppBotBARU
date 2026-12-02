import { cryptoRoll, pickOne } from '../../src/utils/random.js';
import { betReport, parseBet, withBet } from '../../src/services/bet.js';
import { playCoinflip } from '../../src/services/games.js';
import { applyPity, withChoice } from '../../src/services/pity.js';
import { formatWallet } from '../../src/utils/format.js';

const SIDES = ['kepala', 'ekor'];

export default {
  name: 'coinflip',
  groupOnly: true,
  aliases: ['cf', 'koin'],
  description: 'Lempar koin otomatis (bot yang acak hasilnya, ×2)',
  usage: '<jumlah|all>',
  tokenCost: 1,
  cooldown: 5,

  async execute(ctx) {
    const bet = parseBet(ctx, ctx.args[0]);
    const beforeMoney = ctx.user.money;

    await withBet(ctx, bet, async () => {
      // User tidak memilih sisi; bot yang menentukan sisi dan hasilnya secara acak.
      const sisiDipilih = pickOne(SIDES, cryptoRoll);
      const result = applyPity(ctx, 'coinflip', withChoice(playCoinflip(sisiDipilih), { choice: sisiDipilih }));
      const won = ctx.economy.payout(ctx.user, bet, result.multiplier);
      const verdict = result.win ? '🎉 Kamu menang!' : '😢 Kamu kalah. Taruhan hangus.';

      await ctx.reply(
        `🪙 *COIN FLIP*\n` +
        `Koin berputar... hasil: *${result.side}*\n` +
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
