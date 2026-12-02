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
  if (!response.ok) throw new Error(`soclip HTTP ${response.status}`);
  const json = await response.json();
  const medias = json?.data?.medias || [];
  const media = medias.find((item) => item.type === 'video' && item.quality === 'hd') ||
    medias.find((item) => item.type === 'video') ||
    medias.find((item) => item.type === 'image') ||
    medias[0];
  if (!media?.url) throw new Error('soclip tidak mengembalikan media');

  const file = await fetch(media.url, { redirect: 'follow', signal: AbortSignal.timeout(120000) });
  if (!file.ok) throw new Error(`gagal unduh hasil soclip (${file.status})`);
  const buffer = Buffer.from(await file.arrayBuffer());
  const ext = String(media.ext || 'mp4').toLowerCase();
  const mimetype = ['.jpg', '.jpeg'].includes(ext) || ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg'
    : ext === 'png' ? 'image/png'
    : ext === 'webp' ? 'image/webp'
    : 'video/mp4';
  return { buffer, mimetype, ext };
}

// Download media dari platform sosial (TikTok / Instagram / Facebook).
export async function downloadSocial(url) {
  if (!/^https?:\/\//i.test(url)) {
    throw new UserError('Kirim link TikTok / Instagram / Facebook yang valid.');
  }

  if (config.soclipKey) {
    try {
      return await soclipResolve(url);
    } catch (error) {
      // fallback ke yt-dlp di bawah
    }
  }

  return withTempDir(async (dir) => {
    const args = [
      '--no-playlist', '--no-warnings', '--no-progress',
      '-f', 'best[ext=mp4]/best',
      '--merge-output-format', 'mp4',
      '--max-filesize', '100M',
      '--trim-filenames', '120',
      '-o', path.join(dir, '%(id)s.%(ext)s'),
      ...splitArgs(config.tools.ytdlpArgs),
      url
    ];

    let result;
    try {
      result = await runProcess(config.tools.ytdlp, args, { timeoutMs: 600000 });
    } catch (error) {
      const log = `${error.stdout || ''}\n${error.stderr || ''}`;
      if (/Unsupported URL|not available|private|login required/i.test(log)) {
        throw new UserError('Link tidak bisa diunduh (mungkin private / butuh login).');
      }
      const detail = log.split('\n').filter(Boolean).slice(-3).join(' | ');
      throw new UserError(`Gagal mengunduh media. ${detail ? `Detail: ${detail}` : 'Coba link lain.'}`.trim(), { cause: error });
    }
    const files = await readdir(dir);
    const file = files.find((name) => /\.(mp4|jpg|jpeg|png|webp)$/i.test(name));
    if (!file) throw new UserError('Media tidak ditemukan setelah diunduh.');
    const ext = path.extname(file).toLowerCase();
    const mimetype = ['.jpg', '.jpeg'].includes(ext) ? 'image/jpeg'
      : ext === '.png' ? 'image/png'
      : ext === '.webp' ? 'image/webp'
      : 'video/mp4';
    return { buffer: await readFile(path.join(dir, file)), mimetype, ext };
  });
}

function splitArgs(value) {
  const parts = String(value || '').match(/(?:[^\s"]+|"[^"]*")+/g) || [];
  return parts.map((part) => part.replace(/^"|"$/g, ''));
}
