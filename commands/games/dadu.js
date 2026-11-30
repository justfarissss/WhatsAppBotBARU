import { UserError } from '../../src/core/errors.js';
import { playDice, REWARDS } from '../../src/services/games.js';
import { formatNumber, formatWallet } from '../../src/utils/format.js';

export default {
  name: 'dadu',
  aliases: ['dice'],
  description: 'Tebak angka dadu (1-6)',
  usage: '<1-6>',
  cooldown: 5,

  execute(ctx) {
    const guess = Number(ctx.args[0]);
    if (!Number.isInteger(guess) || guess < 1 || guess > 6) {
      throw new UserError(`Pilih angka 1-6. Contoh: ${ctx.config.prefix}dadu 4`);
    }

    const result = playDice(guess);
    if (result.money) ctx.economy.addMoney(ctx.user, result.money);

    const verdict = result.win
      ? `🎉 Tebakanmu tepat! +${formatNumber(REWARDS.dice)} uang`
      : '😢 Tebakanmu meleset. Tidak ada uang yang didapat.';

    return ctx.reply(
      `🎲 *DADU*\n` +
      `Tebakanmu: ${guess}\n` +
      `Hasil dadu: *${result.value}*\n\n` +
      `${verdict}\n\n` +
      formatWallet(ctx.user)
    );
  }
};
