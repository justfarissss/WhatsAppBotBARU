import { cryptoRoll, pickOne, pickWeighted } from '../utils/random.js';

// Rate (bobot) hadiah. Semakin kecil bobot, semakin langka.
// Slot memakai total 1000, jadi weight 1 = 0,1% (jackpot).
export const REWARDS = {
  coinflip: 1000,
  dice: 3000,
  suit: 500,
  rouletteColor: 1000,
  rouletteGreen: 14000
};

export const SLOT_TABLE = [
  { id: 'lose', weight: 620, title: '😢 Tidak ada yang cocok', money: 0 },
  { id: 'small', weight: 250, title: '✨ 2 simbol cocok', money: 500 },
  { id: 'medium', weight: 90, title: '🔥 3 simbol cocok', money: 2000 },
  { id: 'big', weight: 35, title: '💎 BIG WIN', money: 10000 },
  { id: 'bonus', weight: 4, title: '🍀 Bonus token', tokens: 5, tokenLabel: 'Token' },
  { id: 'jackpot', weight: 1, title: '🏆 JACKPOT!!!', tokens: 50, tokenLabel: 'Token Riset', achievement: 'hoki' }
];

const SYMBOLS = ['🍒', '🍋', '🍇', '🔔', '⭐', '💎', '🍀', '7️⃣'];
const COMMON_SYMBOLS = ['🍒', '🍋', '🍇', '🔔'];

function pickDistinct(count, roll) {
  const pool = [...SYMBOLS];
  const picked = [];
  while (picked.length < count) {
    picked.push(pool.splice(roll(pool.length), 1)[0]);
  }
  return picked;
}

function buildReels(id, roll) {
  switch (id) {
    case 'small': {
      const pair = pickOne(SYMBOLS, roll);
      const other = pickOne(SYMBOLS.filter((symbol) => symbol !== pair), roll);
      const reels = [pair, pair, other];
      const shift = roll(3);
      return [reels[shift], reels[(shift + 1) % 3], reels[(shift + 2) % 3]];
    }
    case 'medium': {
      const symbol = pickOne(COMMON_SYMBOLS, roll);
      return [symbol, symbol, symbol];
    }
    case 'big':
      return ['💎', '💎', '💎'];
    case 'bonus':
      return ['🍀', '🍀', '🍀'];
    case 'jackpot':
      return ['7️⃣', '7️⃣', '7️⃣'];
    default:
      return pickDistinct(3, roll);
  }
}

export function playSlot(roll = cryptoRoll) {
  const outcome = pickWeighted(SLOT_TABLE, roll);
  return { outcome, reels: buildReels(outcome.id, roll) };
}

export function playCoinflip(choice, roll = cryptoRoll) {
  const side = roll(2) === 0 ? 'kepala' : 'ekor';
  const win = side === choice;
  return { side, win, money: win ? REWARDS.coinflip : 0 };
}

export function playDice(guess, roll = cryptoRoll) {
  const value = roll(6) + 1;
  const win = value === guess;
  return { value, win, money: win ? REWARDS.dice : 0 };
}

const SUIT_BEATS = { batu: 'gunting', gunting: 'kertas', kertas: 'batu' };
export const SUIT_CHOICES = Object.keys(SUIT_BEATS);

export function playSuit(choice, roll = cryptoRoll) {
  const botChoice = SUIT_CHOICES[roll(SUIT_CHOICES.length)];
  let result = 'kalah';
  if (botChoice === choice) result = 'seri';
  else if (SUIT_BEATS[choice] === botChoice) result = 'menang';
  const win = result === 'menang';
  return { botChoice, result, win, money: win ? REWARDS.suit : 0 };
}

const RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const ROULETTE_COLORS = ['merah', 'hitam', 'hijau'];

export function colorOf(number) {
  if (number === 0) return 'hijau';
  return RED_NUMBERS.has(number) ? 'merah' : 'hitam';
}

export function playRoulette(color, roll = cryptoRoll) {
  const number = roll(37);
  const result = colorOf(number);
  const win = result === color;
  let money = 0;
  if (win) money = color === 'hijau' ? REWARDS.rouletteGreen : REWARDS.rouletteColor;
  return { number, color: result, win, money };
}
