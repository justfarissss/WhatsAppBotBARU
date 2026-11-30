import { ACHIEVEMENTS } from '../../src/services/achievements.js';
import { parseBet, withBet } from '../../src/services/bet.js';
import { playSlot } from '../../src/services/games.js';
import { formatNumber, formatWallet } from '../../src/utils/format.js';

export default {
  name: 'slot',
  aliases: ['spin'],
  description: 'Main slot pakai uang (taruhan × hasil)',
  usage: '<jumlah|all>',
  tokenCost: 1,
  cooldown: 10,

  async execute(ctx) {
    const bet = parseBet(ctx, ctx.args[0]);

    await withBet(ctx, bet, async () => {
      const { outcome, reels } = playSlot();
      const won = ctx.economy.payout(ctx.user, bet, outcome.multiplier);
      const user = ctx.user;

      const lines = [
        '🎰 *SLOT MACHINE*',
        `[ ${reels.join(' | ')} ]`,
        `💵 Taruhan: ${formatNumber(bet)}`,
        '',
        outcome.title
      ];

      if (won > 0) lines.push(`+${formatNumber(won)} uang (×${outcome.multiplier})`);
      if (outcome.tokens) {
        ctx.economy.addTokens(user, outcome.tokens);
        lines.push(`+${formatNumber(outcome.tokens)} ${outcome.tokenLabel}`);
      }
      if (outcome.achievement) {
        const def = ACHIEVEMENTS[outcome.achievement];
        const granted = ctx.economy.grantAchievement(user, { key: def.key, name: def.name, by: 'system' });
        lines.push(granted
          ? `🏅 Achievement baru: *${def.name}* ${def.emoji}`
          : `🏅 Achievement *${def.name}* sudah kamu miliki.`);
      }
      if (won === 0 && !outcome.tokens) lines.push('Kalah. Taruhan hangus.');

      lines.push('', formatWallet(user));
      await ctx.reply(lines.join('\n'));
    });
  }
};
