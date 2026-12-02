import { UserError } from '../../src/core/errors.js';
import { betReport, parseBet, withBet } from '../../src/services/bet.js';
import { playSuit, SUIT_CHOICES } from '../../src/services/games.js';
import { applyPity, withChoice } from '../../src/services/pity.js';
import { formatNumber, formatWallet } from '../../src/utils/format.js';

const VERDICT = {
  menang: () => '🎉 Kamu menang!',
  seri: () => '🤝 Seri. Taruhan kembali.',
  kalah: () => '😢 Kamu kalah. Taruhan hangus.'
};

export default {
  name: 'suit',
  groupOnly: true,
  aliases: ['rps', 'adu'],
  description: 'Suit melawan bot (menang ×2,5; seri uang kembali)',
  usage: '<jumlah|all> <batu|gunting|kertas>',
  tokenCost: 1,
  cooldown: 5,

  async execute(ctx) {
    const choice = ctx.args[1]?.toLowerCase();
    if (!SUIT_CHOICES.includes(choice)) {
      throw new UserError(`Pilih *batu*, *gunting*, atau *kertas*. Contoh: ${ctx.config.prefix}suit 1000 batu`);
    }
    const bet = parseBet(ctx, ctx.args[0]);
    const beforeMoney = ctx.user.money;

    await withBet(ctx, bet, async () => {
      const result = applyPity(ctx, 'suit', withChoice(playSuit(choice), { choice }));
      const won = ctx.economy.payout(ctx.user, bet, result.multiplier);

      await ctx.reply(
        `✊✋✌️ *SUIT*\n` +
        `Kamu: ${choice}\n` +
        `Bot: ${result.botChoice}\n` +
        `${VERDICT[result.result]()}\n` +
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
