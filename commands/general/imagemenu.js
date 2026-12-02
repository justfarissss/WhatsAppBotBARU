import { buildSubmenu } from '../../src/core/menuBuilder.js';

export default {
  name: 'imagemenu',
  aliases: ['menugambar', 'imagehelp'],
  description: 'Menu image / gambar',
  tokenCost: 0,
  requireRegister: false,
  cooldown: 3,

  execute(ctx) {
    return ctx.reply(buildSubmenu(ctx, 'image'));
  }
};
