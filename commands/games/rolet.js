import { UserError } from '../../src/core/errors.js';
import { parseBet, withBet } from '../../src/services/bet.js';
import { playRoulette, ROULETTE_COLORS } from '../../src/services/games.js';
import { formatNumber, formatWallet } from '../../src/utils/format.js';

const EMOJI = { merah: '🟥', hitam: '⬛', hijau: '🟩' };

export default {
  name: 'rolet',
  aliases: ['roulette'],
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

    await withBet(ctx, bet, async () => {
      const result = playRoulette(color);
      const won = ctx.economy.payout(ctx.user, bet, result.multiplier);
      const verdict = result.win
        ? `🎉 Tepat! +${formatNumber(won)} uang (×${result.multiplier})`
        : '😢 Kamu kalah. Taruhan hangus.';

      await ctx.reply(
        `🎡 *ROULETTE*\n` +
        `💵 Taruhan: ${formatNumber(bet)}\n` +
        `Pilihanmu: ${EMOJI[color]} ${color}\n` +
        `Hasil: ${EMOJI[result.color]} *${result.number}* (${result.color})\n\n` +
        `${verdict}\n\n` +
        formatWallet(ctx.user)
      );
    });
  }
};
