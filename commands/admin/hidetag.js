import { UserError } from '../../src/core/errors.js';
import { getText } from '../../src/core/messages.js';
import { withMentionAll } from '../../src/core/mentions.js';

export default {
  name: 'hidetag',
  aliases: ['h', 'hidden', 'sembunyi', 'tagdiam'],
  description: 'Tag semua anggota tanpa menampilkan daftar (@all native)',
  usage: '<pesan>',
  groupOnly: true,
  adminOnly: true,
  requireRegister: false,
  cooldown: 15,

  async execute(ctx) {
    const text = ctx.argText || (ctx.quoted ? getText(ctx.quoted.message) : '');
    if (!text.trim()) throw new UserError(`Tulis pesannya. Contoh: ${ctx.config.prefix}hidetag halo semua`);

    // @all ditambahkan secara native, jadi tidak perlu mencantumkan ratusan JID manual.
    await ctx.send(withMentionAll(text), { quoted: ctx.msg });
  }
};
