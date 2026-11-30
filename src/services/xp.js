import { jidDecode } from '@whiskeysockets/baileys';
import { sendMessage } from '../core/send.js';
import { rollBetween } from '../utils/random.js';
import { levelFromXp } from './economy.js';

export async function gainXp(app, { jid, user, sender, spam = false }) {
  const { config, repo } = app;
  if (spam) return false; // spam tidak mendapat XP sama sekali
  const now = Date.now();
  if (now - (user.lastXpAt || 0) < config.xp.cooldownMs) return false;

  user.lastXpAt = now;
  const before = user.level || 1;
  user.xp = (user.xp || 0) + rollBetween(config.xp.min, config.xp.max);
  user.level = levelFromXp(user.xp);
  repo.touch(user);

  if (user.level > before) {
    const number = jidDecode(sender.jid)?.user || user.id;
    await sendMessage(app, jid, {
      text: `🎉 Selamat @${number}! Kamu naik ke *Level ${user.level}* 🚀`,
      mentions: [sender.jid]
    });
  }
  return true;
}
