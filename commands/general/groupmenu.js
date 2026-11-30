import { buildSubmenu } from '../../src/core/menuBuilder.js';

export default {
  name: 'groupmenu',
  aliases: ['menugrup'],
  description: 'Menu manajemen grup',
  tokenCost: 0,
  requireRegister: false,
  cooldown: 3,

  execute(ctx) {
    return ctx.reply(buildSubmenu(ctx, 'admin', { title: 'MENU GRUP', icon: '🛡️' }));
  }
};
