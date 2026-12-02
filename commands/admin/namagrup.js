import { UserError } from '../../src/core/errors.js';

export default {
  name: 'groupname',
  aliases: ['setnamagrup', 'setsubject', 'namagrup'],
  description: 'Ubah nama grup',
  usage: '<nama baru>',
  groupOnly: true,
  adminOnly: true,
  requireRegister: false,
  botAdminRequired: true,
  cooldown: 10,

  async execute(ctx) {
    const subject = ctx.argText.trim();
    if (!subject) throw new UserError(`Contoh: ${ctx.config.prefix}namagrup Grup Keren`);
    if (subject.length > 100) throw new UserError('Nama grup maksimal 100 karakter.');

    await ctx.sock.groupUpdateSubject(ctx.jid, subject);
    return ctx.reply(`✅ Nama grup diubah menjadi *${subject}*.`);
  }
};
