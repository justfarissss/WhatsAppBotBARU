import { displayNumber } from '../../src/core/identity.js';
import { withMentionAll } from '../../src/core/mentions.js';

export default {
  name: 'tagall',
  aliases: ['everyone', 'tag'],
  description: 'Tag semua anggota (daftar nama + @all native)',
  usage: '[pesan]',
  groupOnly: true,
  adminOnly: true,
  requireRegister: false,
  cooldown: 15,

  async execute(ctx) {
    const participants = ctx.groupMeta.participants || [];
    const mentions = [];
    const lines = participants.map((participant, index) => {
      const jid = participant.id || participant.lid || participant.phoneNumber;
      if (jid) mentions.push(jid);
      const number = displayNumber(participant.phoneNumber || participant.id || participant.lid);
      // Hanya @nomor agar WhatsApp menampilkan nama kontak dan benar-benar men-tag.
      return `${index + 1}. @${number}`;
    });

    const header = ctx.argText ? `📢 *${ctx.argText}*\n` : '📢 *TAG ALL*\n';
    const content = {
      ...withMentionAll(`${header}\n${lines.join('\n')}`),
      mentions
    };

    await ctx.send(content, { quoted: ctx.msg });
  }
};
