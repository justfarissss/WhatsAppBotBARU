import { cryptoRoll, pickOne, pickWeighted } from '../utils/random.js';

// Semua game memakai uang (taruhan). Payout = taruhan × multiplier.
// multiplier 0 = kalah, 1 = uang kembali (seri), >1 = menang.
export const MIN_BET = 100;
export const MAX_BET = 250000;

// Rate slot: total 1000 => weight 1 = 0,1%.
export const SLOT_TABLE = [
  { id: 'lose', weight: 500, title: '😢 Tidak ada yang cocok', multiplier: 0 },
  { id: 'small', weight: 309, title: '✨ 2 simbol cocok', multiplier: 1.2 },
  { id: 'medium', weight: 130, title: '🔥 3 simbol cocok', multiplier: 2.5 },
  { id: 'big', weight: 45, title: '💎 BIG WIN', multiplier: 8 },
  { id: 'bonus', weight: 15, title: '🍀 Bonus token', multiplier: 1, tokens: 5, tokenLabel: 'Token' },
  { id: 'jackpot', weight: 1, title: '🏆 JACKPOT!!!', multiplier: 20, tokens: 50, tokenLabel: 'Token Riset', achievement: 'hoki' }
];

// Dipakai pity saat slot harus memberi kemenangan.
export function forceSlotOutcome(level = 1) {
  const id = level >= 2 ? 'medium' : 'small';
  const outcome = SLOT_TABLE.find((entry) => entry.id === id);
  return { outcome, reels: buildReels(id, cryptoRoll) };
}

export const MULTIPLIERS = {
  coinflip: 2,          // 50% menang
  dice: 6,              // 1/6 menang
  suitWin: 2.5,         // 1/3 menang, 1/3 seri
  suitDraw: 1,
  rouletteColor: 2,     // 18/37
  rouletteGreen: 36,    // 1/37 (sangat langka)
  blackjack: 2,
  blackjackNatural: 2.5
};

const SUIT_BEATS = { batu: 'gunting', gunting: 'kertas', kertas: 'batu' };
export const SUIT_CHOICES = Object.keys(SUIT_BEATS);

const RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const ROULETTE_COLORS = ['merah', 'hitam', 'hijau'];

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
  return { side, win, multiplier: win ? MULTIPLIERS.coinflip : 0 };
}

export function playDice(guess, roll = cryptoRoll) {
  const value = roll(6) + 1;
  const win = value === guess;
  return { value, win, multiplier: win ? MULTIPLIERS.dice : 0 };
}

export function playSuit(choice, roll = cryptoRoll) {
  const botChoice = SUIT_CHOICES[roll(SUIT_CHOICES.length)];
  let result = 'kalah';
  if (botChoice === choice) result = 'seri';
  else if (SUIT_BEATS[choice] === botChoice) result = 'menang';
  const multiplier = result === 'menang' ? MULTIPLIERS.suitWin : result === 'seri' ? MULTIPLIERS.suitDraw : 0;
  return { botChoice, result, win: result === 'menang', multiplier };
}

export function colorOf(number) {
  if (number === 0) return 'hijau';
  return RED_NUMBERS.has(number) ? 'merah' : 'hitam';
}

export function playRoulette(color, roll = cryptoRoll) {
  const number = roll(37);
  const result = colorOf(number);
  const win = result === color;
  const multiplier = win
    ? (color === 'hijau' ? MULTIPLIERS.rouletteGreen : MULTIPLIERS.rouletteColor)
    : 0;
  return { number, color: result, win, multiplier };
}

const cardValue = (rank) => Math.min(10, rank);

function drawCard(deck, roll) {
  return deck.splice(roll(deck.length), 1)[0];
}

function makeDeck(roll) {
  const deck = [];
  for (let rank = 1; rank <= 13; rank += 1) deck.push(rank, rank, rank, rank);
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = roll(i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function playBlackjack(roll = cryptoRoll) {
  const deck = makeDeck(roll);
  const player = [cardValue(drawCard(deck, roll))];
  const dealer = [cardValue(drawCard(deck, roll))];

  // Kartu ketiga: player dan dealer bergantian.
  player.push(cardValue(drawCard(deck, roll)));
  dealer.push(cardValue(drawCard(deck, roll)));

  const natural = player.reduce((a, b) => a + b, 0) === 21;

  // Player stand di 17; dealer hit sampai minimal 17.
  while (player.reduce((a, b) => a + b, 0) < 17 && deck.length) {
    player.push(cardValue(drawCard(deck, roll)));
  }
  while (dealer.reduce((a, b) => a + b, 0) < 17 && deck.length) {
    dealer.push(cardValue(drawCard(deck, roll)));
  }

  const playerTotal = player.reduce((a, b) => a + b, 0);
  const dealerTotal = dealer.reduce((a, b) => a + b, 0);

  let result = 'kalah';
  let multiplier = 0;
  if (playerTotal > 21) {
    result = 'bust';
  } else if (dealerTotal > 21 || playerTotal > dealerTotal) {
    result = natural ? 'blackjack' : 'menang';
    multiplier = natural ? MULTIPLIERS.blackjackNatural : MULTIPLIERS.blackjack;
  } else if (playerTotal === dealerTotal) {
    result = 'seri';
    multiplier = MULTIPLIERS.suitDraw;
  }

  return { player, dealer, playerTotal, dealerTotal, result, win: multiplier > 1, multiplier };
}

export const MINE_RANGE = { min: 1, max: 8, tiles: 9 };

export function playMines(mineCount, roll = cryptoRoll) {
  const mines = Math.max(MINE_RANGE.min, Math.min(MINE_RANGE.max, mineCount));
  const mineTiles = new Set();
  while (mineTiles.size < mines) mineTiles.add(roll(MINE_RANGE.tiles) + 1);
  const pick = roll(MINE_RANGE.tiles) + 1;
  const safe = !mineTiles.has(pick);
  const multiplier = safe
    ? Math.round((MINE_RANGE.tiles / (MINE_RANGE.tiles - mines)) * 0.9 * 100) / 100
    : 0;
  return { mines, pick, safe, win: safe, multiplier };
}

export const LOTTERY = { min: 1, max: 30, picks: 3, multipliers: [0, 1.5, 8, 100] };

export function playLottery(numbers, roll = cryptoRoll) {
  const drawn = [];
  while (drawn.length < LOTTERY.picks) {
    const value = roll(LOTTERY.max) + LOTTERY.min;
    if (!drawn.includes(value)) drawn.push(value);
  }
  const matches = numbers.filter((number) => drawn.includes(number)).length;
  return { drawn, matches, multiplier: LOTTERY.multipliers[matches] };
}
