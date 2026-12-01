export const formatNumber = (value) => Number(value || 0).toLocaleString('id-ID');

export function formatBytes(value) {
  const bytes = Math.max(0, Number(value) || 0);
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDate(timestamp) {
  if (!timestamp) return '-';
  const text = new Date(timestamp).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
  return `${text} WIB`;
}

export function formatDuration(ms) {
  const totalMinutes = Math.max(1, Math.ceil(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours} jam ${minutes} menit` : `${minutes} menit`;
}

export function formatUptime(ms) {
  const seconds = Math.floor(ms / 1000);
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return [days && `${days}h`, hours && `${hours}j`, minutes && `${minutes}m`, `${secs}d`].filter(Boolean).join(' ');
}

export function formatWallet(user) {
  const money = user.god ? '∞' : formatNumber(user.money);
  const tokens = user.god ? '∞' : formatNumber(user.tokens);
  return `💰 Uang: ${money} | 🎟️ Token: ${tokens}`;
}
