import { displayNumber } from '../../src/core/identity.js';

export default {
  name: 'tagall',
  aliases: ['everyone', 'tag'],
  description: 'Tag semua anggota (daftar nama + mention asli)',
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

    const mentions = [];
    const lines = participants.map((participant, index) => {
      const jid = participant.id || participant.lid || participant.phoneNumber;
      if (jid) mentions.push(jid);
      const number = displayNumber(participant.phoneNumber || participant.id || participant.lid);
      return `${index + 1}. @${number}`;
    });

    const header = ctx.argText ? `📢 *${ctx.argText}*\n` : '📢 *TAG ALL*\n';
    const text = `${header}\n${lines.join('\n')}\n\n@all`;

    // Kirim langsung via sock agar mentions tidak tersaring oleh decorator.
    // contextInfo.mentionedJid diset eksplisit agar WhatsApp mengenali tiap @nomor.
    const content = {
      text,
      mentions,
      contextInfo: {
        mentionedJid: mentions
      }
    };

    try {
      const sent = await ctx.app.sock.sendMessage(ctx.jid, content, { quoted: ctx.msg });
      ctx.app.messages.remember(sent);
    } catch (error) {
      // Fallback: kirim sebagai teks biasa tanpa mention
      await ctx.send(text, { quoted: ctx.msg });
    }
  }
};
