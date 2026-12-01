export default {
  name: 'close',
  aliases: ['tutup'],
  description: 'Tutup grup: hanya admin yang bisa kirim pesan',
  groupOnly: true,
  adminOnly: true,
  requireRegister: false,
  botAdminRequired: true,
  cooldown: 5,

  async execute(ctx) {
    await ctx.sock.groupSettingUpdate(ctx.jid, 'announcement');
    return ctx.reply('🔒 Grup ditutup. Hanya admin yang bisa kirim pesan.');
  }
};
