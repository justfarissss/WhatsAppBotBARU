import { UserError } from '../../src/core/errors.js';
import { parseTargetsAndAmount } from '../../src/core/targets.js';
import { formatNumber } from '../../src/utils/format.js';

export default {
  name: 'removetoken',
  aliases: ['kurangtoken', 'taketoken'],
  description: 'Kurangi token user (owner)',
  usage: '<@user|nomor> <jumlah>',
  ownerOnly: true,
  requireRegister: false,
  tokenCost: 0,
  cooldown: 2,

  async execute(ctx) {
    const { amount, targets } = await parseTargetsAndAmount(ctx);
    if (amount === null) throw new UserError(`Contoh: ${ctx.config.prefix}removetoken @user 10`);
    const value = Math.abs(amount);
    if (value <= 0) throw new UserError('Jumlah harus lebih dari 0.');
    if (!targets.length) throw new UserError('Tag, reply, atau tulis nomor target.');

    const lines = [];
    for (const target of targets) {
      const user = ctx.repo.get(target.userId);
      if (!user) {
        lines.push(`❔ ${target.userId} belum terdaftar`);
        continue;
      }
      const before = user.tokens;
      ctx.economy.addTokens(user, -value);
      lines.push(`✅ ${user.name}: -${formatNumber(value)} token\n   Sebelum: ${formatNumber(before)} → Sesudah: ${formatNumber(user.tokens)}`);
    }
    return ctx.reply(lines.join('\n\n'));
  }
};
