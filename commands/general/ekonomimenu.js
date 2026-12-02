import { buildSubmenu } from '../../src/core/menuBuilder.js';

export default {
  name: 'economymenu',
  aliases: ['menuekonomi', 'coinmenu', 'ekonomimenu'],
  description: 'Menu ekonomi & token',
  tokenCost: 0,
  requireRegister: false,
  cooldown: 3,

  execute(ctx) {
    return ctx.reply(buildSubmenu(ctx, 'economy'));
  }
};
