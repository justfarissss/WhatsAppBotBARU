import { cryptoRoll } from '../utils/random.js';
import { config } from '../config.js';
import {
  forceSlotOutcome,
  playCoinflip,
  playDice,
  playLottery,
  playMines,
  playRoulette,
  playSuit,
  ROULETTE_COLORS,
  SUIT_CHOICES
} from './games.js';

export function pityBoost(losses, rules = config.games.pity) {
  if (losses < rules.softStart) return { boost: 0, guaranteed: false };
  const steps = losses - rules.softStart + 1;
  const guaranteed = losses >= rules.hardAt - 1;
  return { boost: guaranteed ? 1 : Math.min(0.95, steps * rules.bonusPerStep), guaranteed };
}

function forceWin(ctx, game, result) {
  switch (game) {
    case 'slot':
      return forceSlotOutcome(ctx.user.pity?.[game] >= config.games.pity.hardAt - 1 ? 2 : 1);
    case 'coinflip': {
      const choice = result.choice || 'kepala';
      return { side: choice, win: true, multiplier: 2 };
    }
    case 'dadu': {
      const guess = result.guess || 1;
      return { value: guess, win: true, multiplier: 6 };
    }
    case 'suit': {
      const choice = result.choice || 'batu';
      const loser = { batu: 'gunting', gunting: 'kertas', kertas: 'batu' }[choice];
      return { botChoice: loser, result: 'menang', win: true, multiplier: 2.5 };
    }
    case 'rolet': {
      const color = result.wantedColor || ROULETTE_COLORS[0];
      const number = color === 'hijau' ? 0 : color === 'merah' ? 1 : 2;
      return { number, color, win: true, multiplier: color === 'hijau' ? 36 : 2 };
    }
    case 'blackjack':
      return { ...result, result: 'menang', win: true, multiplier: 2, playerTotal: 20, dealerTotal: 18 };
    case 'mines':
      return { ...result, safe: true, win: true, multiplier: Math.max(1.2, result.multiplier || 1.2) };
    case 'lottery':
      return { ...result, matches: Math.max(1, result.matches || 1), multiplier: 1.5 };
    default:
      return result;
  }
}

// Dipanggil setelah game selesai: menang mereset pity, kalah menaikkan counter.
export function applyPity(ctx, game, result, { roll = cryptoRoll } = {}) {
  if (!ctx.user) return result;
  ctx.user.pity = ctx.user.pity || {};
  const losses = Number(ctx.user.pity[game] || 0);

  const isWin = result.win === true || result.multiplier > 1 || (result.outcome && result.outcome.multiplier > 0);
  if (isWin) {
    if (losses !== 0) {
      ctx.user.pity[game] = 0;
      ctx.repo.touch(ctx.user);
    }
    return result;
  }

  const { boost, guaranteed } = pityBoost(losses);
  const forced = guaranteed || (boost > 0 && roll(1000) < Math.round(boost * 1000));
  if (forced) {
    const win = forceWin(ctx, game, result);
    ctx.user.pity[game] = 0;
    ctx.repo.touch(ctx.user);
    return { ...win, pityForced: true, pityBoost: boost };
  }

  ctx.user.pity[game] = losses + 1;
  ctx.repo.touch(ctx.user);
  return { ...result, pityLosses: losses + 1, pityNextBoost: pityBoost(losses + 1).boost };
}

export function pityInfo(user, game) {
  const losses = Number(user?.pity?.[game] || 0);
  const { boost, guaranteed } = pityBoost(losses);
  return { losses, boost, guaranteed };
}

// Dipakai command untuk menyimpan konteks pilihan sebelum applyPity.
export function withChoice(result, fields) {
  return { ...result, ...fields };
}

export const PITY_GAMES = ['slot', 'coinflip', 'dadu', 'suit', 'rolet', 'blackjack', 'mines', 'lottery'];
