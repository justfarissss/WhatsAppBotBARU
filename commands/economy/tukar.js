import { UserError } from '../../src/core/errors.js';
import { formatNumber, formatWallet } from '../../src/utils/format.js';

export default {
  name: 'exchange',
  aliases: ['exchange', 'tukarkoin', 'tukar'],
  description: 'Tukar uang menjadi token',
  usage: '<jumlah uang|all>',
  cooldown: 5,

  execute(ctx) {
    const price = ctx.config.economy.tokenPrice;
    const arg = ctx.args[0]?.toLowerCase();
    if (!arg) {
      throw new UserError(`Contoh: ${ctx.config.prefix}tukar 5000 atau ${ctx.config.prefix}tukar all\nKurs: ${formatNumber(price)} uang = 1 token`);
    }

    const requested = arg === 'all' ? ctx.user.money : Number(arg.replace(/\./g, ''));
    if (!Number.isInteger(requested) || requested < price) {
      throw new UserError(`Jumlah tidak valid. Minimal tukar ${formatNumber(price)} uang.`);
    }
    if (requested > ctx.user.money) {
      throw new UserError(`Uang kamu tidak cukup. Saldo: ${formatNumber(ctx.user.money)}`);
    }

    const tokens = Math.floor(requested / price);
    if (tokens < 1) throw new UserError(`Uang kamu belum cukup untuk 1 token (${formatNumber(price)} uang).`);

    const beforeMoney = ctx.user.money;
    const beforeTokens = ctx.user.tokens;
    ctx.economy.exchangeTokens(ctx.user, tokens);

    return ctx.reply(
      `💱 Berhasil menukar *${formatNumber(tokens * price)}* uang menjadi *${formatNumber(tokens)}* token.\n\n` +
      `💰 Uang: ${formatNumber(beforeMoney)} → ${formatNumber(ctx.user.money)} (-${formatNumber(tokens * price)})\n` +
      `🎟️ Token: ${formatNumber(beforeTokens)} → ${formatNumber(ctx.user.tokens)} (+${formatNumber(tokens)})\n\n` +
      formatWallet(ctx.user)
    );
  }
};
