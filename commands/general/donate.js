import { readFile } from 'node:fs/promises';
import path from 'node:path';

export default {
  name: 'donate',
  aliases: ['donasi', 'qris', 'traktir'],
  description: 'Kirim QRIS untuk donasi KM Studio',
  tokenCost: 0,
  requireRegister: false,
  cooldown: 5,

  async execute(ctx) {
    const qrisPath = path.join(ctx.config.root, 'assets', 'qris.png');
    const qris = await readFile(qrisPath);

    await ctx.send(
      {
        image: qris,
        caption:
          `☕ *DONASI KM STUDIO*\n` +
          `Scan QRIS di atas untuk traktir bot.\n` +
          `Makasih ya, bantuan kamu bikin KM Studio tetap hidup 🙏`
      },
      { quoted: ctx.msg }
    );
  }
};
