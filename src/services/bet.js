import { UserError } from '../core/errors.js';
import { formatNumber } from '../utils/format.js';
import { MAX_BET, MIN_BET } from './games.js';

export function parseBet(ctx, raw, { example = '' } = {}) {
  const text = String(raw ?? '').trim().toLowerCase().replace(/[.,]/g, '');
  if (!text) {
    throw new UserError(
      `Taruhan wajib. Contoh: ${ctx.config.prefix}${ctx.command.name} 1000${example ? ` ${example}` : ''}\n` +
      `Minimal taruhan ${formatNumber(MIN_BET)} uang, atau tulis *all*.`
    );
  }

  const isAll = text === 'all';
  const requested = isAll ? (ctx.user.god ? MAX_BET : ctx.user.money) : Number(text);
  if (!Number.isSafeInteger(requested) || requested < MIN_BET) {
    throw new UserError(`Taruhan minimal ${formatNumber(MIN_BET)} uang. Contoh: ${ctx.config.prefix}${ctx.command.name} 1000`);
  }
  if (!isAll && requested > MAX_BET) {
    throw new UserError(
      `Taruhan maksimal ${formatNumber(MAX_BET)} uang per game.\n` +
      `Pakai *all* akan otomatis dibatasi ${formatNumber(MAX_BET)}, bukan semua saldo.`
    );
  }
  if (!ctx.user.god && requested > ctx.user.money) {
    throw new UserError(`Uang kamu tidak cukup. Saldo: ${formatNumber(ctx.user.money)} uang.`);
  }

  return Math.min(requested, MAX_BET);
}

export function betReport(ctx, bet, { won = 0, multiplier = 0, win = false, beforeMoney } = {}) {
  const lines = [`💵 Taruhan: ${formatNumber(bet)} (min. ${formatNumber(MIN_BET)})`];
  if (!ctx.user.god && bet === MAX_BET && ctx.user.money > MAX_BET) {
    lines.push(`🔒 Dibatasi maksimal ${formatNumber(MAX_BET)} per game`);
  }

  if (ctx.user.god) {
    lines.push('♾️ Mode god: taruhan tidak dipotong, uang tetap ∞');
    return lines;
  }

  lines.push(`💸 Uang dipotong: -${formatNumber(bet)}`);
  if (multiplier > 0) {
    lines.push(`💰 Hadiah: +${formatNumber(won)} (×${multiplier})`);
  } else {
    lines.push('💰 Hadiah: 0');
  }

  const net = won - bet;
  lines.push(net >= 0
    ? `📈 Perubahan uang: +${formatNumber(net)}`
    : `📉 Perubahan uang: -${formatNumber(Math.abs(net))}`);

  if (typeof beforeMoney === 'number' && !ctx.user.god) {
    lines.push(`💰 Saldo: ${formatNumber(beforeMoney)} → ${formatNumber(ctx.user.money)} (${net >= 0 ? '+' : '-'}${formatNumber(Math.abs(net))})`);
  }
  return lines;
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function withBet(ctx, amount, game) {
  if (!ctx.economy.placeBet(ctx.user, amount)) {
    throw new UserError('Gagal memasang taruhan. Cek saldo uang kamu.');
  }
  try {
    return await game();
  } catch (error) {
    ctx.economy.refundBet(ctx.user, amount);
    throw error;
  }
}
