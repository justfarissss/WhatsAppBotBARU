import { UserError } from '../../src/core/errors.js';
import { describeMedia } from '../../src/core/messages.js';
import { downloadMedia, findVisual } from '../../src/services/media.js';
import { sendSoundSticker, toOpusOgg } from '../../src/services/soundSticker.js';
import { visualToSticker } from '../../src/services/sticker.js';
import { formatBytes } from '../../src/utils/format.js';

const WAIT_SECONDS = 60;

export default {
  name: 'stickeraudio',
  aliases: ['saudio', 'soundsticker', 'stikersuara'],
  description: 'Buat sticker dengan suara (audio full, tanpa potong durasi)',
  usage: '(gambar/video/sticker + audio)',
  tokenCost: 1,
  cooldown: 0,

  async execute(ctx) {
    const visual = findVisual(ctx);
    if (!visual) throw new UserError('Kirim atau balas gambar, video, atau sticker dengan command ini.');
    if (visual.info.lottie) throw new UserError('Sticker Lottie (animasi .was) belum didukung.');

    const audioSource = pickAudioSource(ctx, visual);
    if (audioSource) {
      await makeSoundSticker(ctx, visual, audioSource, ctx.msg);
      return;
    }

    const awaitKey = `${ctx.jid}|${ctx.sender.userId}`;
    ctx.app.awaiting.set(awaitKey, {
      resume: async (audioMsg) => {
        try {
          await makeSoundSticker(ctx, visual, audioMsg, audioMsg);
        } catch (error) {
          refundToken(ctx);
          const text = error instanceof UserError ? error.message : 'Terjadi kesalahan saat membuat sticker suara.';
          await ctx.reply(`⚠️ ${text} Token kamu dikembalikan.`);
        }
      },
      onExpire: async () => {
        refundToken(ctx);
        await ctx.reply('⌛ Waktu habis, sticker suara dibatalkan. Token kamu dikembalikan.');
      }
    });

    await ctx.reply(`🎙️ Sekarang kirim *audio / voice note* dalam ${WAIT_SECONDS} detik untuk dijadikan suara sticker.`);
  }
};

function pickAudioSource(ctx, visual) {
  if (ctx.quoted && visual.source === ctx.msg && describeMedia(ctx.quoted.message)?.kind === 'audio') {
    return ctx.quoted;
  }
  if (visual.info.kind === 'video') return visual.source;
  return null;
}

async function makeSoundSticker(ctx, visual, audioSource, quoted) {
  const log = ctx.logger.tag('STICKER');
  const startedAt = Date.now();
  const elapsed = () => `${((Date.now() - startedAt) / 1000).toFixed(1)}s`;
  const sourceLabel = audioSource === visual.source ? 'audio dari video' : 'audio dari balasan';
  const visualSeconds = visual.info.seconds ? ` | ${visual.info.seconds}s` : '';

  log.info(`mulai | visual=${visual.info.kind}${visualSeconds} | ${sourceLabel}`);
  await ctx.reply('⏳ Sticker suara sedang diproses...');
  log.info(`balasan proses terkirim | ${elapsed()}`);

  const animated = Boolean(visual.info.animated);
  let visualBuffer;
  let audioBuffer;

  if (audioSource === visual.source) {
    // Video yang sama dipakai untuk visual dan audio: cukup unduh sekali.
    log.info('unduh | video (visual + audio)...');
    visualBuffer = await downloadMedia(ctx.app, visual.source);
    audioBuffer = visualBuffer;
    log.info(`unduh | video selesai | ${formatBytes(visualBuffer.length)} | ${elapsed()}`);
  } else {
    log.info('unduh | visual...');
    const visualPromise = downloadMedia(ctx.app, visual.source).then((buffer) => {
      log.info(`unduh | visual selesai | ${formatBytes(buffer.length)} | ${elapsed()}`);
      return buffer;
    });
    log.info('unduh | audio...');
    const audioPromise = downloadMedia(ctx.app, audioSource).then((buffer) => {
      log.info(`unduh | audio selesai | ${formatBytes(buffer.length)} | ${elapsed()}`);
      return buffer;
    });
    [visualBuffer, audioBuffer] = await Promise.all([visualPromise, audioPromise]);
  }

  // Video dipertahankan sepanjang aslinya; FPS/kualitas turun agar tetap muat.
  log.info(`encode | visual ${animated ? 'animasi' : 'statis'} | mode durasi penuh...`);
  const webp = await visualToSticker(visualBuffer, visual.info, { fullDuration: true, logger: log });
  log.info(`encode | visual selesai | ${formatBytes(webp.length)} | ${elapsed()}`);

  // Tanpa batas durasi: seluruh audio yang dikirim user diproses.
  log.info('encode | audio | mode durasi penuh...');
  const { buffer: audio, seconds } = await toOpusOgg(audioBuffer, 0, log);
  log.info(`encode | audio selesai | ${seconds}s | ${formatBytes(audio.length)} | ${elapsed()}`);

  log.info(`kirim | sticker ${formatBytes(webp.length)} + audio ${formatBytes(audio.length)}...`);
  await sendSoundSticker(ctx.app, ctx.jid, { webp, isAnimated: animated, audio, seconds, quoted, logger: log });
  log.info(`selesai | total ${elapsed()}`);
}

function refundToken(ctx) {
  if (ctx.user) ctx.economy.refundTokens(ctx.user, ctx.command.tokenCost);
}
