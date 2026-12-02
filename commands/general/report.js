import { UserError } from '../../src/core/errors.js';
import { displayNumber } from '../../src/core/identity.js';

export default {
  name: 'report',
  aliases: ['bug', 'lapor'],
  description: 'Laporkan error / masalah ke owner bot',
  usage: '<laporan>',
  tokenCost: 0,
  cooldown: 20,

  async execute(ctx) {
    const report = ctx.argText;
    if (!report) throw new UserError(`Tulis laporannya. Contoh: ${ctx.config.prefix}report command .sticker error`);

    const owner = ctx.config.ownerContact.number;
    const sender = displayNumber(ctx.sender?.jid || ctx.sender?.pnJid || ctx.sender?.lidJid) || '-';
    const where = ctx.isGroup ? `Grup ${ctx.jid}` : 'Chat pribadi';
    const text = [
      '🦋 ━━━ ⦗ 𝐑𝐄𝐏𝐎𝐑𝐓 ⦘ ━━━ 🦋',
      '',
      `✧ From    : ${ctx.user?.name || sender} (${sender})`,
      `✧ Chat    : ${where}`,
      `✧ Time    : ${new Date().toLocaleString('id-ID', { hour12: false })} WIB`,
      '',
      '✧ Laporan:',
      report
    ].join('\n');

    try {
      await ctx.sock.sendMessage(`${owner}@s.whatsapp.net`, { text });
      return ctx.reply('✅ Laporan kamu sudah dikirim ke owner. Makasih ya!');
    } catch {
      throw new UserError('Gagal mengirim laporan ke owner. Coba lagi nanti.');
    }
  }
};
