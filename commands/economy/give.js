import { UserError } from '../../src/core/errors.js';
import { parseTargetsAndAmount } from '../../src/core/targets.js';
import { formatNumber, formatWallet } from '../../src/utils/format.js';

export default {
  name: 'give',
  aliases: ['transfer', 'kirimuang', 'kasih', 'transferuang'],
  description: 'Transfer uang ke user lain (tag atau reply)',
  usage: '<@user|nomor> <jumlah> atau reply <jumlah>',
  tokenCost: 1,
  cooldown: 5,

  async execute(ctx) {
    const { amount, targets } = await parseTargetsAndAmount(ctx);
    if (amount === null) {
      throw new UserError(`Contoh: ${ctx.config.prefix}give @user 5000 atau reply pesan dengan ${ctx.config.prefix}give 5000`);
    }
    if (amount <= 0) throw new UserError('Jumlah transfer harus lebih dari 0.');
    if (!targets.length) throw new UserError('Tag, reply, atau tulis nomor target.');

    const target = targets[0];
    if (target.userId === ctx.user.id) throw new UserError('Tidak bisa transfer ke diri sendiri.');

    const toUser = ctx.repo.get(target.userId);
    if (!toUser) throw new UserError('Target belum terdaftar di bot. Suruh dia `.daftar` dulu.');

    const fromUser = ctx.user;
    const ownerMode = ctx.isOwner || fromUser.god;

    const fromBefore = fromUser.money;
    const toBefore = toUser.money;

    if (!ownerMode && fromUser.money < amount) {
      throw new UserError(`Uang kamu tidak cukup. Saldo: ${formatNumber(fromUser.money)} uang.`);
    }

    if (!ownerMode) {
      fromUser.money -= amount;
      ctx.repo.touch(fromUser);
    }

    if (!toUser.god) {
      toUser.money += amount;
      ctx.repo.touch(toUser);
    }

    const modeText = ownerMode
      ? '👑 Mode owner: uang ditambahkan langsung (tanpa potong saldo pengirim).'
      : '';

    const fromAfter = fromUser.money;
    const toAfter = toUser.money;

    const fromBlock = ownerMode
      ? `📤 *Pengirim*\nMode owner: saldo tidak berubah (∞)\n`
      : `📤 *Pengirim*\n` +
        `Sebelum: ${formatNumber(fromBefore)}\n` +
        `Perubahan: -${formatNumber(amount)}\n` +
        `Sesudah: ${formatNumber(fromAfter)}\n`;

    const toBlock = toUser.god
      ? `📥 *Penerima*\nMode god: saldo tidak berubah (∞)\n`
      : `📥 *Penerima*\n` +
        `Sebelum: ${formatNumber(toBefore)}\n` +
        `Perubahan: +${formatNumber(amount)}\n` +
        `Sesudah: ${formatNumber(toAfter)}\n`;

    return ctx.reply(
      `💸 *TRANSFER UANG*\n` +
      `Ke: *${toUser.name}* (${toUser.number || target.userId})\n` +
      `Jumlah: *${formatNumber(amount)}* uang\n` +
      (modeText ? `${modeText}\n\n` : '\n') +
      `${fromBlock}\n` +
      `${toBlock}\n` +
      formatWallet(fromUser)
    );
  }
};
