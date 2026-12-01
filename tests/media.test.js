import assert from 'node:assert/strict';
import { test } from 'node:test';
import { config } from '../src/config.js';
import { UserError } from '../src/core/errors.js';
import { runProcess, withTempDir } from '../src/services/exec.js';
import { addStickerMetadata, imageToWebp, videoToWebp, visualToSticker, webpToPng } from '../src/services/sticker.js';
import { toOpusOgg } from '../src/services/soundSticker.js';
import path from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';

async function ffmpegAvailable() {
  try {
    await runProcess(config.tools.ffmpeg, ['-version']);
    return true;
  } catch {
    return false;
  }
}

async function makeFixtures(dir) {
  const ff = (args) => runProcess(config.tools.ffmpeg, ['-hide_banner', '-nostdin', '-y', ...args]);
  const png = path.join(dir, 'source.png');
  const mp4 = path.join(dir, 'source.mp4');
  const silent = path.join(dir, 'silent.mp4');
  await ff(['-f', 'lavfi', '-i', 'color=c=red:s=320x200', '-frames:v', '1', png]);
  await ff(['-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=10:duration=2', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', mp4]);
  await ff(['-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=10:duration=2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', silent]);
  return {
    png: await readFile(png),
    mp4: await readFile(mp4),
    silent: await readFile(silent)
  };
}

const isWebp = (buffer) => buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP';

test('konversi media ke sticker (gambar, video, metadata, audio opus)', async (t) => {
  if (!(await ffmpegAvailable())) {
    t.skip('ffmpeg tidak ditemukan di PATH');
    return;
  }

  await withTempDir(async (dir) => {
    const fixtures = await makeFixtures(dir);

    const staticWebp = await imageToWebp(fixtures.png);
    assert.ok(isWebp(staticWebp), 'gambar harus jadi WebP');

    const cropped = await imageToWebp(fixtures.png, { crop: true });
    assert.ok(isWebp(cropped), 'mode crop harus jadi WebP');

    const animated = await videoToWebp(fixtures.mp4);
    assert.ok(isWebp(animated), 'video harus jadi WebP animasi');
    assert.ok(animated.length <= 500 * 1024, `ukuran sticker animasi terlalu besar: ${animated.length}`);
    assert.ok(animated.includes(Buffer.from('ANIM')), 'chunk ANIM harus ada untuk sticker animasi');

    const withMeta = await addStickerMetadata(staticWebp);
    assert.ok(withMeta.includes(Buffer.from('EXIF')), 'metadata EXIF harus ditambahkan');
    assert.ok(withMeta.includes(Buffer.from(config.sticker.pack)), 'nama pack harus ada di metadata');

    const png = await webpToPng(staticWebp);
    assert.equal(png.subarray(1, 4).toString(), 'PNG');

    const audio = await toOpusOgg(fixtures.mp4, 1);
    assert.equal(audio.buffer.subarray(0, 4).toString(), 'OggS');
    assert.ok(audio.seconds >= 1 && audio.seconds <= 1, `durasi harus dibatasi 1 detik, dapat ${audio.seconds}`);
  });
});

test('audio sticker tidak dipotong: durasi penuh dipertahankan', async (t) => {
  if (!(await ffmpegAvailable())) {
    t.skip('ffmpeg tidak ditemukan di PATH');
    return;
  }

  await withTempDir(async (dir) => {
    const source = path.join(dir, 'long.mp3');
    await runProcess(config.tools.ffmpeg, [
      '-hide_banner', '-nostdin', '-y',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=62',
      '-c:a', 'libmp3lame', source
    ]);
    const result = await toOpusOgg(await readFile(source));
    assert.ok(result.seconds >= 62, `durasi harus penuh, dapat ${result.seconds} detik`);
    assert.ok(result.buffer.length < 900 * 1024, `ukuran: ${result.buffer.length}`);
    assert.equal(result.buffer.subarray(0, 4).toString(), 'OggS');
  });
});

test('audio panjang tetap penuh: bitrate turun, durasi tidak dipotong', async (t) => {
  if (!(await ffmpegAvailable())) {
    t.skip('ffmpeg tidak ditemukan di PATH');
    return;
  }

  await withTempDir(async (dir) => {
    const source = path.join(dir, 'five-minutes.mp3');
    await runProcess(config.tools.ffmpeg, [
      '-hide_banner', '-nostdin', '-y',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=300',
      '-c:a', 'libmp3lame', source
    ]);
    const result = await toOpusOgg(await readFile(source));
    assert.ok(result.seconds >= 300, `durasi 5 menit harus utuh, dapat ${result.seconds} detik`);
    assert.ok(result.buffer.length < 900 * 1024, `audio harus tetap di bawah batas WhatsApp, ukuran: ${result.buffer.length}`);
    assert.equal(result.buffer.subarray(0, 4).toString(), 'OggS');
  });
});

test('sticker suara mempertahankan durasi video penuh', async (t) => {
  if (!(await ffmpegAvailable())) {
    t.skip('ffmpeg tidak ditemukan di PATH');
    return;
  }

  await withTempDir(async (dir) => {
    const source = path.join(dir, 'six-seconds.mp4');
    const output = path.join(dir, 'six-seconds.webp');
    await runProcess(config.tools.ffmpeg, [
      '-hide_banner', '-nostdin', '-y',
      '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=10:duration=6',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=6',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', source
    ]);

    const webp = await visualToSticker(
      await readFile(source),
      { animated: true, kind: 'video' },
      { fullDuration: true }
    );
    await writeFile(output, webp);

    const probe = await runProcess('ffprobe', [
      '-v', 'error', '-count_frames',
      '-show_entries', 'stream=nb_read_frames,avg_frame_rate',
      '-of', 'json', output
    ]);
    const stream = JSON.parse(probe.stdout).streams?.[0];
    const [numerator, denominator] = String(stream?.avg_frame_rate || '0/1').split('/').map(Number);
    const seconds = Number(stream?.nb_read_frames || 0) / (numerator / denominator);

    assert.ok(seconds >= 5.5, `durasi video harus utuh, dapat ${seconds} detik`);
    assert.ok(webp.length <= 1000 * 1024, `ukuran sticker harus di bawah batas WhatsApp, dapat ${webp.length}`);
    assert.equal(webp.subarray(0, 4).toString(), 'RIFF');
  });
});

test('video tanpa audio ditolak dengan pesan yang jelas', async (t) => {
  if (!(await ffmpegAvailable())) {
    t.skip('ffmpeg tidak ditemukan di PATH');
    return;
  }

  await withTempDir(async (dir) => {
    const fixtures = await makeFixtures(dir);
    await assert.rejects(
      () => toOpusOgg(fixtures.silent, 5),
      (error) => error instanceof UserError && /tidak punya audio/.test(error.message)
    );
  });
});
