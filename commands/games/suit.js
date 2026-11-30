import { UserError } from '../../src/core/errors.js';
import { playSuit, REWARDS, SUIT_CHOICES } from '../../src/services/games.js';
import { formatNumber, formatWallet } from '../../src/utils/format.js';

const RESULT_TEXT = {
  menang: (money) => `🎉 Kamu menang! +${formatNumber(money)} uang`,
  seri: () => '🤝 Seri. Tidak ada uang yang didapat.',
  kalah: () => '😢 Kamu kalah. Tidak ada uang yang didapat.'
};

export default {
  name: 'suit',
  aliases: ['rps'],
  description: 'Suit batu gunting kertas melawan bot',
  usage: '<batu|gunting|kertas>',
  cooldown: 5,

  execute(ctx) {
    const choice = ctx.args[0]?.toLowerCase();
    if (!SUIT_CHOICES.includes(choice)) {
      throw new UserError(`Pilih *batu*, *gunting*, atau *kertas*. Contoh: ${ctx.config.prefix}suit batu`);
    }

    const result = playSuit(choice);
    if (result.money) ctx.economy.addMoney(ctx.user, result.money);

    return ctx.reply(
      `✊✋✌️ *SUIT*\n` +
      `Kamu: ${choice}\n` +
      `Bot: ${result.botChoice}\n\n` +
      `${RESULT_TEXT[result.result](REWARDS.suit)}\n\n` +
      formatWallet(ctx.user)
    );
  }
};
