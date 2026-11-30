import { displayNumber } from '../../src/core/identity.js';

export default {
  name: 'tagall',
  aliases: ['everyone', 'tag'],
  description: 'Tag semua anggota dengan daftar nomor',
  usage: '[pesan]',
  groupOnly: true,
  adminOnly: true,
  cooldown: 15,

  async execute(ctx) {
    const participants = ctx.groupMeta.participants;
    const lines = participants.map((participant, index) => {
      const number = displayNumber(participant.phoneNumber || participant.id);
      return `${index + 1}. @${number}`;
    });

    const header = ctx.argText ? `📢 *${ctx.argText}*\n` : '📢 *TAG ALL*\n';
    await ctx.send({
      text: `${header}\n${lines.join('\n')}`,
      mentions: participants.map((participant) => participant.id)
    }, { quoted: ctx.msg });
  }
};
