export function usd(n) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Number(n) || 0);
}

export function timeAgo(value) {
  if (!value) return '';
  const diffMin = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 60000));
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const hrs = Math.round(diffMin / 60);
  if (hrs < 48) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

export function riskBadgeClass(score) {
  if (score >= 70) return 'badge-danger';
  if (score >= 45) return 'badge-warn';
  return 'badge-ok';
}
