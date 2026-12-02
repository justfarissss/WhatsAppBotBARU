import { displayNumber } from '../../src/core/identity.js';

function findRegisteredUser(repo, participant) {
  const keys = new Set();
  for (const value of [participant?.id, participant?.lid, participant?.phoneNumber]) {
    const raw = value === null || value === undefined ? '' : String(value).trim();
    if (!raw) continue;
    keys.add(raw);
    const digits = raw.replace(/\D/g, '');
    if (digits) keys.add(digits);
  }

  for (const user of repo.all()) {
    const candidates = [user.id, user.number, user.jid, user.lid];
    for (const candidate of candidates) {
      const raw = candidate === null || candidate === undefined ? '' : String(candidate).trim();
      if (!raw) continue;
      if (keys.has(raw) || keys.has(raw.replace(/\D/g, ''))) return user;
    }
  }
  return null;
}

export default {
  name: 'listmember',
  aliases: ['listmembers', 'members', 'daftarmember', 'memberlist', 'anggota', 'daftaranggota'],
  description: 'Lihat daftar anggota grup (tanpa tag)',
  usage: '',
  groupOnly: true,
  requireRegister: false,
  tokenCost: 0,
  cooldown: 5,

  async execute(ctx) {
    const meta = await ctx.sock.groupMetadata(ctx.jid);
    const participants = meta?.participants || [];

    if (!participants.length) {
      return ctx.reply('👥 Tidak ada anggota yang terbaca di grup ini.');
    }

    const lines = participants.map((participant, index) => {
      const user = findRegisteredUser(ctx.repo, participant);
      const name = user?.name || participant.notify || participant.name || `Anggota ${index + 1}`;
      const account = user?.number || displayNumber(participant.phoneNumber || participant.id || participant.lid);
      return `${index + 1}. ${name} — ${account}`;
    });

    const header = `👥 *DAFTAR ANGGOTA GRUP* (${participants.length} orang)`;

    // Pecah pesan agar tidak melebihi batas panjang pesan WhatsApp.
    const chunkSize = 40;
    const chunks = [];
    for (let i = 0; i < lines.length; i += chunkSize) {
      chunks.push(lines.slice(i, i + chunkSize));
    }

    let first = true;
    for (const chunk of chunks) {
      const text = `${first ? `${header}\n` : ''}${chunk.join('\n')}`;
      if (first) {
        await ctx.reply(text);
        first = false;
      } else {
        await ctx.send(text, { quoted: ctx.msg });
      }
    }

    if (chunks.length > 1) {
      await ctx.send(`✅ Selesai. Total ${participants.length} anggota ditampilkan dalam ${chunks.length} pesan.`, { quoted: ctx.msg });
    }
  }
};
