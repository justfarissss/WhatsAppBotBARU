import { jidNormalizedUser } from '@whiskeysockets/baileys';
import { displayNumber } from '../../src/core/identity.js';

function mentionJid(participant, addressingMode) {
  const isLidGroup = addressingMode === 'lid';
  const candidates = isLidGroup
    ? [participant?.lid, participant?.id]
    : [participant?.id, participant?.phoneNumber, participant?.lid];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const jid = jidNormalizedUser(candidate);
    if (jid && jid.includes('@')) return jid;
  }
  return null;
}

export default {
  name: 'tagall',
  aliases: ['everyone', 'tag', 'taggrup', 'tagsemua'],
  description: 'Tag semua anggota (daftar nama + mention asli)',
  usage: '[pesan]',
  groupOnly: true,
  adminOnly: true,
  requireRegister: false,
  cooldown: 15,

  async execute(ctx) {
    const meta = ctx.groupMeta;
    const participants = meta?.participants || [];
    if (!participants.length) {
      return ctx.reply('👥 Tidak ada anggota yang terbaca di grup ini.');
    }

    const addressingMode = meta?.addressingMode;
    const mentions = [];
    const lines = participants.map((participant, index) => {
      const jid = mentionJid(participant, addressingMode);
      if (jid) mentions.push(jid);
      const number = displayNumber(jid || participant?.phoneNumber || participant?.id || participant?.lid);
      return `${index + 1}. @${number}`;
    });

    const header = ctx.argText ? `📢 *${ctx.argText}*` : '📢 *TAG ALL*';
    const text = `${header}\n\n${lines.join('\n')}`;

    // Kirim langsung via sock agar mentions tidak tersaring oleh decorator.
    // JID dinormalisasi ke format penuh (@s.whatsapp.net / @lid) agar WhatsApp
    // mengenali tiap @nomor sebagai mention asli yang bisa diklik.
    const content = { text, mentions };
    try {
      const sent = await ctx.app.sock.sendMessage(ctx.jid, content);
      ctx.app.messages.remember(sent);
    } catch (error) {
      await ctx.send(text, { quoted: ctx.msg });
    }
  }
};
