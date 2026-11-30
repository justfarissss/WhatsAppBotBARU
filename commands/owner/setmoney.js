import { UserError } from '../../src/core/errors.js';
import { parseTargetsAndAmount } from '../../src/core/targets.js';
import { formatNumber } from '../../src/utils/format.js';

export default {
  name: 'setmoney',
  aliases: ['setuang'],
  description: 'Set uang user ke nilai tertentu (owner)',
  usage: '<@user|nomor> <jumlah>',
  ownerOnly: true,
  requireRegister: false,
  tokenCost: 0,
  cooldown: 2,

  async execute(ctx) {
    const { amount, targets } = await parseTargetsAndAmount(ctx);
    if (amount === null) throw new UserError(`Contoh: ${ctx.config.prefix}setmoney @user 5000`);
    if (amount < 0) throw new UserError('Jumlah tidak boleh negatif.');
    if (!targets.length) throw new UserError('Tag, reply, atau tulis nomor target.');

    const lines = [];
    for (const target of targets) {
      const user = ctx.repo.get(target.userId);
      if (!user) {
        lines.push(`❔ ${target.userId} belum terdaftar`);
        continue;
      }
      const before = user.money;
      user.money = user.god ? user.money : amount;
      ctx.repo.touch(user);
      lines.push(`✅ ${user.name}: uang diset\n   Sebelum: ${formatNumber(before)} → Sesudah: ${formatNumber(user.money)}`);
    }
    return ctx.reply(lines.join('\n\n'));
  }
};
