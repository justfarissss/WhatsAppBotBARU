import { buildSubmenu } from '../../src/core/menuBuilder.js';

export default {
  name: 'ownermenu',
  aliases: ['menuowner', 'owner'],
  description: 'Menu khusus owner',
  ownerOnly: true,
  tokenCost: 0,
  requireRegister: false,
  cooldown: 3,

  execute(ctx) {
    return ctx.reply(buildSubmenu(ctx, 'owner'));
  }
};
