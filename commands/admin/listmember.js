import { displayNumber } from '../../src/core/identity.js';
import { participantLabel } from '../../src/core/mentions.js';

export default {
  name: 'listmember',
  aliases: ['listmembers', 'members', 'daftarmember', 'memberlist'],
  description: 'Lihat daftar anggota grup (tanpa tag)',
  usage: '',
  groupOnly: true,
  requireRegister: false,
  cooldown: 5,
  tokenCost: 0,

  async execute(ctx) {
    const meta = await ctx.sock.groupMetadata(ctx.jid);
    const participants = meta.participants || [];

    if (!participants.length) {
      return ctx.reply('👥 Tidak ada anggota yang terbaca di grup ini.');
    }

    const lines = participants.map((participant, index) => {
      const name = participantLabel(participant);
      const account = displayNumber(participant.phoneNumber || participant.id || participant.lid);
      return `${index + 1}. ${name} — ${account}`;
    });

    const header = `👥 *DAFTAR ANGGOTA GRUP* (${participants.length} orang)\n━━━━━━━━━━━━━━`;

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
