import { ACHIEVEMENTS } from '../../src/services/achievements.js';
import { playSlot } from '../../src/services/games.js';
import { formatNumber, formatWallet } from '../../src/utils/format.js';

export default {
  name: 'slot',
  aliases: ['spin'],
  description: 'Main slot (uang, bonus token, dan jackpot langka)',
  cooldown: 10,

  execute(ctx) {
    const { outcome, reels } = playSlot();
    const { user, economy } = ctx;

    const lines = [`🎰 *SLOT MACHINE*`, `[ ${reels.join(' | ')} ]`, '', outcome.title];

    if (outcome.money) {
      economy.addMoney(user, outcome.money);
      lines.push(`+${formatNumber(outcome.money)} uang`);
    }

    if (outcome.tokens) {
      economy.addTokens(user, outcome.tokens);
      lines.push(`+${formatNumber(outcome.tokens)} ${outcome.tokenLabel}`);
    }

    if (outcome.achievement) {
      const def = ACHIEVEMENTS[outcome.achievement];
      const granted = economy.grantAchievement(user, { key: def.key, name: def.name, by: 'system' });
      lines.push(granted
        ? `🏅 Achievement baru: *${def.name}* ${def.emoji}`
        : `🏅 Achievement *${def.name}* sudah kamu miliki.`);
    }

    if (!outcome.money && !outcome.tokens) lines.push('Kalah. Token yang sudah dipakai tidak kembali.');

    lines.push('', formatWallet(user));
    return ctx.reply(lines.join('\n'));
  }
};
