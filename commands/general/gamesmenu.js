import { buildSubmenu } from '../../src/core/menuBuilder.js';

export default {
  name: 'gamesmenu',
  aliases: ['menugame', 'gamemenu'],
  description: 'Menu game',
  tokenCost: 0,
  requireRegister: false,
  cooldown: 3,

  execute(ctx) {
    return ctx.reply(buildSubmenu(ctx, 'games'));
  }
};
