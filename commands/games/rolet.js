import { UserError } from '../../src/core/errors.js';
import { playRoulette, ROULETTE_COLORS } from '../../src/services/games.js';
import { formatNumber, formatWallet } from '../../src/utils/format.js';

const EMOJI = { merah: '🟥', hitam: '⬛', hijau: '🟩' };

export default {
  name: 'rolet',
  aliases: ['roulette'],
  description: 'Roulette: tebak warna merah, hitam, atau hijau',
  usage: '<merah|hitam|hijau>',
  cooldown: 10,

  execute(ctx) {
    const color = ctx.args[0]?.toLowerCase();
    if (!ROULETTE_COLORS.includes(color)) {
      throw new UserError(`Pilih *merah*, *hitam*, atau *hijau*. Contoh: ${ctx.config.prefix}rolet merah`);
    }

    const result = playRoulette(color);
    if (result.money) ctx.economy.addMoney(ctx.user, result.money);

    const verdict = result.win
      ? `🎉 Tepat! +${formatNumber(result.money)} uang`
      : '😢 Kamu kalah. Tidak ada uang yang didapat.';

    return ctx.reply(
      `🎡 *ROULETTE*\n` +
      `Pilihanmu: ${EMOJI[color]} ${color}\n` +
      `Hasil: ${EMOJI[result.color]} *${result.number}* (${result.color})\n\n` +
      `${verdict}\n\n` +
      formatWallet(ctx.user)
    );
  }
};
