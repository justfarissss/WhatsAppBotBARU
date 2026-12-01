import { collectServerInfo, formatServerInfo } from '../../src/services/serverInfo.js';

export default {
  name: 'serverinfo',
  aliases: ['server', 'sysinfo', 'spec', 'infoserver'],
  description: 'Cek spesifikasi lengkap server Ubuntu (owner only)',
  ownerOnly: true,
  requireRegister: false,
  tokenCost: 0,
  cooldown: 30,

  async execute(ctx) {
    const sent = await ctx.reply('⏳ Mengumpulkan data server (CPU, RAM, disk, jaringan, Docker)...');

    const info = await collectServerInfo(ctx.app);
    const text = formatServerInfo(info);

    try {
      await ctx.send({ text, edit: sent.key });
    } catch {
      // Kalau edit tidak didukung WhatsApp untuk pesan ini, kirim pesan baru.
      await ctx.send(text, { quoted: ctx.msg });
    }
  }
};
