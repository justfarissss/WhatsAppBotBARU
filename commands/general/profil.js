import { UserError } from '../../src/core/errors.js';
import { resolveTargets } from '../../src/core/targets.js';
import { achievementEmoji } from '../../src/services/achievements.js';
import { xpForLevelStart, xpForNextLevel } from '../../src/services/economy.js';
import { formatDate, formatNumber } from '../../src/utils/format.js';

async function profilePictureUrl(sock, candidates) {
  for (const jid of candidates) {
    if (!jid) continue;
    try {
      const url = await sock.profilePictureUrl(jid, 'image');
      if (url) return url;
    } catch {
      // coba kandidat berikutnya
    }
  }
  return null;
}

export default {
  name: 'profil',
  aliases: ['profile', 'me', 'saldo', 'balance'],
  description: 'Lihat profil, level, token, uang, dan achievement (bisa tag/reply user lain)',
  cooldown: 3,

  async execute(ctx) {
    const targets = await resolveTargets(ctx, { allowNumbers: true });
    let user = ctx.user;
    let title = 'PROFIL KAMU';
    let targetJid = ctx.sender?.jid || ctx.sender?.pnJid || null;

    if (targets.length) {
      const targetUser = ctx.repo.get(targets[0].userId);
      if (!targetUser) throw new UserError('Target belum terdaftar di bot. Suruh dia `.daftar` dulu.');
      user = targetUser;
      title = `PROFIL ${user.name.toUpperCase()}`;
      targetJid = targets[0].jid || targets[0].pnJid || targets[0].lidJid || null;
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

    const label = (name) => name.padEnd(7, ' ');
    const text = [
      '🦋 ━━━ ⦗ 𝐏𝐑𝐎𝐅𝐈𝐋 ⦘ ━━━ 🦋',
      `_"${user.name}"_`,
      '',
      '```',
      `✧ ${label('Nama')} : ${user.name}`,
      `✧ ${label('Nomor')} : ${user.number || '-'}`,
      `✧ ${label('Level')} : ${user.level}`,
      `✧ ${label('XP')} : ${formatNumber(user.xp)} / ${formatNumber(next)} (${progress}%)`,
      `✧ ${label('Token')} : ${user.god ? '∞ (mode god)' : formatNumber(user.tokens)}`,
      `✧ ${label('Uang')} : ${user.god ? '∞ (mode god)' : formatNumber(user.money)}`,
      `✧ ${label('Daftar')} : ${formatDate(user.registeredAt)}`,
      '```',
      '',
      `🏆 *Achievement* (${user.achievements.length})`,
      achievements
    ].join('\n');

    // Coba foto profil user; bila tidak ada, pakai foto bot.
    const candidates = [targetJid, user.jid, user.lid];
    if (ctx.sender?.isMe) candidates.unshift(ctx.sock?.user?.id);
    let url = await profilePictureUrl(ctx.sock, candidates);
    if (!url) {
      url = await profilePictureUrl(ctx.sock, [ctx.sock?.user?.id, ctx.sock?.user?.lid]);
    }

    if (url) {
      try {
        const sent = await ctx.sock.sendMessage(ctx.jid, { image: { url }, caption: text });
        ctx.app.messages.remember(sent);
        return sent;
      } catch {
        // fallback ke teks biasa
      }
    }
    return ctx.reply(text);
  }
};
