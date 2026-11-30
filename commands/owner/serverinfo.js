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
    await ctx.reply('⏳ Mengumpulkan data server (CPU, RAM, disk, jaringan, Docker)...');

    const info = await collectServerInfo(ctx.app);
    await ctx.send(formatServerInfo(info), { quoted: ctx.msg });
  }
};
