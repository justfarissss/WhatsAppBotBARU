import { UserError } from '../../src/core/errors.js';
import { downloadSocial } from '../../src/services/downloader.js';

export async function socialDownload(ctx, platform, examples) {
  const url = ctx.argText;
  if (!url) throw new UserError(`Kirim link ${platform}. Contoh: ${ctx.config.prefix}${examples}`);

  await ctx.reply(`⏳ Mengunduh ${platform}, mohon tunggu...`);
  const { buffer, mimetype } = await downloadSocial(url);
  const isImage = mimetype.startsWith('image/');
  await ctx.send(
    isImage ? { image: buffer, mimetype } : { video: buffer, mimetype },
    { quoted: ctx.msg }
  );
}
