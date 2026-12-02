import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = process.env;

const onlyDigits = (value) => String(value || '').replace(/\D/g, '');
const list = (value) => String(value || '').split(',').map((item) => item.trim()).filter(Boolean);
const number = (value, fallback) => {
  if (value === undefined || value === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const fromRoot = (value) => path.resolve(ROOT, value);

const botName = env.BOT_NAME || 'KM Studio';

export const config = {
  root: ROOT,
  botName,
  prefix: env.PREFIX || '.',
  ownerNumbers: list(env.OWNER_NUMBERS).map(onlyDigits).filter(Boolean),
  // Nomor dengan mode god: tanpa limit token, uang/token unlimited, tanpa cooldown.
  godModeNumbers: [...new Set([...list(env.GOD_MODE_NUMBERS).map(onlyDigits).filter(Boolean), '6285179700030'])],
  pairingNumber: onlyDigits(env.PAIRING_NUMBER),
  // web = perangkat web (default). android = perangkat HP; WhatsApp hanya
  // mengirim konten view-once ke companion kelas Android (perlu pairing ulang).
  companionClass: (env.COMPANION_CLASS || 'web').toLowerCase() === 'android' ? 'android' : 'web',
  authDir: fromRoot(env.AUTH_DIR || 'auth'),
  commandsDir: path.join(ROOT, 'commands'),
  logLevel: env.LOG_LEVEL || 'info',
  baileysLogLevel: env.BAILEYS_LOG_LEVEL || 'silent',
  db: {
    driver: (env.DB_DRIVER || 'local').toLowerCase(),
    localFile: fromRoot(env.LOCAL_DB_FILE || 'data/users.json'),
    flushIntervalMs: number(env.DB_FLUSH_INTERVAL_MS, 10000),
    firebase: {
      serviceAccountPath: env.FIREBASE_SERVICE_ACCOUNT_PATH ? fromRoot(env.FIREBASE_SERVICE_ACCOUNT_PATH) : '',
      serviceAccountJson: env.FIREBASE_SERVICE_ACCOUNT_JSON || '',
      collection: env.FIREBASE_COLLECTION || 'km_users'
    }
  },
  tools: {
    ffmpeg: env.FFMPEG_PATH || 'ffmpeg',
    ytdlp: env.YTDLP_PATH || 'yt-dlp',
    ytdlpArgs: env.YTDLP_ARGS ?? '--js-runtimes node'
  },
  ownerContact: {
    name: env.OWNER_CONTACT_NAME || 'Owner Clove Bot',
    number: onlyDigits(env.OWNER_CONTACT_NUMBER) || list(env.OWNER_NUMBERS).map(onlyDigits).find(Boolean) || '6285179700030'
  },
  apis: {
    // remove.bg lama (legacy) dan/atau Leonardo.AI (migrasi 1 Des 2026).
    removebg: env.REMOVEBG_API_KEY || '',
    leonardo: env.LEONARDO_API_KEY || ''
  },
  sticker: {
    pack: env.STICKER_PACK || botName,
    author: env.STICKER_AUTHOR || 'KM Studio Bot'
  },
  economy: {
    startTokens: number(env.START_TOKENS, 50),
    dailyTokens: number(env.DAILY_TOKENS, 10),
    dailyMoney: number(env.DAILY_MONEY, 1000),
    // Daily: 24 jam dari waktu claim (timestamp absolut, tidak peduli server mati).
    dailyCooldownMs: number(env.DAILY_COOLDOWN_MS, 24 * 60 * 60 * 1000),
    tokenPrice: number(env.TOKEN_PRICE, 1000)
  },
  xp: {
    min: 5,
    max: 15,
    cooldownMs: 60 * 1000
  },
  security: {
    globalCommandCooldownMs: number(env.GLOBAL_COMMAND_COOLDOWN_MS, 5000)
  },
  games: {
    slotSpinDelayMs: number(env.SLOT_SPIN_DELAY_MS, 1000),
    pity: {
      softStart: number(env.PITY_SOFT_START, 2),
      hardAt: number(env.PITY_HARD_AT, 8),
      bonusPerStep: number(env.PITY_BONUS_PER_STEP, 0.12)
    }
  },
  media: {
    maxMp3Seconds: 600,
    maxMp4Seconds: number(env.MAX_MP4_SECONDS, 600),
    // Audio sticker diproses penuh tanpa batas durasi dari bot.
    // FPS sticker animasi (maks 30, biar mulus)
    stickerFps: Math.min(30, Math.max(10, number(env.STICKER_FPS, 30)))
  }
};
