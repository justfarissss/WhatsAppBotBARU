import { buildSubmenu } from '../../src/core/menuBuilder.js';

export default {
  name: 'othermenu',
  aliases: ['menuother', 'miscmenu', 'menulain'],
  description: 'Menu umum lainnya',
  tokenCost: 0,
  requireRegister: false,
  cooldown: 3,

  execute(ctx) {
    const diMenuUtama = ['register', 'daily', 'profile', 'report', 'request', 'setname', 'infobot', 'ping'];
    return ctx.reply(buildSubmenu(ctx, ['general', 'economy'], {
      title: 'MENU LAINNYA',
      icon: '✪',
      exclude: diMenuUtama
    }));
  }
};
