import { UserError } from '../../src/core/errors.js';
import { findAchievementDef } from '../../src/services/achievements.js';
import { resolveTargets, textArgs } from '../../src/core/targets.js';

export default {
  name: 'addach',
  aliases: ['giveach', 'tambahprestasi', 'tambahach'],
  description: 'Beri achievement manual (kode seperti hoki, atau nama bebas)',
  usage: '<@user|nomor> <nama achievement>',
  ownerOnly: true,
  cooldown: 2,

  async execute(ctx) {
    const label = textArgs(ctx.args).join(' ').trim();
    if (!label) throw new UserError(`Contoh: ${ctx.config.prefix}addach @user Juara Event`);

    const targets = await resolveTargets(ctx);
    if (!targets.length) throw new UserError('Tag, reply, atau tulis nomor target.');

    const def = findAchievementDef(label);
    const key = def ? def.key : `custom:${label.toLowerCase().replace(/\s+/g, '-')}`;
    const name = def ? def.name : label;

    const lines = [];
    for (const target of targets) {
      const user = ctx.repo.get(target.userId);
      if (!user) {
        lines.push(`❔ ${target.userId} belum terdaftar`);
        continue;
      }
      const granted = ctx.economy.grantAchievement(user, { key, name, by: 'owner' });
      lines.push(granted
        ? `🏅 ${user.name} mendapat achievement *${name}*`
        : `ℹ️ ${user.name} sudah punya achievement *${name}*`);
    }
    return ctx.reply(lines.join('\n'));
  }
};
