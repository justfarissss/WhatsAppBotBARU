import { jidNormalizedUser } from '@whiskeysockets/baileys';
import { resolveJid } from './identity.js';

const PHONE_PATTERN = /^\d{8,16}$/;
const AMOUNT_PATTERN = /^-?\d{1,9}$/;

export async function resolveTargets(ctx, { allowNumbers = true } = {}) {
  const raw = [...ctx.mentionedJids];
  if (ctx.quoted?.participant) raw.push(ctx.quoted.participant);

  if (allowNumbers) {
    for (const arg of ctx.args) {
      const digits = arg.replace(/[+\s-]/g, '');
      if (!arg.startsWith('@') && PHONE_PATTERN.test(digits)) raw.push(`${digits}@s.whatsapp.net`);
    }
  }

  const jids = [...new Set(raw.map((jid) => jidNormalizedUser(jid)).filter(Boolean))];
  const seen = new Set();
  const identities = [];
  for (const jid of jids) {
    const identity = await resolveJid(ctx.sock, jid);
    if (!identity || seen.has(identity.userId)) continue;
    seen.add(identity.userId);
    identities.push(identity);
  }
  return identities;
}

export async function parseTargetsAndAmount(ctx) {
  let amountIndex = -1;
  for (let i = ctx.args.length - 1; i >= 0; i -= 1) {
    if (AMOUNT_PATTERN.test(ctx.args[i])) {
      amountIndex = i;
      break;
    }
  }
  const amount = amountIndex >= 0 ? Number(ctx.args[amountIndex]) : null;
  const rest = ctx.args.filter((_, index) => index !== amountIndex);
  const targets = await resolveTargets({ ...ctx, args: rest });
  return { amount, targets, rest };
}

export function textArgs(args) {
  return args.filter((arg) => !arg.startsWith('@') && !PHONE_PATTERN.test(arg.replace(/[+\s-]/g, '')));
}
