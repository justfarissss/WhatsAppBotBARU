import { UserError } from '../../src/core/errors.js';

export default {
  name: 'setname',
  aliases: ['setusername', 'namaku', 'setnama'],
  description: 'Ubah nama/username di profil',
  usage: '<nama baru>',
  cooldown: 5,

  execute(ctx) {
    const name = ctx.argText.replace(/\s+/g, ' ').trim();
    if (name.length < 2 || name.length > 32) {
      throw new UserError(`Nama harus 2-32 karakter. Contoh: ${ctx.config.prefix}setnama Kevin`);
    }

    ctx.user.name = name;
    ctx.repo.touch(ctx.user);
    return ctx.reply(`✅ Nama profil diubah menjadi *${name}*.`);
  }
};
