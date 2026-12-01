import { isJidGroup, isLidUser, isPnUser, jidDecode, jidNormalizedUser } from '@whiskeysockets/baileys';

const ADMIN_ROLES = ['admin', 'superadmin'];

function identityOf(pnJid, lidJid) {
  const userId = pnJid ? jidDecode(pnJid).user : lidJid ? `lid${jidDecode(lidJid).user}` : null;
  return {
    userId,
    pnJid: pnJid || null,
    lidJid: lidJid || null,
    jid: pnJid || lidJid || null,
    isMe: false
  };
}

export function getBotIds(sock) {
  const me = sock?.user || {};
  return {
    pnJid: me.id ? jidNormalizedUser(me.id) : null,
    lidJid: me.lid ? jidNormalizedUser(me.lid) : null
  };
}

async function lidToPn(sock, lidJid) {
  try {
    const pn = await sock?.signalRepository?.lidMapping?.getPNForLID?.(lidJid);
    if (!pn) return null;
    return pn.includes('@') ? jidNormalizedUser(pn) : `${pn}@s.whatsapp.net`;
  } catch {
    return null;
  }
}

export async function resolveJid(sock, rawJid) {
  const jid = rawJid ? jidNormalizedUser(rawJid) : null;
  if (!jid || !(isPnUser(jid) || isLidUser(jid))) return null;
  const lidJid = isLidUser(jid) ? jid : null;
  const pnJid = isPnUser(jid) ? jid : lidJid ? await lidToPn(sock, lidJid) : null;
  return identityOf(pnJid, lidJid);
}

export async function resolveSender(sock, msg) {
  const key = msg.key || {};

  if (key.fromMe) {
    const me = getBotIds(sock);
    return { ...identityOf(me.pnJid, me.lidJid), isMe: true };
  }

  const candidates = isJidGroup(key.remoteJid)
    ? [key.participant, key.participantAlt]
    : [key.remoteJid, key.remoteJidAlt];

  let pnJid = null;
  let lidJid = null;
  for (const raw of candidates) {
    const jid = raw ? jidNormalizedUser(raw) : null;
    if (!jid) continue;
    if (isPnUser(jid) && !pnJid) pnJid = jid;
    if (isLidUser(jid) && !lidJid) lidJid = jid;
  }

  if (!pnJid && lidJid) pnJid = await lidToPn(sock, lidJid);
  return identityOf(pnJid, lidJid);
}

function jidDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

export function findParticipant(participants = [], identity = {}) {
  const wanted = [identity.pnJid, identity.lidJid].filter(Boolean).map((jid) => jidNormalizedUser(jid));
  const wantedDigits = [identity.pnJid, identity.lidJid].filter(Boolean).map(jidDigits).filter(Boolean);
  if (!wanted.length && !wantedDigits.length) return undefined;

  return participants.find((participant) =>
    [participant.id, participant.lid, participant.phoneNumber]
      .filter(Boolean)
      .some((value) => {
        const normalized = jidNormalizedUser(value);
        return wanted.includes(normalized) || wantedDigits.includes(jidDigits(value));
      })
  );
}

export function isAdminParticipant(participant) {
  if (!participant) return false;
  return ADMIN_ROLES.includes(participant.admin) || Boolean(participant.isAdmin) || Boolean(participant.isSuperAdmin);
}

export function displayNumber(jid) {
  return jid ? jidDecode(jid)?.user || '' : '';
}

// Normalisasi nomor telepon Indonesia dari berbagai format input:
//   0851...  -> 62851...
//   +62 851-7970-0030 -> 6285179700030
//   851... (tanpa 0/62) -> 62851...
//   62851... -> tetap
export function normalizePhoneNumber(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8') && digits.length >= 9 && digits.length <= 12) return `62${digits}`;
  return digits;
}
