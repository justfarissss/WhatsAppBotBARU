import { UserError } from '../../src/core/errors.js';
import { describeMedia } from '../../src/core/messages.js';
import { downloadMedia, findVisual } from '../../src/services/media.js';
import { sendSoundSticker, toOpusOgg } from '../../src/services/soundSticker.js';
import { visualToSticker } from '../../src/services/sticker.js';

const WAIT_SECONDS = 60;

export default {
  name: 'stickeraudio',
  aliases: ['saudio', 'soundsticker'],
  description: 'Buat sticker dengan suara (audio full, tanpa potong durasi)',
  usage: '(gambar/video/sticker + audio)',
  tokenCost: 1,
  cooldown: 15,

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
  await ctx.reply('⏳ Sticker suara sedang diproses...');
  const animated = Boolean(visual.info.animated);
  const [visualBuffer, audioBuffer] = await Promise.all([
    downloadMedia(ctx.app, visual.source),
    downloadMedia(ctx.app, audioSource)
  ]);

  // Video dipertahankan sepanjang aslinya; FPS/kualitas turun agar tetap muat.
  const webp = await visualToSticker(visualBuffer, visual.info, { fullDuration: true });
  // Tanpa batas durasi: seluruh audio yang dikirim user diproses.
  const { buffer: audio, seconds } = await toOpusOgg(audioBuffer);

  await sendSoundSticker(ctx.app, ctx.jid, { webp, isAnimated: animated, audio, seconds, quoted });
}

function refundToken(ctx) {
  if (ctx.user) ctx.economy.refundTokens(ctx.user, ctx.command.tokenCost);
}
