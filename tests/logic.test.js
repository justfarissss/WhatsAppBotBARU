import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { config as baseConfig } from '../src/config.js';
import { createRepository } from '../src/database/index.js';
import { createEconomy, levelFromXp, xpForNextLevel } from '../src/services/economy.js';
import {
  colorOf, LOTTERY, MINE_RANGE, MULTIPLIERS, playBlackjack, playCoinflip, playDice,
  MAX_BET, playLottery, playMines, playRoulette, playSlot, playSuit, SLOT_TABLE
} from '../src/services/games.js';
import { CommandRegistry } from '../src/core/registry.js';
import { pickWeighted, rollBetween } from '../src/utils/random.js';
import { formatDuration, formatNumber } from '../src/utils/format.js';
import { betReport, parseBet } from '../src/services/bet.js';
import { applyPity, pityBoost } from '../src/services/pity.js';
import { extractInviteCode } from '../commands/owner/joingrup.js';
import { messageLatencyMs } from '../commands/general/ping.js';
import { formatSeconds, formatServerInfo } from '../src/services/serverInfo.js';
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
  assert.equal(formatSeconds(3600), '1j 0d');
  assert.equal(formatSeconds(90061), '1h 1j 1m 1d');
});

test('latensi pesan ping dihitung dari timestamp serta format server info', () => {
  assert.equal(messageLatencyMs({ messageTimestamp: 0 }), 0);
  const now = Math.floor(Date.now() / 1000) - 2;
  const latency = messageLatencyMs({ messageTimestamp: now });
  assert.ok(latency >= 2000 && latency < 3000, `latensi: ${latency}`);

  const text = formatServerInfo({
    os: 'Ubuntu 24.04 LTS',
    kernel: 'Linux 6.8.0',
    hostname: 'kmstudio',
    arch: 'x64',
    platform: 'linux',
    node: 'v24.22.1',
    npm: '11.0.0',
    uptimeServer: '3j 2m',
    loadAverage: '0.10, 0.20, 0.30',
    cpu: 'Intel Xeon — 8 core',
    memory: '16.000 MB total',
    memoryDetail: 'Mem: 16G',
    disk: '/dev/sda1 200G 50% /',
    ipLocal: '172.17.0.2',
    ipPublic: '1.2.3.4',
    ping: '12.3 ms',
    docker: 'Docker 27.0',
    compose: 'v2.30',
    botUptime: '1j',
    database: 'firebase',
    commands: 43,
    pid: 123
  });
  assert.match(text, /SERVER INFO — KM Studio/);
  assert.match(text, /Ubuntu 24\.04 LTS/);
  assert.match(text, /12\.3 ms/);
  assert.match(text, /1\.2\.3\.4/);
  assert.match(text, /Docker 27\.0/);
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

test('coinflip, dadu, suit, dan roulette memakai kelipatan taruhan', () => {
  assert.deepEqual(
    { side: playCoinflip('kepala', () => 0).side, win: playCoinflip('kepala', () => 0).win },
    { side: 'kepala', win: true }
  );
  assert.equal(playCoinflip('kepala', () => 0).multiplier, MULTIPLIERS.coinflip);
  assert.equal(playCoinflip('ekor', () => 0).multiplier, 0);

  const dice = playDice(4, fixed(3));
  assert.equal(dice.value, 4);
  assert.equal(dice.win, true);
  assert.equal(dice.multiplier, MULTIPLIERS.dice);
  assert.equal(playDice(5, fixed(3)).multiplier, 0);

  assert.equal(playSuit('batu', () => 0).result, 'seri');
  assert.equal(playSuit('batu', () => 0).multiplier, MULTIPLIERS.suitDraw);
  assert.equal(playSuit('batu', () => 1).result, 'menang');
  assert.equal(playSuit('batu', () => 1).multiplier, MULTIPLIERS.suitWin);
  assert.equal(playSuit('batu', () => 2).multiplier, 0);

  assert.equal(colorOf(0), 'hijau');
  assert.equal(colorOf(1), 'merah');
  assert.equal(colorOf(2), 'hitam');
  const green = playRoulette('hijau', () => 0);
  assert.equal(green.win, true);
  assert.equal(green.multiplier, MULTIPLIERS.rouletteGreen);
  assert.equal(playRoulette('merah', () => 0).multiplier, 0);
});

const queueRoll = (values) => {
  let index = 0;
  return () => values[index++] ?? 0;
};

test('blackjack, mines, dan lottery punya tingkat kesulitan berbeda', () => {
  const bj = playBlackjack(() => 0);
  assert.ok(Array.isArray(bj.player) && bj.player.length >= 2);
  assert.ok(Array.isArray(bj.dealer) && bj.dealer.length >= 2);
  assert.ok(bj.playerTotal >= 2 && bj.playerTotal <= 31);
  assert.ok(['menang', 'seri', 'kalah', 'blackjack', 'bust'].includes(bj.result));

  const easyMine = playMines(1, queueRoll([0, 1]));
  const hardMine = playMines(8, queueRoll([0, 1, 2, 3, 4, 5, 6, 7, 8]));
  assert.equal(easyMine.mines, MINE_RANGE.min);
  assert.equal(hardMine.mines, MINE_RANGE.max);
  assert.ok(easyMine.multiplier >= 1);
  assert.ok(hardMine.multiplier >= easyMine.multiplier);
  const mediumMine = playMines(3, queueRoll([0, 1, 2, 5]));
  assert.ok(mediumMine.pick >= 1 && mediumMine.pick <= 9);

  const jackpot = playLottery([7, 14, 22], queueRoll([6, 13, 21]));
  assert.equal(jackpot.matches, LOTTERY.picks);
  assert.equal(jackpot.multiplier, LOTTERY.multipliers[3]);
  assert.equal(playLottery([1, 2, 3], queueRoll([3, 4, 5])).matches, 0);
});

test('bet dibatasi maksimal 250rb, all otomatis terpotong', () => {
  const baseCtx = {
    config: { prefix: '.' },
    command: { name: 'slot' },
    user: { god: false, money: 1_000_000 }
  };

  assert.throws(() => parseBet(baseCtx, '300000'), /maksimal 250\.000/);
  assert.throws(() => parseBet(baseCtx, '500000'), /maksimal 250\.000/);
  assert.equal(parseBet({ ...baseCtx, user: { god: false, money: 100000 } }, 'all'), 100000);
  assert.equal(parseBet({ ...baseCtx, user: { god: true, money: 0 } }, 'all'), MAX_BET);
});

test('pity: boost naik tiap kalah dan kemenangan dijamin di hard pity', () => {
  const rules = { softStart: 2, hardAt: 8, bonusPerStep: 0.12 };
  assert.equal(pityBoost(0, rules).boost, 0);
  assert.ok(pityBoost(2, rules).boost > 0);
  assert.equal(pityBoost(7, rules).guaranteed, true);

  const repo = { touch() {}, create(record) { return record; } };
  const economy = createEconomy({ repo, config: baseConfig });
  const user = economy.createUser({ userId: '6299', name: 'Pity' });

  const loss = { multiplier: 0, win: false };
  let result = applyPity({ user, repo }, 'slot', loss, { roll: () => 999 });
  assert.equal(result.pityLosses, 1);
  assert.equal(user.pity.slot, 1);

  user.pity.slot = 7;
  result = applyPity({ user, repo }, 'slot', loss, { roll: () => 999 });
  assert.equal(result.pityForced, true);
  assert.ok(result.outcome.multiplier > 0);
  assert.equal(user.pity.slot, 0);
});

test('laporan taruhan transparan: potongan, hadiah, perubahan bersih', () => {
  const normal = betReport({ user: { god: false } }, 1000, { won: 2000, multiplier: 2, win: true });
  assert.ok(normal.some((line) => /min\. 100/.test(line)));
  assert.ok(normal.some((line) => /dipotong: -1\.000/.test(line)));
  assert.ok(normal.some((line) => /Hadiah: \+2\.000 \(×2\)/.test(line)));
  assert.ok(normal.some((line) => /\+1\.000/.test(line)));

  const lose = betReport({ user: { god: false } }, 1000, { won: 0, multiplier: 0, win: false });
  assert.ok(lose.some((line) => /-1\.000/.test(line)));

  const god = betReport({ user: { god: true } }, 1000, { won: 0, multiplier: 8, win: true });
  assert.ok(god.some((line) => /Mode god/.test(line)));
});

test('bet: uang dipotong dulu, payout = taruhan × kelipatan', () => {
  const repo = { touch() {}, create(record) { return record; } };
  const economy = createEconomy({ repo, config: baseConfig });
  const user = economy.createUser({ userId: '6281', name: 'Uji' });
  economy.addMoney(user, 10000);

  assert.equal(economy.placeBet(user, 5000), true);
  assert.equal(user.money, 5000);
  assert.equal(economy.placeBet(user, 99999), false);

  assert.equal(economy.payout(user, 5000, 2), 10000);
  assert.equal(user.money, 15000);
  assert.equal(economy.payout(user, 5000, 0), 0);
  assert.equal(user.money, 15000);

  economy.refundBet(user, 4000);
  assert.equal(user.money, 19000);
});

test('daily = 24 jam dari waktu claim, tidak peduli tanggal', () => {
  const repo = { touch() {}, create(record) { return record; } };
  const economy = createEconomy({ repo, config: baseConfig });
  const user = economy.createUser({ userId: '6282', name: 'Harian' });

  const saatClaim = Date.parse('2026-11-30T10:00:00Z');
  const pertama = economy.claimDaily(user, saatClaim);
  assert.equal(pertama.ok, true);
  assert.equal(pertama.nextClaimAt, saatClaim + 24 * 60 * 60 * 1000);

  const duaJamSetelahnya = economy.claimDaily(user, saatClaim + 2 * 60 * 60 * 1000);
  assert.equal(duaJamSetelahnya.ok, false);
  assert.equal(duaJamSetelahnya.waitMs, 22 * 60 * 60 * 1000);

  //Lewat 24 jam (meski tidak melewati tengah malam) boleh klaim lagi.
  assert.equal(economy.claimDaily(user, saatClaim + 24 * 60 * 60 * 1000).ok, true);

  //Server mati 2 jam tidak menambah masa tunggu (pakai wall-clock, bukan uptime).
  assert.equal(economy.claimDaily(user, saatClaim + 26 * 60 * 60 * 1000).ok, false);
  assert.equal(economy.claimDaily(user, saatClaim + 48 * 60 * 60 * 1000).ok, true);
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

test('label anggota dan @all native untuk tag grup', async () => {
  const { participantLabel, withMentionAll } = await import('../src/core/mentions.js');
  assert.equal(participantLabel({ name: 'Budi', notify: 'B', phoneNumber: '6281@s.whatsapp.net' }), 'Budi');
  assert.equal(participantLabel({ notify: 'Sari', id: '123@lid' }), 'Sari');
  assert.equal(participantLabel({ username: 'km', id: '456@lid' }), 'km');
  assert.equal(participantLabel({ phoneNumber: '6281@s.whatsapp.net' }), '6281');

  assert.deepEqual(withMentionAll('halo'), { text: 'halo\n\n@all', mentionAll: true });
  assert.deepEqual(withMentionAll('halo @all'), { text: 'halo @all', mentionAll: true });
  assert.deepEqual(withMentionAll(''), { text: '@all', mentionAll: true });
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
  for (const required of ['daftar', 'menu', 'slot', 'blackjack', 'mines', 'lottery', 'sticker', 'stickeraudio', 'mp3', 'mp4', 'kick', 'addtoken', 'give', 'joingrup', 'serverinfo']) {
    assert.ok(real.get(required), `command ${required} harus ada`);
  }
  assert.equal(real.get('joingrup').ownerOnly, true);
  assert.equal(real.get('joingrup').requireRegister, false);
  assert.equal(real.get('serverinfo').ownerOnly, true);
  assert.equal(real.get('serverinfo').tokenCost, 0);
  assert.equal(real.get('cf').name, 'coinflip');
  assert.equal(real.get('menu').tokenCost, 0);
  assert.equal(real.get('profil').tokenCost, 0);
  assert.equal(real.get('ping').tokenCost, 0);
  assert.equal(real.get('kick').tokenCost, 0);
  assert.equal(real.get('addtoken').tokenCost, 0);
  assert.equal(real.get('slot').tokenCost, 1);
  assert.equal(real.get('coinflip').tokenCost, 1);
  assert.equal(real.get('dadu').tokenCost, 1);
  assert.equal(real.get('suit').tokenCost, 1);
  assert.equal(real.get('rolet').tokenCost, 1);
  assert.equal(real.get('blackjack').tokenCost, 1);
  assert.equal(real.get('mines').tokenCost, 1);
  assert.equal(real.get('lottery').tokenCost, 1);
  assert.equal(real.get('mp3').tokenCost, 1);
  for (const name of ['sticker', 'stickergif', 'stickercrop', 'toimg', 'stickeraudio']) {
    assert.equal(real.get(name).tokenCost, 1, `${name} harus 1 token`);
  }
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
  assert.equal(custom.get('bagus').tokenCost, 0);
  assert.equal(custom.get('bagus').requireRegister, true);
});
