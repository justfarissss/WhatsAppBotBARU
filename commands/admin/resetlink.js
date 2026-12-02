export default {
  name: 'resetlink',
  aliases: ['revoke', 'ulanglink', 'linkbaru'],
  description: 'Buat ulang link undangan grup (link lama tidak berlaku)',
  groupOnly: true,
  adminOnly: true,
  requireRegister: false,
  botAdminRequired: true,
  cooldown: 30,

  async execute(ctx) {
    const code = await ctx.sock.groupRevokeInvite(ctx.jid);
    return ctx.reply(`♻️ Link lama dibatalkan. Link baru:\nhttps://chat.whatsapp.com/${code}`);
  }
};
