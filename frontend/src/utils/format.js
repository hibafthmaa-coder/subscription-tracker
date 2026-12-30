export const CYCLE_LABELS = {
  WEEKLY: 'Weekly',
  MONTHLY: 'Monthly',
  QUARTERLY: 'Quarterly',
  HALF_YEARLY: 'Half-yearly',
  YEARLY: 'Yearly',
};

export const CATEGORIES = [
  'Entertainment',
  'Music',
  'Software',
  'Learning',
  'Cloud & Storage',
  'Fitness',
  'News & Reading',
  'Other',
];

export const POPULAR_PRESETS = [
  { name: 'Netflix', amount: 199, billingCycle: 'MONTHLY', category: 'Entertainment' },
  { name: 'Spotify', amount: 119, billingCycle: 'MONTHLY', category: 'Music' },
  { name: 'YouTube Premium', amount: 149, billingCycle: 'MONTHLY', category: 'Entertainment' },
  { name: 'Amazon Prime', amount: 1499, billingCycle: 'YEARLY', category: 'Entertainment' },
  { name: 'iCloud+', amount: 75, billingCycle: 'MONTHLY', category: 'Cloud & Storage' },
  { name: 'ChatGPT Plus', amount: 1650, billingCycle: 'MONTHLY', category: 'Software' },
];

const BRAND_STYLES = [
  { match: 'netflix', bg: 'linear-gradient(135deg, #e50914, #b20710)', label: 'N' },
  { match: 'spotify', bg: 'linear-gradient(135deg, #1db954, #15803d)', label: 'S' },
  { match: 'youtube', bg: 'linear-gradient(135deg, #ff0000, #cc0000)', label: 'YT' },
  { match: 'prime', bg: 'linear-gradient(135deg, #00a8e1, #0066cc)', label: 'P' },
  { match: 'amazon', bg: 'linear-gradient(135deg, #ff9900, #e67e00)', label: 'A' },
  { match: 'icloud', bg: 'linear-gradient(135deg, #3b82f6, #1d4ed8)', label: 'iC' },
  { match: 'apple', bg: 'linear-gradient(135deg, #334155, #0f172a)', label: 'A' },
  { match: 'chatgpt', bg: 'linear-gradient(135deg, #10a37f, #047857)', label: 'AI' },
  { match: 'openai', bg: 'linear-gradient(135deg, #10a37f, #047857)', label: 'AI' },
  { match: 'hotstar', bg: 'linear-gradient(135deg, #1e3a8a, #0f172a)', label: 'H' },
  { match: 'disney', bg: 'linear-gradient(135deg, #1d4ed8, #1e1b4b)', label: 'D+' },
  { match: 'google', bg: 'linear-gradient(135deg, #4285f4, #1d4ed8)', label: 'G' },
  { match: 'figma', bg: 'linear-gradient(135deg, #f24e1e, #a259ff)', label: 'F' },
  { match: 'notion', bg: 'linear-gradient(135deg, #3f3f46, #18181b)', label: 'N' },
  { match: 'github', bg: 'linear-gradient(135deg, #334155, #09090b)', label: 'GH' },
  { match: 'canva', bg: 'linear-gradient(135deg, #00c4cc, #7d2ae8)', label: 'C' },
];

const FALLBACK_GRADIENTS = [
  'linear-gradient(135deg, #6366f1, #4f46e5)',
  'linear-gradient(135deg, #b15df7, #7e22ce)',
  'linear-gradient(135deg, #ec4899, #be185d)',
  'linear-gradient(135deg, #14b8a6, #0f766e)',
  'linear-gradient(135deg, #f59e0b, #d97706)',
];

export function getServiceBrand(name = '') {
  const lower = name.toLowerCase();
  const matched = BRAND_STYLES.find((b) => lower.includes(b.match));
  if (matched) return matched;

  const trimmed = name.trim();
  const initials = trimmed
    ? trimmed
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('')
    : '?';
  const hash = Array.from(lower).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return {
    bg: FALLBACK_GRADIENTS[hash % FALLBACK_GRADIENTS.length],
    label: initials || '?',
  };
}

export function daysUntil(dateStr) {
  if (!dateStr) return null;
  const now = new Date();
  const todayUTC = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const target = new Date(`${dateStr.slice(0, 10)}T00:00:00Z`).getTime();
  return Math.round((target - todayUTC) / (1000 * 60 * 60 * 24));
}

export function formatCountdown(dateStr) {
  const diff = daysUntil(dateStr);
  if (diff === null) return { text: '—', tone: 'neutral' };
  if (diff < 0) return { text: `${Math.abs(diff)}d overdue`, tone: 'danger' };
  if (diff === 0) return { text: 'Due today', tone: 'danger' };
  if (diff === 1) return { text: 'Tomorrow', tone: 'warning' };
  if (diff <= 3) return { text: `In ${diff} days`, tone: 'warning' };
  return { text: `In ${diff} days`, tone: 'neutral' };
}

export function formatINR(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(`${dateStr.slice(0, 10)}T00:00:00Z`);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}
