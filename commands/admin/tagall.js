import { displayNumber } from '../../src/core/identity.js';
import { withMentionAll } from '../../src/core/mentions.js';

export default {
  name: 'tagall',
  aliases: ['everyone', 'tag', 'taggrup', 'tagsemua'],
  description: 'Tag semua anggota (daftar nama + @all native)',
  usage: '[pesan]',
  groupOnly: true,
  adminOnly: true,
  requireRegister: false,
  cooldown: 15,

  async execute(ctx) {
    const participants = ctx.groupMeta?.participants || [];
    if (!participants.length) {
      return ctx.reply('👥 Tidak ada anggota yang terbaca di grup ini.');
    }

    const lines = participants.map((participant, index) => {
      const number = displayNumber(participant.phoneNumber || participant.id || participant.lid);
      return `${index + 1}. @${number}`;
    });

    const header = ctx.argText ? `📢 *${ctx.argText}*` : '📢 *TAG ALL*';
    const text = `${header}\n\n${lines.join('\n')}\n\n@all`;

    // Kirim langsung via sock agar tidak dibungkus styleText, dan pakai @all native.
    const content = withMentionAll(text);
    try {
      const sent = await ctx.app.sock.sendMessage(ctx.jid, content);
      ctx.app.messages.remember(sent);
    } catch (error) {
      await ctx.send(text, { quoted: ctx.msg });
    }
  }
};
