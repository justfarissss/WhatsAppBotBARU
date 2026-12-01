import { UserError } from '../../src/core/errors.js';
import { displayNumber, normalizePhoneNumber } from '../../src/core/identity.js';

export default {
  name: 'add',
  aliases: ['tambah'],
  description: 'Tambah anggota ke grup pakai nomor WhatsApp',
  usage: '<628xxxxxxxxxx>',
  groupOnly: true,
  adminOnly: true,
  requireRegister: false,
  botAdminRequired: true,
  cooldown: 5,

  async execute(ctx) {
    const numbers = [...new Set(
      ctx.args.map((arg) => normalizePhoneNumber(arg)).filter((digits) => digits.length >= 8 && digits.length <= 16)
    )];
    if (!numbers.length) throw new UserError(`Contoh: ${ctx.config.prefix}add 6281234567890`);

    const results = await ctx.sock.groupParticipantsUpdate(
      ctx.jid,
      numbers.map((number) => `${number}@s.whatsapp.net`),
      'add'
    );

    const ok = results.filter((result) => String(result.status) === '200').length;
    const lines = [`➕ ${ok} anggota berhasil ditambahkan.`];
    for (const result of results.filter((item) => String(item.status) !== '200')) {
      lines.push(`• ${displayNumber(result.jid)} gagal (status ${result.status})`);
    }
    return ctx.reply(lines.join('\n'));
  }
};
