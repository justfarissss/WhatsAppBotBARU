import { ACHIEVEMENTS } from '../../src/services/achievements.js';
import { betReport, parseBet, sleep, withBet } from '../../src/services/bet.js';
import { playSlot } from '../../src/services/games.js';
import { applyPity } from '../../src/services/pity.js';
import { styleText } from '../../src/utils/presentation.js';
import { formatNumber, formatWallet } from '../../src/utils/format.js';

const SPIN = '🔄';

export default {
  name: 'slot',
  groupOnly: true,
  title: 'SLOT MACHINE',
  aliases: ['spin', 'mesinjudi', 'mesin'],
  description: 'Main slot pakai uang (taruhan × hasil)',
  usage: '<jumlah|all>',
  tokenCost: 1,
  cooldown: 10,

  async execute(ctx) {
    const bet = parseBet(ctx, ctx.args[0]);
    const beforeMoney = ctx.user.money;

    await withBet(ctx, bet, async () => {
      const spin = applyPity(ctx, 'slot', playSlot());
      const { outcome, reels } = spin;
      const won = ctx.economy.payout(ctx.user, bet, outcome.multiplier);

      const stages = [
        `[ ${SPIN} | ${SPIN} | ${SPIN} ]\n⏳ Sedang memutar...`,
        `[ ${reels[0]} | ${SPIN} | ${SPIN} ]`,
        `[ ${reels[0]} | ${reels[1]} | ${SPIN} ]`
      ];

      const sent = await ctx.reply(styleText(stages[0], ctx.command));
      let editWorks = true;

      for (const stage of stages.slice(1)) {
        await sleep(ctx.config.games?.slotSpinDelayMs ?? 1000);
        if (!editWorks) continue;
        try {
          await ctx.send({ text: styleText(stage, ctx.command), edit: sent.key });
        } catch {
          editWorks = false;
        }
      }

      const finalLines = [
        `[ ${reels[0]} | ${reels[1]} | ${reels[2]} ]`,
        '',
        outcome.title,
        ...betReport(ctx, bet, { won, multiplier: outcome.multiplier, win: outcome.multiplier > 0, beforeMoney })
      ];

      if (spin.pityForced) finalLines.push('🍀 Pity aktif! Kemenangan dijamin.');
      else if (spin.pityLosses) {
        finalLines.push(`📉 Kalah beruntun: ${spin.pityLosses} (peluang menang +${Math.round((spin.pityNextBoost || 0) * 100)}%)`);
      }

      if (outcome.tokens) {
        ctx.economy.addTokens(ctx.user, outcome.tokens);
        finalLines.push(`🎟️ Token bertambah: +${formatNumber(outcome.tokens)} ${outcome.tokenLabel}`);
      }
      if (outcome.achievement) {
        const def = ACHIEVEMENTS[outcome.achievement];
        const granted = ctx.economy.grantAchievement(ctx.user, { key: def.key, name: def.name, by: 'system' });
        finalLines.push(granted
          ? `🏅 Achievement baru: *${def.name}* ${def.emoji}`
          : `🏅 Achievement *${def.name}* sudah kamu miliki.`);
      }

      if (ctx.user.god && outcome.multiplier > 0) {
        finalLines.push('🎉 Menang (mode god: uang tidak berubah).');
      } else if (won === 0 && !outcome.tokens) {
        finalLines.push('Kalah. Taruhan hangus.');
      }

      finalLines.push('', formatWallet(ctx.user));
      const finalText = styleText(finalLines.join('\n'), ctx.command);

      if (editWorks) {
        await sleep(ctx.config.games?.slotSpinDelayMs ?? 1000);
        try {
          await ctx.send({ text: finalText, edit: sent.key });
          return;
        } catch {
          // fall through: kirim pesan baru
        }
      }
      await ctx.send(finalText, { quoted: ctx.msg });
    });
  }
};
