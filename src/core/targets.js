import { isJidGroup, jidNormalizedUser } from '@whiskeysockets/baileys';
import { findParticipant, normalizePhoneNumber, resolveJid } from './identity.js';

const PHONE_PATTERN = /^\d{8,16}$/;
const AMOUNT_PATTERN = /^-?\d{1,9}$/;

export async function resolveTargets(ctx, { allowNumbers = true } = {}) {
  const raw = [...ctx.mentionedJids];
  if (ctx.quoted?.participant) raw.push(ctx.quoted.participant);
  if (ctx.quoted?.participantAlt) raw.push(ctx.quoted.participantAlt);

  if (allowNumbers) {
    for (const arg of ctx.args) {
      const digits = normalizePhoneNumber(arg.replace(/[+\s-]/g, ''));
      if (!arg.startsWith('@') && PHONE_PATTERN.test(digits)) raw.push(`${digits}@s.whatsapp.net`);
    }
  }

  // Di grup, metadata membantu memetakan LID ke nomor (participant.phoneNumber),
  // terutama untuk target dari reply/tag yang hanya membawa LID.
  let groupMeta = null;
  if (isJidGroup(ctx.jid)) {
    try {
      groupMeta = await ctx.sock.groupMetadata(ctx.jid);
    } catch {
      groupMeta = null;
    }
  }

  const jids = [...new Set(raw.map((jid) => jidNormalizedUser(jid)).filter(Boolean))];
  const seen = new Set();
  const identities = [];
  for (const jid of jids) {
    const identity = await resolveJidWithFallback(ctx, jid, groupMeta);
    if (!identity || seen.has(identity.userId)) continue;
    seen.add(identity.userId);
    identities.push(identity);
  }
  return identities;
}

async function resolveJidWithFallback(ctx, rawJid, groupMeta) {
  const jid = jidNormalizedUser(rawJid);
  let identity = await resolveJid(ctx.sock, jid);

  // Jika target LID-only dan mapping PN belum tersedia, coba pakai nomor dari group metadata.
  if (groupMeta && identity?.lidJid && !identity?.pnJid) {
    const participant = findParticipant(groupMeta.participants, identity);
    if (participant?.phoneNumber) {
      const alt = await resolveJid(ctx.sock, participant.phoneNumber);
      if (alt?.userId) identity = alt;
    }
  }

  // Jika user tersimpan di repo, pastikan pakai identitas yang cocok dengan record.
  if (identity?.userId && !ctx.repo.get(identity.userId) && groupMeta) {
    const participant = findParticipant(groupMeta.participants, identity);
    const candidates = [participant?.phoneNumber, participant?.id, participant?.lid].filter(Boolean);
    for (const candidate of candidates) {
      const alt = await resolveJid(ctx.sock, candidate);
      if (alt?.userId && ctx.repo.get(alt.userId)) {
        identity = alt;
        break;
      }
    }
  }

  return identity;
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
