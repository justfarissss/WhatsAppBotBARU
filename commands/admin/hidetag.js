import { UserError } from '../../src/core/errors.js';
import { getText } from '../../src/core/messages.js';

export default {
  name: 'hidetag',
  aliases: ['h', 'hidden'],
  description: 'Tag semua anggota tanpa menampilkan daftar',
  usage: '<pesan>',
  groupOnly: true,
  adminOnly: true,
  cooldown: 15,

  async execute(ctx) {
    const text = ctx.argText || (ctx.quoted ? getText(ctx.quoted.message) : '');
    if (!text.trim()) throw new UserError(`Tulis pesannya. Contoh: ${ctx.config.prefix}hidetag halo semua`);

    const mentions = ctx.groupMeta.participants.map((participant) => participant.id);
    await ctx.send({ text, mentions }, { quoted: ctx.msg });
  }
};
