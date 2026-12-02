import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  fetchLatestWaWebVersion,
  jidNormalizedUser,
  makeCacheableSignalKeyStore,
  useMultiFileAuthState
} from '@whiskeysockets/baileys';
import qrcode from 'qrcode-terminal';
import { handleMessage } from './core/handler.js';
import { startHotReload } from './core/watcher.js';
import { installSoundStickerEncoder } from './services/soundSticker.js';

const RECONNECT_DELAY_MS = 3000;

export async function startBot(app) {
  const { config, logger } = app;
  let stopping = false;
  let reconnectScheduled = false;
  let currentSaveCreds = null;
  let hotReloader = null;
  const pendingWrites = new Set();

  installSoundStickerEncoder();
  hotReloader = startHotReload(app);
  logger.info(`Resolver sosial: ${config.soclipKey ? 'soclip aktif' : 'soclip TIDAK aktif (SOCLIP_API_KEY kosong / belum dibaca container)'}`);

  async function connect() {
    const { state, saveCreds } = await useMultiFileAuthState(config.authDir);

    // WhatsApp Web menolak versi lama dengan 405 (Method Not Allowed).
    // fetchLatestWaWebVersion mengambil versi WA Web terbaru dari sw.js.
    let version;
    try {
      ({ version } = await fetchLatestWaWebVersion());
      logger.info(`Memakai WA Web version: ${version.join('.')}`);
    } catch (error) {
      logger.warn('Gagal mengambil WA Web version terbaru, coba Baileys version:', error.message);
      try {
        ({ version } = await fetchLatestBaileysVersion());
      } catch (fallbackError) {
        logger.warn('Gagal mengambil version, pakai default Baileys:', fallbackError.message);
      }
    }

    const sock = makeWASocket({
      ...(version ? { version } : {}),
      logger: app.baileysLogger,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, app.baileysLogger)
      },
      browser: config.companionClass === 'android' ? Browsers.android(config.botName) : Browsers.ubuntu(config.botName),
      markOnlineOnConnect: false,
      syncFullHistory: false,
      getMessage: async (key) => app.messages.get(key.id)
    });

    app.sock = sock;
    currentSaveCreds = saveCreds;

    const persistCreds = () => {
      const task = Promise.resolve(saveCreds())
        .catch((error) => logger.error('Gagal menyimpan sesi WhatsApp:', error.message));
      pendingWrites.add(task);
      task.finally(() => pendingWrites.delete(task));
    };
    sock.ev.on('creds.update', persistCreds);
    sock.ev.on('connection.update', (update) => onConnectionUpdate(sock, update));
    sock.ev.on('messages.upsert', ({ messages, type }) => {
      if (type !== 'notify') return;
      for (const msg of messages) {
        handleMessage(app, msg).catch((error) => logger.error('Gagal memproses pesan:', error));
      }
    });

    if (!state.creds.registered && config.pairingNumber) {
      setTimeout(() => {
        sock.requestPairingCode(config.pairingNumber)
          .then((code) => logger.info(`Kode pairing WhatsApp: ${code}`))
          .catch((error) => logger.error('Gagal membuat kode pairing:', error.message));
      }, 3000);
    }
  }

  function onConnectionUpdate(sock, { connection, lastDisconnect, qr }) {
    if (sock !== app.sock) return;

    if (qr) {
      logger.info('Scan QR berikut dari WhatsApp > Perangkat tertaut:');
      qrcode.generate(qr, { small: true });
    }

    if (connection === 'open') {
      logger.info(`Bot tersambung: ${sock.user?.name || config.botName} (${jidNormalizedUser(sock.user?.id)})`);
    }

    if (connection === 'close') {
      const statusCode = lastDisconnect?.error?.output?.statusCode;

      if (statusCode === DisconnectReason.loggedOut) {
        logger.error('Sesi WhatsApp sudah logout. Hapus folder auth lalu jalankan ulang untuk scan QR lagi.');
        shutdown(1);
        return;
      }
      if (statusCode === DisconnectReason.connectionReplaced) {
        logger.error('Sesi dipakai perangkat lain (connectionReplaced). Pastikan hanya satu instance bot yang berjalan.');
        shutdown(1);
        return;
      }

      logger.warn(`Koneksi terputus (kode ${statusCode ?? '-'}), menyambung ulang...`);
      scheduleReconnect();
    }
  }

  function scheduleReconnect() {
    if (stopping || reconnectScheduled) return;
    reconnectScheduled = true;
    setTimeout(() => {
      reconnectScheduled = false;
      connect().catch((error) => {
        logger.error('Gagal menyambung ulang:', error.message);
        scheduleReconnect();
      });
    }, RECONNECT_DELAY_MS);
  }

  async function shutdown(code = 0) {
    if (stopping) return;
    stopping = true;
    logger.info('Mematikan bot dan menyimpan sesi + database...');
    try {
      await hotReloader?.close();
    } catch {
      // watcher sudah tertutup
    }
    try {
      await app.sock?.end?.(undefined);
    } catch {
      // socket sudah tertutup
    }

    // Tunggu semua penulisan kredensial yang masih berjalan, lalu simpan state terakhir.
    await Promise.allSettled([...pendingWrites]);
    if (currentSaveCreds) {
      await currentSaveCreds().catch((error) => logger.error('Gagal menyimpan kredensial terakhir:', error.message));
    }

    await app.repo.stop().catch((error) => logger.error('Gagal menyimpan database saat shutdown:', error.message));
    logger.info('Selesai. Sesi tersimpan di folder auth/.');
    process.exit(code);
  }

  process.once('SIGINT', () => shutdown(0));
  process.once('SIGTERM', () => shutdown(0));

  await connect();
  return { shutdown };
}
