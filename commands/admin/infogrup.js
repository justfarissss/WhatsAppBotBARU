import { displayNumber, isAdminParticipant } from '../../src/core/identity.js';
import { formatDate } from '../../src/utils/format.js';

export default {
  name: 'infogrup',
  aliases: ['groupinfo', 'ginfo'],
  description: 'Lihat info grup (nama, owner, jumlah anggota, admin)',
  groupOnly: true,
  requireRegister: false,
  cooldown: 5,

  async execute(ctx) {
    const meta = await ctx.sock.groupMetadata(ctx.jid);
    const participants = meta.participants || [];
    const admins = participants.filter(isAdminParticipant).length;
    const owner = meta.ownerPn || meta.owner;

    return ctx.reply(
      `ℹ️ *INFO GRUP*\n` +
      `━━━━━━━━━━━━━━\n` +
      `📛 Nama: ${meta.subject || '-'}\n` +
      `👑 Owner: ${owner ? displayNumber(owner) : '-'}\n` +
      `👥 Anggota: ${participants.length}\n` +
      `🛡️ Admin: ${admins}\n` +
      `📅 Dibuat: ${meta.creation ? formatDate(meta.creation * 1000) : '-'}\n` +
      `🔒 Hanya admin bisa kirim: ${meta.announce ? 'Ya' : 'Tidak'}\n\n` +
      `📝 Deskripsi:\n${meta.desc || '-'}`
    );
  }
};
