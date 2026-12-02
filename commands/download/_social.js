import { UserError } from '../../src/core/errors.js';
import { downloadSocial } from '../../src/services/downloader.js';

export async function socialDownload(ctx, platform, examples) {
  const url = ctx.argText;
  if (!url) throw new UserError(`Kirim link ${platform}. Contoh: ${ctx.config.prefix}${examples}`);

  await ctx.reply(`⏳ Mengunduh ${platform}, mohon tunggu...`);
  const { items } = await downloadSocial(url);

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    const caption = items.length > 1
      ? `${platform} — ${index + 1}/${items.length}`
      : undefined;
    await ctx.send(
      item.kind === 'image'
        ? { image: item.buffer, mimetype: item.mimetype, caption }
        : { video: item.buffer, mimetype: item.mimetype, caption },
      { quoted: index === 0 ? ctx.msg : undefined }
    );
  }
}
