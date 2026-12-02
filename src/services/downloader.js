import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { UserError } from '../core/errors.js';
import { runProcess, withTempDir } from './exec.js';

export async function downloadAudio(query) {
  const target = /^https?:\/\//i.test(query) ? query : `ytsearch1:${query}`;
  const maxMinutes = Math.round(config.media.maxMp3Seconds / 60);

  return withTempDir(async (dir) => {
    const args = [
      '--no-playlist', '--no-warnings', '--no-progress',
      '-x', '--audio-format', 'mp3', '--audio-quality', '128K',
      '--max-filesize', '25M',
      '--match-filters', `duration<=${config.media.maxMp3Seconds}`,
      '--trim-filenames', '120',
      '-o', path.join(dir, '%(title)s [%(id)s].%(ext)s'),
      ...splitArgs(config.tools.ytdlpArgs),
      target
    ];

    let result;
    try {
      result = await runProcess(config.tools.ytdlp, args, { timeoutMs: 300000 });
    } catch (error) {
      const log = `${error.stdout || ''}\n${error.stderr || ''}`;
      if (/does not pass filter/i.test(log)) {
        throw new UserError(`Durasi audio terlalu panjang (maksimal ${maxMinutes} menit).`);
      }
      if (/No video results|Unsupported URL|Video unavailable|not available/i.test(log)) {
        throw new UserError('Audio tidak ditemukan. Coba link atau judul lain.');
      }
      throw new UserError('Gagal mengunduh audio. Coba lagi nanti atau pakai link lain.', { cause: error });
    }

    const file = (await readdir(dir)).find((name) => name.endsWith('.mp3'));
    if (!file) {
      if (/does not pass filter/i.test(`${result.stdout}\n${result.stderr}`)) {
        throw new UserError(`Durasi audio terlalu panjang (maksimal ${maxMinutes} menit).`);
      }
      throw new UserError('File audio tidak ditemukan setelah diunduh.');
    }

    const title = file.replace(/\s*\[[^\]]*\]\.mp3$/, '').trim() || 'audio';
    return { buffer: await readFile(path.join(dir, file)), title };
  });
}

export async function downloadVideo(query) {
  const target = /^https?:\/\//i.test(query) ? query : `ytsearch1:${query}`;
  const maxMinutes = Math.round(config.media.maxMp4Seconds / 60);

  return withTempDir(async (dir) => {
    const args = [
      '--no-playlist', '--no-warnings', '--no-progress',
      '-f', 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best',
      '--merge-output-format', 'mp4',
      '--max-filesize', '100M',
      '--match-filters', `duration<=${config.media.maxMp4Seconds}`,
      '--trim-filenames', '120',
      '-o', path.join(dir, '%(id)s.%(ext)s'),
      ...splitArgs(config.tools.ytdlpArgs),
      target
    ];

    let result;
    try {
      result = await runProcess(config.tools.ytdlp, args, { timeoutMs: 600000 });
    } catch (error) {
      const log = `${error.stdout || ''}\n${error.stderr || ''}`;
      if (/does not pass filter/i.test(log)) {
        throw new UserError(`Durasi video terlalu panjang (maksimal ${maxMinutes} menit).`);
      }
      if (/No video results|Unsupported URL|Video unavailable|not available/i.test(log)) {
        throw new UserError('Video tidak ditemukan. Coba link atau judul lain.');
      }
      throw new UserError('Gagal mengunduh video. Coba lagi nanti atau pakai link lain.', { cause: error });
    }

    const file = (await readdir(dir)).find((name) => name.endsWith('.mp4'));
    if (!file) {
      if (/does not pass filter/i.test(`${result.stdout}\n${result.stderr}`)) {
        throw new UserError(`Durasi video terlalu panjang (maksimal ${maxMinutes} menit).`);
      }
      throw new UserError('File video tidak ditemukan setelah diunduh.');
    }

    return { buffer: await readFile(path.join(dir, file)) };
  });
}

// Resolver lewat soclip.dev (API) — lebih stabil untuk Instagram/Facebook.
async function soclipResolve(url) {
  const response = await fetch('https://api.soclip.dev/v1/media', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${config.soclipKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ url }),
    signal: AbortSignal.timeout(60000)
  });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    let reason = body.trim();
    try {
      const parsed = JSON.parse(body);
      reason = parsed?.error || parsed?.message || parsed?.detail || reason;
    } catch {
      // body bukan JSON
    }
    throw new Error(`soclip HTTP ${response.status}${reason ? `: ${String(reason).slice(0, 240)}` : ''}`);
  }
  const json = await response.json();
  let medias = json?.data?.medias || [];

  // Carousel Instagram: kirim semua slide (foto DAN video), bukan cuma satu.
  // Kalau ada beberapa kualitas video per slide, pilih HD saja supaya tidak dobel.
  const videos = medias.filter((item) => item.type === 'video');
  const hdVideos = videos.filter((item) => item.quality === 'hd');
  const images = medias.filter((item) => item.type === 'image' || item.type === 'photo');
  medias = [
    ...(hdVideos.length ? hdVideos : videos.slice(0, 1)),
    ...images
  ];
  if (!medias.length) medias = json?.data?.medias || [];
  if (!medias.length) throw new Error('soclip tidak mengembalikan media');

  const items = [];
  for (const media of medias.slice(0, 20)) {
    if (!media?.url) continue;
    try {
      const file = await fetch(media.url, { redirect: 'follow', signal: AbortSignal.timeout(120000) });
      if (!file.ok) continue;
      const buffer = Buffer.from(await file.arrayBuffer());
      const ext = String(media.ext || 'mp4').toLowerCase().replace('.', '');
      const mimetype = ['jpg', 'jpeg'].includes(ext) ? 'image/jpeg'
        : ext === 'png' ? 'image/png'
        : ext === 'webp' ? 'image/webp'
        : 'video/mp4';
      items.push({ buffer, mimetype, ext, kind: mimetype.startsWith('image/') ? 'image' : 'video' });
    } catch {
      // slide yang gagal dilewati, sisanya tetap dikirim
    }
  }
  if (!items.length) throw new Error('semua slide gagal diunduh');
  return { items, title: json?.data?.title || '' };
}

// Download media dari platform sosial (TikTok / Instagram / Facebook).
// Instagram/Facebook tidak lagi memakai yt-dlp: yt-dlp sering menemukan
// "No video formats found" karena kontennya foto/carousel atau butuh login.
export async function downloadSocial(url) {
  if (!/^https?:\/\//i.test(url)) {
    throw new UserError('Kirim link TikTok / Instagram / Facebook yang valid.');
  }

  if (!config.soclipKey) {
    throw new UserError(
      'Download Instagram/Facebook butuh SOCLIP_API_KEY. ' +
      'Daftar gratis di https://soclip.dev (login GitHub), copy key dari Dashboard, ' +
      'lalu isi SOCLIP_API_KEY=sc_live_... di .env dan restart bot.'
    );
  }

  let lastError = '';
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await soclipResolve(url);
    } catch (error) {
      lastError = error.message || String(error);
    }
  }
  if (/facebook|fb\.watch/i.test(url)) {
    throw new UserError(
      `Gagal mengunduh Facebook (${lastError}). soclip hanya mendukung Reel/video publik: ` +
      'facebook.com/reel/…, link watch, fb.watch, atau link share dari aplikasi. ' +
      'Video private, grup, atau yang dibatasi wilayah tidak bisa diunduh.'
    );
  }
  throw new UserError(`Gagal mengunduh media (${lastError}). Cek SOCLIP_API_KEY / kuota, atau coba link lain.`);
}

function splitArgs(value) {
  const parts = String(value || '').match(/(?:[^\s"]+|"[^"]*")+/g) || [];
  return parts.map((part) => part.replace(/^"|"$/g, ''));
}
