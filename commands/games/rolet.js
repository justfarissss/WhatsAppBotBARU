import { UserError } from '../../src/core/errors.js';
import { betReport, parseBet, withBet } from '../../src/services/bet.js';
import { playRoulette, ROULETTE_COLORS } from '../../src/services/games.js';
import { applyPity, withChoice } from '../../src/services/pity.js';
import { formatNumber, formatWallet } from '../../src/utils/format.js';

const EMOJI = { merah: '🟥', hitam: '⬛', hijau: '🟩' };

export default {
  name: 'roulette',
  groupOnly: true,
  aliases: ['roulette', 'rolet', 'ruleta'],
  description: 'Roulette: merah/hitam ×2, hijau ×36 (sangat langka)',
  usage: '<jumlah|all> <merah|hitam|hijau>',
  tokenCost: 1,
  cooldown: 10,

  async execute(ctx) {
    const color = ctx.args[1]?.toLowerCase();
    if (!ROULETTE_COLORS.includes(color)) {
      throw new UserError(`Pilih *merah*, *hitam*, atau *hijau*. Contoh: ${ctx.config.prefix}rolet 1000 merah`);
    }
    const bet = parseBet(ctx, ctx.args[0]);
    const beforeMoney = ctx.user.money;

    await withBet(ctx, bet, async () => {
      const result = applyPity(ctx, 'rolet', withChoice(playRoulette(color), { wantedColor: color }));
      const won = ctx.economy.payout(ctx.user, bet, result.multiplier);
      const verdict = result.win
        ? '🎉 Tepat!'
        : '😢 Kamu kalah. Taruhan hangus.';

      await ctx.reply(
        `🎡 *ROULETTE*\n` +
        `Pilihanmu: ${EMOJI[color]} ${color}\n` +
        `Hasil: ${EMOJI[result.color]} *${result.number}* (${result.color})\n` +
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
