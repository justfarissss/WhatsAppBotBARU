import { jidNormalizedUser } from '@whiskeysockets/baileys';
import { UserError } from '../../src/core/errors.js';
import { displayNumber } from '../../src/core/identity.js';
import { formatNumber } from '../../src/utils/format.js';

const MAX_LEADERBOARD = 10;

function keySet(value) {
  const keys = new Set();
  const raw = value === null || value === undefined ? '' : String(value).trim();
  if (!raw) return keys;
  keys.add(raw);
  const digits = raw.replace(/\D/g, '');
  if (digits) keys.add(digits);
  try {
    keys.add(jidNormalizedUser(raw));
  } catch {
    // Abaikan nilai yang bukan JID valid.
  }
  return keys;
}

function userKeys(user) {
  const keys = new Set();
  for (const value of [user.id, user.number, user.jid, user.lid]) {
    for (const key of keySet(value)) keys.add(key);
  }
  return keys;
}

function participantKeys(participant) {
  const keys = new Set();
  for (const value of [participant?.id, participant?.lid, participant?.phoneNumber]) {
    for (const key of keySet(value)) keys.add(key);
  }
  return keys;
}

export default {
  name: 'leaderboard',
  aliases: ['topmoney', 'topuang', 'lb', 'rankuang'],
  description: 'Lihat 10 anggota grup dengan uang terbanyak',
  usage: '',
  groupOnly: true,
  requireRegister: false,
  tokenCost: 0,
  cooldown: 10,

  async execute(ctx) {
    let meta;
    try {
      meta = await ctx.sock.groupMetadata(ctx.jid);
    } catch (error) {
      throw new UserError('Gagal mengambil data anggota grup. Coba lagi sebentar.');
    }

    const participants = meta?.participants || [];
    if (!participants.length) {
      return ctx.reply('👥 Tidak ada anggota yang terbaca di grup ini.');
    }

    // Petakan user terdaftar ke peserta grup ini saja, agar data grup lain
    // tidak ikut tampil.
    const userMap = new Map();
    for (const user of ctx.repo.all()) {
      for (const key of userKeys(user)) {
        if (key && !userMap.has(key)) userMap.set(key, user);
      }
    }

    const rows = [];
    const seen = new Set();
    for (const participant of participants) {
      const keys = participantKeys(participant);
      let matched = null;
      for (const key of keys) {
        matched = userMap.get(key) || null;
        if (matched) break;
      }
      if (!matched || seen.has(matched.id)) continue;
      seen.add(matched.id);
      rows.push({ user: matched, participant });
    }

    if (!rows.length) {
      return ctx.reply('📊 Belum ada anggota terdaftar di grup ini yang punya data uang.');
    }

    rows.sort((a, b) => {
      if (b.user.money !== a.user.money) return b.user.money - a.user.money;
      return String(a.user.name || '').localeCompare(String(b.user.name || ''));
    });

    const top = rows.slice(0, MAX_LEADERBOARD);
    const medals = ['🥇', '🥈', '🥉'];
    const lines = top.map((row, index) => {
      const rank = medals[index] || `${index + 1}.`;
      const name = row.user.name || 'Tanpa nama';
      const account = row.user.number || displayNumber(row.participant.phoneNumber || row.participant.id || row.participant.lid);
      return `${rank} ${name} (${account}) — ${formatNumber(row.user.money)} uang`;
    });

    const text = [
      `🏆 *LEADERBOARD UANG — TOP ${top.length}*`,
      ...lines,
      `👥 Peserta terdaftar di grup: ${rows.length}`
    ].join('\n');

    return ctx.reply(text);
  }
};
