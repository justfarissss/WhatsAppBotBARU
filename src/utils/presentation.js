export const BRAND = 'KM STUDIO';
export const CREATOR = 'Faris';
export const CREATOR_WA = '6285179700030';

export const CATEGORY_ICONS = {
  general: '🤖',
  economy: '💰',
  games: '🎮',
  sticker: '🎨',
  download: '⬇️',
  admin: '🛡️',
  owner: '👑'
};

export const CATEGORY_TITLES = {
  general: 'MENU UMUM',
  economy: 'MENU EKONOMI',
  games: 'MENU GAME',
  sticker: 'MENU STICKER',
  download: 'MENU DOWNLOAD',
  admin: 'MENU ADMIN GRUP',
  owner: 'MENU OWNER'
};

export function commandIcon(command) {
  return command?.icon || CATEGORY_ICONS[command?.category] || '✪';
}

export function commandTitle(command) {
  return command?.title || String(command?.name || 'KM Studio').toUpperCase();
}

// Membungkus balasan teks menjadi box rapi. Idempotent: tidak membungkus dua kali.
export function styleText(text, command, { brand = BRAND } = {}) {
  const raw = String(text ?? '').trim();
  if (!raw || raw.startsWith('╔')) return raw;

  const icon = commandIcon(command);
  const title = commandTitle(command);
  const body = raw
    .split('\n')
    .map((line) => line.replace(/\s+$/, ''))
    .map((line) => (line === '' ? '║' : `╠➥ ${line}`))
    .join('\n');

  return `╔══${icon}〘 ${title} 〙${icon}══\n║\n${body}\n║\n╚═〘 ${brand} 〙`;
}

export function section(title, lines, icon = '✪') {
  return [
    `╠══${icon}〘 ${title} 〙${icon}══`,
    '║',
    ...lines.map((line) => `╠➥ ${line}`),
    '║'
  ].join('\n');
}

export function buildMenuText({ sections, prefix, compact = true } = {}) {
  const header = compact
    ? [
        `╔══✪〘 ${BRAND} 〙✪══`,
        '║',
        `╠➥ Creator: ${CREATOR} • wa.me/${CREATOR_WA}`,
        `╠➥ Prefix: *${prefix}*`,
        '╠➥ Token 1: game/download/sticker',
        '║'
      ]
    : [
        `╔══✪〘 ${BRAND} 〙✪══`,
        '║',
        `╠➥ 🤖 *${BRAND}* — WhatsApp Bot`,
        `╠➥ CREATOR : ${CREATOR}`,
        `╠➥ wa.me/${CREATOR_WA}`,
        `╠➥ Prefix: *${prefix}*`,
        '║'
      ];

  const body = sections.flatMap(({ title, commands, icon }) => {
    const lines = commands.map((command) => {
      if (compact) return `*${prefix}${command.name}*`;
      const usage = command.usage ? ` ${command.usage}` : '';
      const description = command.description ? ` — ${command.description}` : '';
      return `*${prefix}${command.name}${usage}*${description}`;
    });
    return section(title, lines, icon).split('\n');
  });

  return [...header, ...body, `╚═〘 ${BRAND} 〙`].join('\n');
}
