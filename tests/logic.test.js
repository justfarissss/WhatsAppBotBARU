import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { config as baseConfig } from '../src/config.js';
import { createRepository } from '../src/database/index.js';
import { createEconomy, levelFromXp, xpForNextLevel } from '../src/services/economy.js';
import { colorOf, playCoinflip, playDice, playRoulette, playSlot, playSuit, SLOT_TABLE } from '../src/services/games.js';
import { CommandRegistry } from '../src/core/registry.js';
import { pickWeighted, rollBetween } from '../src/utils/random.js';
import { formatDuration, formatNumber } from '../src/utils/format.js';
import { extractInviteCode } from '../commands/owner/joingrup.js';
import { silentLogger } from './helpers.js';

const fixed = (value) => (max) => Math.min(value, max - 1);

test('pickWeighted dan rollBetween mengikuti bobot dan batas', () => {
  const entries = [{ id: 'a', weight: 2 }, { id: 'b', weight: 3 }];
  assert.equal(pickWeighted(entries, () => 0).id, 'a');
  assert.equal(pickWeighted(entries, () => 1).id, 'a');
  assert.equal(pickWeighted(entries, () => 2).id, 'b');
  assert.equal(pickWeighted(entries, () => 4).id, 'b');

  assert.equal(rollBetween(1, 6, () => 0), 1);
  assert.equal(rollBetween(1, 6, (max) => max - 1), 6);
});

test('format angka dan durasi', () => {
  assert.equal(formatNumber(1000), '1.000');
  assert.equal(formatNumber(2500000), '2.500.000');
  assert.equal(formatDuration(60 * 60 * 1000 + 60 * 1000), '1 jam 1 menit');
});

test('tabel slot berjumlah 1000 dan jackpot adalah yang paling langka', () => {
  const total = SLOT_TABLE.reduce((sum, entry) => sum + entry.weight, 0);
  assert.equal(total, 1000);
  const jackpot = SLOT_TABLE.find((entry) => entry.id === 'jackpot');
  assert.equal(jackpot.tokens, 50);
  assert.equal(jackpot.tokenLabel, 'Token Riset');
  assert.equal(jackpot.achievement, 'hoki');
  assert.equal(Math.min(...SLOT_TABLE.map((entry) => entry.weight)), jackpot.weight);
});

test('slot: jackpot memberi 3 simbol 7 dan kalah memberi simbol berbeda', () => {
  const jackpot = playSlot(fixed(999));
  assert.equal(jackpot.outcome.id, 'jackpot');
  assert.deepEqual(jackpot.reels, ['7️⃣', '7️⃣', '7️⃣']);

  const lose = playSlot(() => 0);
  assert.equal(lose.outcome.id, 'lose');
  assert.equal(new Set(lose.reels).size, 3);
});

test('slot: hasil 2 simbol cocok tepat dua simbol sama', () => {
  const roll = (max) => (max === 1000 ? 700 : 0);
  const result = playSlot(roll);
  assert.equal(result.outcome.id, 'small');
  const counts = new Map();
  for (const symbol of result.reels) counts.set(symbol, (counts.get(symbol) || 0) + 1);
  assert.deepEqual([...counts.values()].sort(), [1, 2]);
});

test('coinflip, dadu, suit, dan roulette menghitung menang/kalah dengan benar', () => {
  assert.deepEqual(
    { side: playCoinflip('kepala', () => 0).side, win: playCoinflip('kepala', () => 0).win },
    { side: 'kepala', win: true }
  );
  assert.equal(playCoinflip('ekor', () => 0).win, false);

  const dice = playDice(4, fixed(3));
  assert.equal(dice.value, 4);
  assert.equal(dice.win, true);
  assert.equal(playDice(5, fixed(3)).money, 0);

  assert.equal(playSuit('batu', () => 0).result, 'seri');
  assert.equal(playSuit('batu', () => 1).result, 'menang');
  assert.equal(playSuit('batu', () => 2).result, 'kalah');

  assert.equal(colorOf(0), 'hijau');
  assert.equal(colorOf(1), 'merah');
  assert.equal(colorOf(2), 'hitam');
  const green = playRoulette('hijau', () => 0);
  assert.equal(green.win, true);
  assert.equal(green.money, 14000);
});

test('level dihitung dari XP', () => {
  assert.equal(levelFromXp(0), 1);
  assert.equal(levelFromXp(99), 1);
  assert.equal(levelFromXp(100), 2);
  assert.equal(levelFromXp(399), 2);
  assert.equal(levelFromXp(400), 3);
  assert.equal(levelFromXp(900), 4);
  assert.equal(xpForNextLevel(1), 100);
  assert.equal(xpForNextLevel(2), 400);
});

test('ekonomi: token, daily, tukar, achievement, dan persistensi file lokal', async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'kmtest-economy-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const config = { ...baseConfig, db: { ...baseConfig.db, localFile: path.join(dir, 'users.json') } };

  const repo = await createRepository(config, silentLogger, { autoFlush: false });
  const economy = createEconomy({ repo, config });

  const user = economy.createUser({ userId: '6281234567890', jid: '6281234567890@s.whatsapp.net', name: 'Budi' });
  assert.equal(user.tokens, 50);
  assert.equal(user.money, 0);
  assert.equal(user.level, 1);

  assert.equal(economy.spendTokens(user, 1), true);
  assert.equal(user.tokens, 49);
  assert.equal(economy.spendTokens(user, 100), false);

  const first = economy.claimDaily(user);
  assert.equal(first.ok, true);
  assert.equal(user.tokens, 59);
  assert.equal(user.money, config.economy.dailyMoney);
  const second = economy.claimDaily(user);
  assert.equal(second.ok, false);
  assert.ok(second.waitMs > 0);

  economy.addMoney(user, 2500);
  assert.equal(economy.exchangeTokens(user, 4), false, 'uang 3.500 tidak cukup untuk 4 token');
  assert.equal(economy.exchangeTokens(user, 3), true);
  assert.equal(user.money, 500);
  assert.equal(user.tokens, 62);

  assert.equal(economy.grantAchievement(user, { key: 'hoki', name: 'Hoki' }), true);
  assert.equal(economy.grantAchievement(user, { key: 'hoki', name: 'Hoki' }), false);
  assert.equal(economy.revokeAchievement(user, 'hoki'), 1);
  assert.equal(user.achievements.length, 0);

  await repo.stop();

  const reloaded = await createRepository(config, silentLogger, { autoFlush: false });
  const saved = reloaded.get('6281234567890');
  assert.ok(saved, 'user harus tersimpan di file');
  assert.equal(saved.name, 'Budi');
  assert.equal(saved.tokens, 62);
  assert.equal(saved.number, '6281234567890');
  await reloaded.stop();
});

test('ekstraksi kode undangan grup dari link/kode', () => {
  assert.equal(extractInviteCode('https://chat.whatsapp.com/ABCD1234xyz'), 'ABCD1234xyz');
  assert.equal(extractInviteCode('chat.whatsapp.com/invite/ABC-123'), 'ABC-123');
  assert.equal(extractInviteCode('https://chat.whatsapp.com/ABCD1234?utm_source=test'), 'ABCD1234');
  assert.equal(extractInviteCode('ABCDEF123456'), 'ABCDEF123456');
  assert.equal(extractInviteCode(''), null);
  assert.equal(extractInviteCode('bukan link'), null);
});

test('registry: memuat semua command, nama unik, dan melewati file yang rusak', async (t) => {
  const real = new CommandRegistry({ dir: baseConfig.commandsDir, logger: silentLogger });
  const commands = await real.load();
  assert.equal(real.errors.length, 0);
  assert.ok(commands.length >= 35, `jumlah command: ${commands.length}`);

  const names = commands.map((command) => command.name);
  assert.equal(new Set(names).size, names.length, 'nama command harus unik');
  for (const required of ['daftar', 'menu', 'slot', 'sticker', 'stickeraudio', 'mp3', 'kick', 'addtoken', 'joingrup']) {
    assert.ok(real.get(required), `command ${required} harus ada`);
  }
  assert.equal(real.get('joingrup').ownerOnly, true);
  assert.equal(real.get('joingrup').requireRegister, false);
  assert.equal(real.get('cf').name, 'coinflip');
  assert.equal(real.get('menu').tokenCost, 0);
  assert.equal(real.get('kick').adminOnly, true);
  assert.equal(real.get('addtoken').ownerOnly, true);

  const dir = await mkdtemp(path.join(os.tmpdir(), 'kmtest-registry-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(path.join(dir, 'custom'), { recursive: true });
  await writeFile(path.join(dir, 'custom', 'rusak.js'), 'export default { name: "rusak" };');
  await writeFile(path.join(dir, 'custom', 'bagus.js'), 'export default { name: "bagus", aliases: ["gb"], execute() {} };');
  await writeFile(path.join(dir, 'custom', 'bentrok.js'), 'export default { name: "gb", execute() {} };');

  const custom = new CommandRegistry({ dir, logger: silentLogger });
  await custom.load();
  assert.equal(custom.errors.length, 2);
  assert.ok(custom.get('bagus'));
  assert.equal(custom.get('gb').name, 'bagus');
  assert.equal(custom.get('bagus').category, 'custom');
  assert.equal(custom.get('bagus').tokenCost, 1);
  assert.equal(custom.get('bagus').requireRegister, true);
});
