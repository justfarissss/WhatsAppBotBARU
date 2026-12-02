import { UserError } from '../../src/core/errors.js';
import { parseTargetsAndAmount } from '../../src/core/targets.js';
import { formatNumber } from '../../src/utils/format.js';

export default {
  name: 'addtoken',
  aliases: ['givetoken', 'tambahtoken'],
  description: 'Tambah atau kurangi token user',
  usage: '<@user|nomor> <jumlah>',
  ownerOnly: true,
  cooldown: 2,

  async execute(ctx) {
    const { amount, targets } = await parseTargetsAndAmount(ctx);
    if (amount === null) throw new UserError(`Contoh: ${ctx.config.prefix}addtoken @user 10`);
    if (!targets.length) throw new UserError('Tag, reply, atau tulis nomor target.');

    const lines = [];
    for (const target of targets) {
      const user = ctx.repo.get(target.userId);
      if (!user) {
        lines.push(`❔ ${target.userId} belum terdaftar`);
        continue;
      }
      const before = user.tokens;
      ctx.economy.addTokens(user, amount);
      lines.push(
        `✅ ${user.name}: ${amount >= 0 ? '+' : ''}${formatNumber(amount)} token\n` +
        `   Sebelum: ${formatNumber(before)} → Sesudah: ${formatNumber(user.tokens)}`
      );
    }
    return ctx.reply(lines.join('\n'));
  }
};
