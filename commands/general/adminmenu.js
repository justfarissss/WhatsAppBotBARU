import { buildSubmenu } from '../../src/core/menuBuilder.js';

export default {
  name: 'adminmenu',
  aliases: ['menuadmin'],
  description: 'Menu admin grup',
  tokenCost: 0,
  requireRegister: false,
  cooldown: 3,

  execute(ctx) {
    return ctx.reply(buildSubmenu(ctx, 'admin'));
  }
};
