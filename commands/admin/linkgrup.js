export default {
  name: 'linkgrup',
  aliases: ['link', 'invite'],
  description: 'Ambil link undangan grup',
  groupOnly: true,
  adminOnly: true,
  requireRegister: false,
  botAdminRequired: true,
  cooldown: 10,

  async execute(ctx) {
    const code = await ctx.sock.groupInviteCode(ctx.jid);
    return ctx.reply(`🔗 Link grup:\nhttps://chat.whatsapp.com/${code}`);
  }
};
