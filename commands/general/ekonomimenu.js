import { buildSubmenu } from '../../src/core/menuBuilder.js';

export default {
  name: 'ekonomimenu',
  aliases: ['menuekonomi', 'coinmenu'],
  description: 'Menu ekonomi & token',
  tokenCost: 0,
  requireRegister: false,
  cooldown: 3,

  execute(ctx) {
    return ctx.reply(buildSubmenu(ctx, 'economy'));
  }
};
