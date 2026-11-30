import { formatUptime } from '../../src/utils/format.js';

export default {
  name: 'ping',
  aliases: ['status'],
  description: 'Cek bot aktif dan lama uptime',
  cooldown: 3,

  execute(ctx) {
    const uptime = formatUptime(Date.now() - ctx.app.startedAt);
    return ctx.reply(`🏓 *Pong!* ${ctx.config.botName} aktif.\n⏱️ Uptime: ${uptime}`);
  }
};
