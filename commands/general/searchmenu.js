import { buildSubmenu } from '../../src/core/menuBuilder.js';

export default {
  name: 'searchmenu',
  aliases: ['menusearch', 'searchhelp'],
  description: 'Menu pencarian',
  tokenCost: 0,
  requireRegister: false,
  cooldown: 3,

  execute(ctx) {
    return ctx.reply(buildSubmenu(ctx, 'search'));
  }
};
