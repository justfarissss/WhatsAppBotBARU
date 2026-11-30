import { formatUptime } from '../../src/utils/format.js';

export function messageLatencyMs(message) {
  const timestamp = Number(message?.messageTimestamp) * 1000;
  if (!Number.isFinite(timestamp) || timestamp <= 0) return 0;
  return Math.max(0, Math.round(Date.now() - timestamp));
}

export default {
  name: 'ping',
  aliases: ['status'],
  description: 'Cek bot aktif, latensi (ms), dan uptime',
  cooldown: 3,

  execute(ctx) {
    const started = process.hrtime.bigint();
    const latency = messageLatencyMs(ctx.msg);
    const processMs = Number(process.hrtime.bigint() - started) / 1e6;
    const uptime = formatUptime(Date.now() - ctx.app.startedAt);

    return ctx.reply(
      `🏓 *Pong!* ${ctx.config.botName} aktif.\n` +
      `⏱️ Latensi: ${latency} ms\n` +
      `⚙️ Waktu proses: ${processMs.toFixed(2)} ms\n` +
      `🕒 Uptime: ${uptime}`
    );
  }
};
