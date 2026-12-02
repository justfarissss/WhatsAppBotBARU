import { UserError } from '../../src/core/errors.js';
import { resolveTargets, textArgs } from '../../src/core/targets.js';

export default {
  name: 'delach',
  aliases: ['removeach', 'hapusprestasi', 'hapusach'],
  description: 'Hapus achievement dari user (pakai kode atau nama)',
  usage: '<@user|nomor> <nama achievement>',
  ownerOnly: true,
  cooldown: 2,

  async execute(ctx) {
    const query = textArgs(ctx.args).join(' ').trim();

    const targets = await resolveTargets(ctx);
    if (!targets.length) throw new UserError('Tag, reply, atau tulis nomor target.');

    if (!query) {
      const lines = [];
      for (const target of targets) {
        const user = ctx.repo.get(target.userId);
        if (!user) { lines.push(`❔ ${target.userId} belum terdaftar`); continue; }
        if (!user.achievements.length) { lines.push(`ℹ️ ${user.name} belum punya achievement`); continue; }
        lines.push(`🏆 *${user.name}*`);
        user.achievements.forEach((item, index) => {
          lines.push(`${index + 1}. ${item.name}`);
        });
      }
      return ctx.reply(lines.join('\n') + `\n\nHapus dengan: ${ctx.config.prefix}delach @user <nama achievement>`);
    }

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
