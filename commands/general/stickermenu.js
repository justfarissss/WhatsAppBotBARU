import { buildSubmenu } from '../../src/core/menuBuilder.js';

export default {
  name: 'stickermenu',
  aliases: ['menusticker'],
  description: 'Menu sticker',
  tokenCost: 0,
  requireRegister: false,
  cooldown: 3,

  execute(ctx) {
    return ctx.reply(buildSubmenu(ctx, 'sticker'));
  }
};
