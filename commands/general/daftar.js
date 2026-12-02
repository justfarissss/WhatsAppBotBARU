import { formatNumber } from '../../src/utils/format.js';

export default {
  name: 'register',
  aliases: ['register', 'reg', 'daftar'],
  description: 'Daftar akun bot dan dapat token awal',
  tokenCost: 0,
  requireRegister: false,
  cooldown: 3,

  execute(ctx) {
    const { prefix, economy } = ctx.config;

    if (ctx.user) {
      return ctx.reply(`✅ Kamu sudah terdaftar.\n🎟️ Token: ${formatNumber(ctx.user.tokens)}`);
    }

    const user = ctx.economy.createUser({
      userId: ctx.sender.userId,
      jid: ctx.sender.jid,
      lidJid: ctx.sender.lidJid,
      name: ctx.msg.pushName || `User ${ctx.sender.userId}`
    });

    return ctx.reply(
      `🎉 *Pendaftaran berhasil!*\n\n` +
      `👤 Nama: ${user.name}\n` +
      `🎟️ Token awal: ${formatNumber(economy.startTokens)}\n\n` +
      `Ketik *${prefix}menu* untuk melihat semua command.`
    );
  }
};
