import { participantLabel, withMentionAll } from '../../src/core/mentions.js';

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
    const participants = ctx.groupMeta.participants;
    const lines = participants.map((participant, index) => `${index + 1}. ${participantLabel(participant)}`);

    const header = ctx.argText ? `📢 *${ctx.argText}*\n` : '📢 *TAG ALL*\n';
    const content = withMentionAll(`${header}\n${lines.join('\n')}`);

    await ctx.send(content, { quoted: ctx.msg });
  }
};
