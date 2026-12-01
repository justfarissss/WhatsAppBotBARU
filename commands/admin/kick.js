import { updateParticipants, summaryText } from '../../src/services/groupAdmin.js';

export default {
  name: 'kick',
  aliases: ['tendang', 'remove'],
  description: 'Keluarkan anggota dari grup (tag atau reply)',
  usage: '@user',
  groupOnly: true,
  adminOnly: true,
  requireRegister: false,
  botAdminRequired: true,
  cooldown: 3,

  async execute(ctx) {
    const result = await updateParticipants(ctx, 'remove');
    return ctx.reply(summaryText(result, 'dikeluarkan dari grup'));
  }
};
