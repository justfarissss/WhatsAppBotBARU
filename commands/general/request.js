import { UserError } from '../../src/core/errors.js';
import { displayNumber } from '../../src/core/identity.js';

export default {
  name: 'request',
  aliases: ['req', 'permintaan'],
  description: 'Kirim permintaan fitur ke owner bot',
  usage: '<permintaan>',
  tokenCost: 0,
  cooldown: 20,

  async execute(ctx) {
    const request = ctx.argText;
    if (!request) throw new UserError(`Tulis permintaannya. Contoh: ${ctx.config.prefix}request tambah fitur xyz`);

    const owner = ctx.config.ownerContact.number;
    const sender = displayNumber(ctx.sender?.jid || ctx.sender?.pnJid || ctx.sender?.lidJid) || '-';
    const where = ctx.isGroup ? `Grup ${ctx.jid}` : 'Chat pribadi';
    const text = [
      '🦋 ━━━ ⦗ 𝐑𝐄𝐐𝐔𝐄𝐒𝐓 ⦘ ━━━ 🦋',
      '',
      `✧ From    : ${ctx.user?.name || sender} (${sender})`,
      `✧ Chat    : ${where}`,
      `✧ Time    : ${new Date().toLocaleString('id-ID', { hour12: false })} WIB`,
      '',
      '✧ Request:',
      request
    ].join('\n');

    try {
      await ctx.sock.sendMessage(`${owner}@s.whatsapp.net`, { text });
      return ctx.reply('✅ Permintaan kamu sudah dikirim ke owner. Makasih ya!');
    } catch {
      throw new UserError('Gagal mengirim permintaan ke owner. Coba lagi nanti.');
    }
  }
};
