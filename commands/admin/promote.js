import { summaryText, updateParticipants } from '../../src/services/groupAdmin.js';

export default {
  name: 'promote',
  aliases: ['jadiadmin'],
  description: 'Jadikan anggota sebagai admin grup',
  usage: '@user',
  groupOnly: true,
  adminOnly: true,
  requireRegister: false,
  botAdminRequired: true,
  cooldown: 3,

  async execute(ctx) {
    const result = await updateParticipants(ctx, 'promote');
    return ctx.reply(summaryText(result, 'dijadikan admin'));
  }
};
