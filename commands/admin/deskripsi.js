import { UserError } from '../../src/core/errors.js';

export default {
  name: 'description',
  aliases: ['setdesc', 'setdeskripsi', 'deskripsi'],
  description: 'Ubah deskripsi grup',
  usage: '<teks deskripsi>',
  groupOnly: true,
  adminOnly: true,
  requireRegister: false,
  botAdminRequired: true,
  cooldown: 10,

  async execute(ctx) {
    const description = ctx.argText.trim();
    if (!description) throw new UserError(`Contoh: ${ctx.config.prefix}deskripsi Selamat datang di grup kami`);

    await ctx.sock.groupUpdateDescription(ctx.jid, description);
    return ctx.reply('✅ Deskripsi grup berhasil diubah.');
  }
};
