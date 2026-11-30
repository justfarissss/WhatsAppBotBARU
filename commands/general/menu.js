import { buildMenuText, CATEGORY_ICONS, CATEGORY_TITLES } from '../../src/utils/presentation.js';

export default {
  name: 'menu',
  aliases: ['help', 'bantuan', 'm'],
  description: 'Tampilkan daftar command',
  tokenCost: 0,
  requireRegister: false,
  cooldown: 3,

  execute(ctx) {
    const visible = ctx.registry
      .all()
      .filter((command) => ctx.isOwner || (!command.ownerOnly && command.category !== 'owner'));
    const groups = new Map();

    for (const command of visible) {
      if (!groups.has(command.category)) groups.set(command.category, []);
      groups.get(command.category).push(command);
    }

    const order = ['general', 'economy', 'games', 'sticker', 'download', 'admin', 'owner'];
    const categories = [
      ...order.filter((category) => groups.has(category)),
      ...[...groups.keys()].filter((category) => !order.includes(category))
    ];

    const sections = categories.map((category) => ({
      title: CATEGORY_TITLES[category] || `MENU ${category.toUpperCase()}`,
      icon: CATEGORY_ICONS[category] || '✪',
      commands: groups.get(category).sort((a, b) => a.name.localeCompare(b.name))
    }));

    const text = buildMenuText({ sections, prefix: ctx.config.prefix, isOwner: ctx.isOwner });
    return ctx.reply(text);
  }
};
