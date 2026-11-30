import { UserError } from '../core/errors.js';
import { displayNumber, findParticipant, getBotIds } from '../core/identity.js';
import { resolveTargets } from '../core/targets.js';

export async function updateParticipants(ctx, action) {
  const targets = await resolveTargets(ctx, { allowNumbers: false });
  if (!targets.length) throw new UserError('Tag atau reply anggota yang dimaksud.');

  const me = getBotIds(ctx.sock);
  const selected = [];
  const notInGroup = [];
  const protectedUsers = [];

  for (const target of targets) {
    const label = displayNumber(target.jid);
    const participant = findParticipant(ctx.groupMeta.participants, target);
    if (!participant) {
      notInGroup.push(label);
      continue;
    }

    const isBot = (me.pnJid && target.pnJid === me.pnJid) || (me.lidJid && target.lidJid === me.lidJid);
    const isOwner = Boolean(target.userId) && ctx.app.ownerIds.has(target.userId);
    if (action === 'remove' && (isBot || isOwner)) {
      protectedUsers.push(label);
      continue;
    }
    selected.push(participant.id);
  }

  if (!selected.length) {
    const details = [];
    if (notInGroup.length) details.push(`Tidak ada di grup: ${notInGroup.join(', ')}`);
    if (protectedUsers.length) details.push(`Dilindungi: ${protectedUsers.join(', ')}`);
    throw new UserError(details.join('\n') || 'Anggota tidak ditemukan di grup.');
  }

  const results = await ctx.sock.groupParticipantsUpdate(ctx.jid, selected, action);
  const ok = results.filter((result) => String(result.status) === '200').length;
  return { ok, failed: results.length - ok, notInGroup, protectedUsers };
}

export function summaryText(result, doneText) {
  const lines = [`✅ ${result.ok} anggota ${doneText}.`];
  if (result.failed) lines.push(`⚠️ ${result.failed} gagal diproses (bot harus admin dan target bukan owner grup).`);
  if (result.notInGroup.length) lines.push(`❔ Tidak ada di grup: ${result.notInGroup.join(', ')}`);
  if (result.protectedUsers.length) lines.push(`🛡️ Dilindungi dari aksi ini: ${result.protectedUsers.join(', ')}`);
  return lines.join('\n');
}
