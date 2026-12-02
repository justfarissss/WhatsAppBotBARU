import { UserError } from '../../src/core/errors.js';
import { parseTargetsAndAmount } from '../../src/core/targets.js';
import { formatNumber } from '../../src/utils/format.js';

export default {
  name: 'settoken',
  aliases: ['settokens', 'aturtoken'],
  description: 'Set token user ke nilai tertentu (owner)',
  usage: '<@user|nomor> <jumlah>',
  ownerOnly: true,
  requireRegister: false,
  tokenCost: 0,
  cooldown: 2,

  async execute(ctx) {
    const { amount, targets } = await parseTargetsAndAmount(ctx);
    if (amount === null) throw new UserError(`Contoh: ${ctx.config.prefix}settoken @user 50`);
    if (amount < 0) throw new UserError('Jumlah tidak boleh negatif.');
    if (!targets.length) throw new UserError('Tag, reply, atau tulis nomor target.');

    const lines = [];
    for (const target of targets) {
      const user = ctx.repo.get(target.userId);
      if (!user) {
        lines.push(`❔ ${target.userId} belum terdaftar`);
        continue;
      }
      const before = user.tokens;
      user.tokens = user.god ? user.tokens : amount;
      ctx.repo.touch(user);
      lines.push(`✅ ${user.name}: token diset\n   Sebelum: ${formatNumber(before)} → Sesudah: ${formatNumber(user.tokens)}`);
    }
    return ctx.reply(lines.join('\n\n'));
  }
};
