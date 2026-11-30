import { buildSubmenu } from '../../src/core/menuBuilder.js';

export default {
  name: 'downloadmenu',
  aliases: ['menudownload'],
  description: 'Menu download',
  tokenCost: 0,
  requireRegister: false,
  cooldown: 3,

  execute(ctx) {
    return ctx.reply(buildSubmenu(ctx, 'download'));
  }
};
