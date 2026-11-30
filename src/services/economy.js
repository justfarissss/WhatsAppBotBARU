function zonedParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type)?.value;
  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    hour: Number(get('hour')),
    minute: Number(get('minute')),
    second: Number(get('second'))
  };
}

export function dateKey(timestamp, timeZone) {
  const { year, month, day } = zonedParts(new Date(timestamp), timeZone);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function zoneOffsetMs(timestamp, timeZone) {
  const { year, month, day, hour, minute, second } = zonedParts(new Date(timestamp), timeZone);
  return Date.UTC(year, month - 1, day, hour, minute, second) - Math.floor(timestamp / 1000) * 1000;
}

export function nextResetAt(timestamp, hour, timeZone) {
  const resetHour = Math.min(23, Math.max(0, hour));
  const offset = zoneOffsetMs(timestamp, timeZone);
  const local = timestamp + offset;
  const localMidnight = Math.floor(local / 86400000) * 86400000;
  let resetUtc = localMidnight + resetHour * 3600000 - offset;

  if (resetUtc <= timestamp) {
    const tomorrow = timestamp + 86400000;
    const nextOffset = zoneOffsetMs(tomorrow, timeZone);
    const nextLocal = tomorrow + nextOffset;
    const nextMidnight = Math.floor(nextLocal / 86400000) * 86400000;
    resetUtc = nextMidnight + resetHour * 3600000 - nextOffset;
  }
  return resetUtc;
}

export function levelFromXp(xp) {
  return 1 + Math.floor(Math.sqrt(Math.max(0, xp) / 100));
}

export function xpForLevelStart(level) {
  return 100 * (level - 1) ** 2;
}

export function xpForNextLevel(level) {
  return 100 * level ** 2;
}

export function createEconomy({ repo, config }) {
  const rules = config.economy;
  const touch = (user) => repo.touch(user);

  return {
    rules,

    createUser({ userId, jid = null, lidJid = null, name, god = false }) {
      const now = Date.now();
      return repo.create({
        id: userId,
        number: /^\d+$/.test(userId) ? userId : null,
        jid,
        lid: lidJid,
        name: name || `User ${userId}`,
        god: Boolean(god),
        tokens: god ? 0 : rules.startTokens,
        money: 0,
        xp: 0,
        level: 1,
        achievements: [],
        registeredAt: now,
        lastDaily: 0,
        lastXpAt: 0,
        updatedAt: now
      });
    },

    spendTokens(user, amount) {
      if (user.god) return true; // mode god: tanpa potong token
      if (user.tokens < amount) return false;
      user.tokens -= amount;
      touch(user);
      return true;
    },

    refundTokens(user, amount) {
      if (user.god) return;
      user.tokens += amount;
      touch(user);
    },

    addTokens(user, amount) {
      if (user.god) return;
      user.tokens = Math.max(0, user.tokens + amount);
      touch(user);
    },

    addMoney(user, amount) {
      if (user.god) return;
      user.money = Math.max(0, user.money + amount);
      touch(user);
    },

    // Taruhan: uang dipotong dulu sebelum game berjalan.
    placeBet(user, amount) {
      if (user.god) return true;
      if (!Number.isSafeInteger(amount) || amount <= 0 || user.money < amount) return false;
      user.money -= amount;
      touch(user);
      return true;
    },

    refundBet(user, amount) {
      if (user.god) return;
      user.money += amount;
      touch(user);
    },

    // Payout = taruhan × kelipatan. Kalah membayar 0.
    payout(user, amount, multiplier) {
      if (user.god) return 0;
      const won = Math.max(0, Math.floor(amount * multiplier));
      if (won > 0) {
        user.money += won;
        touch(user);
      }
      return won;
    },

    claimDaily(user, now = Date.now()) {
      // Reset berdasarkan tanggal kalender di timezone tertentu (default 00:00 WIB),
      // BUKAN cooldown 24 jam sejak klaim. Mati lampu tidak menggeser jadwal.
      const timeZone = rules.dailyTimeZone || 'Asia/Jakarta';
      const resetHour = rules.dailyResetHour ?? 0;
      const today = dateKey(now, timeZone);
      const lastDay = user.lastDaily ? dateKey(user.lastDaily, timeZone) : null;

      if (lastDay === today) {
        const resetAt = nextResetAt(now, resetHour, timeZone);
        return { ok: false, waitMs: Math.max(0, resetAt - now), resetAt, timeZone };
      }

      user.lastDaily = now;
      if (!user.god) {
        user.tokens += rules.dailyTokens;
        user.money += rules.dailyMoney;
      }
      touch(user);
      return { ok: true, tokens: rules.dailyTokens, money: rules.dailyMoney, timeZone };
    },

    exchangeTokens(user, tokens) {
      if (user.god) return true; // mode god: token unlimited
      const cost = tokens * rules.tokenPrice;
      if (tokens <= 0 || user.money < cost) return false;
      user.money -= cost;
      user.tokens += tokens;
      touch(user);
      return true;
    },

    grantAchievement(user, { key, name, by = 'system' }) {
      if (user.achievements.some((item) => item.key === key)) return false;
      user.achievements.push({ key, name, at: Date.now(), by });
      touch(user);
      return true;
    },

    revokeAchievement(user, query) {
      const text = String(query || '').trim().toLowerCase();
      const before = user.achievements.length;
      user.achievements = user.achievements.filter(
        (item) => item.key.toLowerCase() !== text && item.name.toLowerCase() !== text
      );
      const removed = before - user.achievements.length;
      if (removed) touch(user);
      return removed;
    }
  };
}
