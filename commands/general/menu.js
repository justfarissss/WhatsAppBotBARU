const TITLES = {
  general: 'UMUM',
  economy: 'EKONOMI',
  games: 'GAME',
  sticker: 'STICKER',
  download: 'DOWNLOAD',
  admin: 'ADMIN GRUP',
  owner: 'OWNER BOT'
};

export default {
  name: 'menu',
  aliases: ['help', 'bantuan', 'm'],
  description: 'Tampilkan daftar command',
  tokenCost: 0,
  requireRegister: false,
  cooldown: 3,

  execute(ctx) {
    const { prefix, botName, economy } = ctx.config;
    const visible = ctx.registry.all().filter((command) => ctx.isOwner || command.category !== 'owner');

    const groups = new Map();
    for (const command of visible) {
      if (!groups.has(command.category)) groups.set(command.category, []);
      groups.get(command.category).push(command);
    }

    const order = Object.keys(TITLES);
    const categories = [
      ...order.filter((category) => groups.has(category)),
      ...[...groups.keys()].filter((category) => !order.includes(category))
    ];

    const lines = [
      `╭─〔 🤖 *${botName.toUpperCase()}* 〕`,
      `│ Prefix: *${prefix}*`,
      `│ Gratis: menu, daftar, daily, profil, admin, owner`,
      `│ 1 token: game, download, sticker`,
      `│ Daftar dulu: *${prefix}daftar* (dapat ${economy.startTokens} token)`,
      `│ Token harian: *${prefix}daily*`,
      '╰────────────'
    ];

    for (const category of categories) {
      lines.push('', `*${TITLES[category] || category.toUpperCase()}*`);
      const commands = groups.get(category).sort((a, b) => a.name.localeCompare(b.name));
      for (const command of commands) {
        const usage = command.usage ? ` ${command.usage}` : '';
        const note = command.description ? ` — ${command.description}` : '';
        lines.push(`• ${prefix}${command.name}${usage}${note}`);
      }
    }

    return ctx.reply(lines.join('\n'));
  }
};
