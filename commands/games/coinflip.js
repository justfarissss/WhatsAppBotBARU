import { UserError } from '../../src/core/errors.js';
import { playCoinflip } from '../../src/services/games.js';
import { formatNumber, formatWallet } from '../../src/utils/format.js';

export default {
  name: 'coinflip',
  aliases: ['cf', 'koin'],
  description: 'Lempar koin, tebak kepala atau ekor',
  usage: '<kepala|ekor>',
  cooldown: 5,

  execute(ctx) {
    const choice = ctx.args[0]?.toLowerCase();
    if (!['kepala', 'ekor'].includes(choice)) {
      throw new UserError(`Pilih *kepala* atau *ekor*. Contoh: ${ctx.config.prefix}coinflip kepala`);
    }

    const result = playCoinflip(choice);
    if (result.money) ctx.economy.addMoney(ctx.user, result.money);

    const verdict = result.win
      ? `🎉 Kamu menang! +${formatNumber(result.money)} uang`
      : '😢 Kamu kalah. Tidak ada uang yang didapat.';

    return ctx.reply(
      `🪙 *COIN FLIP*\n` +
      `Pilihanmu: ${choice}\n` +
      `Hasil lemparan: *${result.side}*\n\n` +
      `${verdict}\n\n` +
      formatWallet(ctx.user)
    );
  }
};
