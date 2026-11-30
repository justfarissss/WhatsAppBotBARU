import { displayNumber } from './identity.js';

// Nama yang paling enak dilihat: contact name > WA display name > username > nomor.
export function participantLabel(participant) {
  return (
    participant.name ||
    participant.notify ||
    participant.username ||
    displayNumber(participant.phoneNumber || participant.id || participant.lid) ||
    'Anggota'
  );
}

// WhatsApp 2026 mendukung @all native. Ini memakai mentionAll (nonJidMentions)
// sehingga tag tampil sebagai mention normal (nama kontak), bukan @nomor mentah.
export function withMentionAll(text) {
  const base = String(text || '').trim();
  if (!base) return { text: '@all', mentionAll: true };
  if (/(^|\s)@all(\s|$)/i.test(base)) return { text: base, mentionAll: true };
  return { text: `${base}\n\n@all`, mentionAll: true };
}
