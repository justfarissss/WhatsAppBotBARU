import { UserError } from '../../src/core/errors.js';
import { parseTargetsAndAmount } from '../../src/core/targets.js';
import { formatNumber } from '../../src/utils/format.js';

export default {
  name: 'addmoney',
  aliases: ['givemoney', 'tambahuang'],
  description: 'Tambah atau kurangi uang user',
  usage: '<@user|nomor> <jumlah>',
  ownerOnly: true,
  cooldown: 2,

  async execute(ctx) {
    const { amount, targets } = await parseTargetsAndAmount(ctx);
    if (amount === null) throw new UserError(`Contoh: ${ctx.config.prefix}addmoney @user 5000`);
    if (!targets.length) throw new UserError('Tag, reply, atau tulis nomor target.');

    const lines = [];
    for (const target of targets) {
      const user = ctx.repo.get(target.userId);
      if (!user) {
        lines.push(`❔ ${target.userId} belum terdaftar`);
        continue;
      }
      const before = user.money;
      ctx.economy.addMoney(user, amount);
      lines.push(
        `✅ ${user.name}: ${amount >= 0 ? '+' : ''}${formatNumber(amount)} uang\n` +
        `   Sebelum: ${formatNumber(before)} → Sesudah: ${formatNumber(user.money)}`
      );
    }
    return ctx.reply(lines.join('\n'));
  }
};
