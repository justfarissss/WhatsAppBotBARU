export const BRAND = 'CLOVE BOT';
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
  general: 'B A S I C  I N F O',
  economy: 'E C O N O M Y',
  games: 'G A M E S',
  sticker: 'S T I C K E R',
  download: 'D O W N L O A D',
  admin: 'C O N T R O L L E R',
  owner: 'O W N E R'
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
  if (!raw || raw.startsWith('╔') || raw.startsWith('🦋')) return raw;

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

function formatDateID(date) {
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${days[date.getDay()]}, ${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

function formatTimeID(date) {
  return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }) + ' WIB';
}

function formatUptime(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

function commandBadge(command) {
  const badges = [];
  if (command?.tokenCost > 0) badges.push('💨');
  return badges.length ? ` ${badges.join(' ')}` : '';
}

export function buildMenuText({ sections = [], prefix, compact = true, uptime } = {}) {
  const now = new Date();
  const dateStr = formatDateID(now);
  const timeStr = formatTimeID(now);
  const uptimeStr = formatUptime(uptime ?? 0);

  const header = [
    '🦋 ━━━ ⦗ 𝐂𝐋𝐎𝐕𝐄 𝐒𝐘𝐒𝐓𝐄𝐌 ⦘ ━━━ 🦋',
    `_"Death is just a concept, right?"_`,
    '',
    `✧ Date   : ${dateStr}`,
    `✧ Time   : ${timeStr}`,
    `✧ Uptime : ${uptimeStr}`,
    '━━━━━━━━━━━━━━━━━━━━',
    ''
  ];

  const body = [];
  for (const { title, commands, icon } of sections) {
    const label = title ? title.toUpperCase() : '';
    body.push(`✦ ── *[ ${label} ]*`);
    for (const command of commands || []) {
      const usage = command.usage ? ` ${command.usage}` : '';
      const badge = commandBadge(command);
      body.push(`⋫ ${prefix}${command.name}${usage}${badge}`);
    }
    body.push('');
  }

  // Pad dengan zero-width space agar WhatsApp memunculkan "Baca selengkapnya"
  // dan menu tidak langsung terbuka penuh (collapse).
  // Zero-width padding (moderat) agar WhatsApp memunculkan "Baca selengkapnya"
  // sebelum daftar command. Jumlah disesuaikan agar tidak terlalu banyak baris kosong.
  // Pakai zero-width space dalam jumlah besar agar WhatsApp memunculkan
  // "Baca selengkapnya" sebelum daftar command.
  const collapse = '\u200b'.repeat(4000);
  return ([...header].join('\n').trim()) + '\n' + collapse + '\n' + ([...body].join('\n').trim());
}
