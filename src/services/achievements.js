export const ACHIEVEMENTS = {
  hoki: {
    key: 'hoki',
    name: 'Hoki',
    emoji: '🍀',
    description: 'Mendapatkan jackpot Token Riset dari slot'
  }
};

export function findAchievementDef(query) {
  const text = String(query || '').trim().toLowerCase();
  if (!text) return null;
  return Object.values(ACHIEVEMENTS).find((item) => item.key === text || item.name.toLowerCase() === text) || null;
}

export function achievementEmoji(key) {
  return ACHIEVEMENTS[key]?.emoji || '🏅';
}
