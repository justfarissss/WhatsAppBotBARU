import { UserError } from '../core/errors.js';
import { formatNumber } from '../utils/format.js';
import { MIN_BET } from './games.js';

export function parseBet(ctx, raw, { example = '' } = {}) {
  const text = String(raw ?? '').trim().toLowerCase().replace(/[.,]/g, '');
  if (!text) {
    throw new UserError(
      `Taruhan wajib. Contoh: ${ctx.config.prefix}${ctx.command.name} 1000${example ? ` ${example}` : ''}\n` +
      `Minimal taruhan ${formatNumber(MIN_BET)} uang, atau tulis *all*.`
    );
  }

  const amount = text === 'all' ? ctx.user.money : Number(text);
  if (!Number.isSafeInteger(amount) || amount < MIN_BET) {
    throw new UserError(`Taruhan minimal ${formatNumber(MIN_BET)} uang. Contoh: ${ctx.config.prefix}${ctx.command.name} 1000`);
  }
  if (!ctx.user.god && amount > ctx.user.money) {
    throw new UserError(`Uang kamu tidak cukup. Saldo: ${formatNumber(ctx.user.money)} uang.`);
  }
  return amount;
}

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
