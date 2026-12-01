export default {
  name: 'open',
  aliases: ['buka'],
  description: 'Buka grup: semua anggota bisa kirim pesan',
  groupOnly: true,
  adminOnly: true,
  requireRegister: false,
  botAdminRequired: true,
  cooldown: 5,

  async execute(ctx) {
    await ctx.sock.groupSettingUpdate(ctx.jid, 'not_announcement');
    return ctx.reply('🔓 Grup dibuka. Semua anggota sekarang bisa kirim pesan.');
  }
};
