import { buildMenuText, CATEGORY_ICONS, CATEGORY_TITLES } from '../utils/presentation.js';

export function buildSubmenu(ctx, category, { title, icon, exclude = [] } = {}) {
  const categories = Array.isArray(category) ? category : [category];
  const commands = ctx.registry
    .all()
    .filter((command) => categories.includes(command.category))
    .filter((command) => command.name === 'menu' || !command.name.endsWith('menu'))
    .filter((command) => ctx.isOwner || (!command.ownerOnly && command.category !== 'owner'))
    .filter((command) => !exclude.includes(command.name))
    .sort((a, b) => a.name.localeCompare(b.name));

  const sectionTitle = title || categories.map((item) => CATEGORY_TITLES[item] || item.toUpperCase()).join(' + ');
  const sectionIcon = icon || (categories.length === 1 ? CATEGORY_ICONS[categories[0]] || '✪' : '✪');

  return buildMenuText({
    sections: [{ title: sectionTitle, icon: sectionIcon, commands }],
    prefix: ctx.config.prefix,
    isOwner: ctx.isOwner,
    uptime: (Date.now() - ctx.app.startedAt) / 1000
  });
}
