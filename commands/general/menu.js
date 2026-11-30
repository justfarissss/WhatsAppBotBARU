import { buildMenuText } from '../../src/utils/presentation.js';

export default {
  name: 'menu',
  aliases: ['help', 'bantuan', 'm'],
  description: 'Tampilkan daftar command',
  tokenCost: 0,
  requireRegister: false,
  cooldown: 3,

  execute(ctx) {
    const commands = ctx.registry.all().filter((command) => ctx.isOwner || !command.ownerOnly);

    const start = commands.filter((command) => ['daftar', 'daily', 'profil'].includes(command.name));
    const menus = commands
      .filter((command) => command.name === 'menu' || command.name.endsWith('menu'))
      .sort((a, b) => a.name.localeCompare(b.name));

    const text = buildMenuText({
      sections: [
        { title: 'MULAI', icon: '🚀', commands: start },
        { title: 'DAFTAR MENU', icon: '📜', commands: menus }
      ],
      prefix: ctx.config.prefix,
      compact: true
    });

    return ctx.reply(text);
  }
};
