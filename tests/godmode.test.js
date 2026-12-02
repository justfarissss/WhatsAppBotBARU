import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { config as baseConfig } from '../src/config.js';
import { createApp } from '../src/app.js';
import { handleMessage } from '../src/core/handler.js';
import { silentLogger } from './helpers.js';

const GOD = '6285179700030';
const GROUP = '120363000000000001@g.us';
const dm = (n) => `${n}@s.whatsapp.net`;

async function setup(t) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'kmtest-god-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const config = {
    ...baseConfig,
    games: { ...baseConfig.games, slotSpinDelayMs: 0 },
    security: { ...baseConfig.security, globalCommandCooldownMs: 0 },
    ownerNumbers: [GOD],
    godModeNumbers: [GOD],
    db: { ...baseConfig.db, driver: 'local', localFile: path.join(dir, 'users.json') }
  };
  const app = await createApp({ config, logger: silentLogger, autoFlush: false });
  t.after(() => app.repo.stop());
  const state = { sent: [] };
  app.sock = {
    user: { id: `${GOD}:5@s.whatsapp.net` },
    async sendMessage(jid, content) { state.sent.push({ jid, content }); return { key: { id: `O${state.sent.length}` }, message: content }; },
    async groupMetadata() { return { id: GROUP, subject: 'G', participants: [{ id: dm(GOD), admin: 'admin' }], announce: false, creation: 1, owner: dm(GOD) }; },
    async updateMediaMessage(m) { return m; },
    signalRepository: { lidMapping: { getPNForLID: async () => null } }
  };
  const send = async (text) => {
    await handleMessage(app, {
      key: { remoteJid: GROUP, participant: dm(GOD), fromMe: false, id: `I${state.sent.length + 1}` },
      message: { conversation: text },
      pushName: 'God',
      messageTimestamp: Math.floor(Date.now() / 1000)
    });
  };
  const last = () => state.sent.at(-1)?.content?.text || '';
  return { app, send, last };
}

test('mode god: auto-register, token tidak berkurang, cooldown tidak aktif, daily tetap 24 jam', async (t) => {
  const { app, send, last } = await setup(t);

  await send('.slot 1000');
  assert.match(last(), /SLOT MACHINE/);
  assert.equal(app.repo.get(GOD).tokens, 0, 'god tidak memakai token (auto-created dengan 0, tapi tampil unlimited)');

  // Tidak ada cooldown: panggil slot dua kali berturut-turut.
  await send('.slot 1000');
  assert.match(last(), /SLOT MACHINE/);

  // Daily tetap 24 jam sekali walaupun god.
  await send('.daily');
  assert.match(last(), /DAILY CLAIM/);
  app.cooldowns.clear(`daily:${GOD}`);
  await send('.daily');
  assert.match(last(), /sudah claim daily/);

  // Profil menampilkan unlimited.
  await send('.profil');
  assert.match(last(), /∞ \(mode god\)/);

  // Token game tidak habis meski 0.
  await send('.coinflip 1000 kepala');
  assert.match(last(), /COIN FLIP/);
});

test('mode god: uang tidak bertambah di DB tapi tampil unlimited di wallet', async (t) => {
  const { app, send, last } = await setup(t);
  await send('.slot 1000');
  const walletLine = last().split('\n').find((line) => line.includes('Uang:'));
  assert.match(walletLine, /∞/);
});
