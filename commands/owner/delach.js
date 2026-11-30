import { UserError } from '../../src/core/errors.js';
import { resolveTargets, textArgs } from '../../src/core/targets.js';

export default {
  name: 'delach',
  aliases: ['removeach'],
  description: 'Hapus achievement dari user (pakai kode atau nama)',
  usage: '<@user|nomor> <nama achievement>',
  ownerOnly: true,
  cooldown: 2,

  async execute(ctx) {
    const query = textArgs(ctx.args).join(' ').trim();
    if (!query) throw new UserError(`Contoh: ${ctx.config.prefix}delach @user hoki`);

    const targets = await resolveTargets(ctx);
    if (!targets.length) throw new UserError('Tag, reply, atau tulis nomor target.');

    const lines = [];
    for (const target of targets) {
      const user = ctx.repo.get(target.userId);
      if (!user) {
        lines.push(`❔ ${target.userId} belum terdaftar`);
        continue;
      }
      const removed = ctx.economy.revokeAchievement(user, query);
      lines.push(removed
        ? `🗑️ Achievement *${query}* dihapus dari ${user.name}`
        : `ℹ️ ${user.name} tidak punya achievement *${query}*`);
    }
    return ctx.reply(lines.join('\n'));
  }
};
