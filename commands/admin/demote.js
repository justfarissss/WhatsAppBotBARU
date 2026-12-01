import { summaryText, updateParticipants } from '../../src/services/groupAdmin.js';

export default {
  name: 'demote',
  aliases: ['hapusadmin', 'unadmin'],
  description: 'Cabut status admin anggota grup',
  usage: '@user',
  groupOnly: true,
  adminOnly: true,
  requireRegister: false,
  botAdminRequired: true,
  cooldown: 3,

  async execute(ctx) {
    const result = await updateParticipants(ctx, 'demote');
    return ctx.reply(summaryText(result, 'dicabut status adminnya'));
  }
};
