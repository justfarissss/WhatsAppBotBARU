import { UserError } from '../../src/core/errors.js';
import { resolveTargets } from '../../src/core/targets.js';
import { achievementEmoji } from '../../src/services/achievements.js';
import { xpForLevelStart, xpForNextLevel } from '../../src/services/economy.js';
import { formatDate, formatNumber } from '../../src/utils/format.js';

export default {
  name: 'profil',
  aliases: ['profile', 'me', 'saldo', 'balance'],
  description: 'Lihat profil, level, token, uang, dan achievement (bisa tag/reply user lain)',
  cooldown: 3,

  async execute(ctx) {
    const targets = await resolveTargets(ctx, { allowNumbers: true });
    let user = ctx.user;
    let title = 'PROFIL KAMU';

    if (targets.length) {
      const targetUser = ctx.repo.get(targets[0].userId);
      if (!targetUser) throw new UserError('Target belum terdaftar di bot. Suruh dia `.daftar` dulu.');
      user = targetUser;
      title = `PROFIL ${user.name.toUpperCase()}`;
    }
    const start = xpForLevelStart(user.level);
    const next = xpForNextLevel(user.level);
    const progress = Math.min(100, Math.floor(((user.xp - start) / (next - start)) * 100));

    const achievements = user.achievements.length
      ? user.achievements
        .map((item, index) => {
          const source = item.by && item.by !== 'system' ? ' (diberikan owner)' : '';
          return `${index + 1}. ${achievementEmoji(item.key)} *${item.name}* — ${formatDate(item.at)}${source}`;
        })
        .join('\n')
      : '_Belum ada achievement_';

    const text = [
      `👤 *${title}*`,
      '━━━━━━━━━━━━━━',
      `📛 Nama/Username: ${user.name}`,
      `📱 Nomor: ${user.number || '-'}`,
      `⭐ Level: ${user.level}`,
      `✨ XP: ${formatNumber(user.xp)} / ${formatNumber(next)} (${progress}%)`,
      `🎟️ Token: ${user.god ? '∞ (mode god)' : formatNumber(user.tokens)}`,
      `💰 Uang: ${user.god ? '∞ (mode god)' : formatNumber(user.money)}`,
      `📅 Terdaftar: ${formatDate(user.registeredAt)}`,
      '━━━━━━━━━━━━━━',
      `🏆 *Achievement* (${user.achievements.length})`,
      achievements
    ];

    return ctx.reply(text.join('\n'));
  }
};
