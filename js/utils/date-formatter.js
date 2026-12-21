// Date Formatter Utility - Consistent date formatting throughout the app
import { getLocale } from '../i18n.js';

function getDefaultLocale() {
  try {
    const locale = getLocale();
    return locale === 'es' ? 'es-ES' : 'en-US';
  } catch {
    return 'en-US';
  }
}

function dayIndexOf(date) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

export function formatDate(isoString, options = {}) {
  if (!isoString) return '-';

  // M-19: Parse date-only strings (YYYY-MM-DD) as local dates to avoid UTC off-by-one
  let date;
  if (typeof isoString === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(isoString)) {
    // Date-only string: parse as local date (not UTC)
    const [year, month, day] = isoString.split('-').map(Number);
    date = new Date(year, month - 1, day);
  } else {
    date = new Date(isoString);
  }
  
  if (isNaN(date.getTime())) return '-';

  const now = new Date();
  now.setHours(0, 0, 0, 0); // Normalize to start of day for accurate comparison

  const targetDate = new Date(date);
  targetDate.setHours(0, 0, 0, 0);

  const diffDays = dayIndexOf(now) - dayIndexOf(targetDate);

  const { mode = 'relative', locale = getDefaultLocale() } = options;

  // Relative date format (default)
  if (mode === 'relative') {
    // Use locale-aware relative date strings
    const formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
    if (diffDays === 0) return formatter.format(0, 'day');
    if (diffDays === 1) return formatter.format(-1, 'day');
    if (diffDays < 7) return formatter.format(-diffDays, 'day');
    if (diffDays < 14) return formatter.format(-1, 'week');

    // For older dates, check if within current year
    const showYear = now.getFullYear() !== targetDate.getFullYear();

    return date.toLocaleDateString(locale, {
      month: 'short',
      day: 'numeric',
      year: showYear ? 'numeric' : undefined,
    });
  }

  // Absolute date format
  if (mode === 'absolute') {
    const showTime = options.showTime !== false;
    return date.toLocaleString(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: options.showHours ? '2-digit' : undefined,
      minute: showTime ? '2-digit' : undefined,
    });
  }

  // Short format (compact display)
  if (mode === 'short') {
    return date.toLocaleDateString(locale, {
      month: 'numeric',
      day: 'numeric',
      year: diffDays > 365 ? 'numeric' : undefined,
    });
  }

  // Default to relative format
  return formatDate(isoString, { mode: 'relative', locale });
}

// Format for workout completion details
export function formatWorkoutDate(isoString, includeTime = true, locale = getDefaultLocale()) {
  if (!isoString) return '-';

  // M-19: Parse date-only strings (YYYY-MM-DD) as local dates to avoid UTC off-by-one
  let date;
  if (typeof isoString === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(isoString)) {
    // Date-only string: parse as local date (not UTC)
    const [year, month, day] = isoString.split('-').map(Number);
    date = new Date(year, month - 1, day);
  } else {
    date = new Date(isoString);
  }
  
  if (isNaN(date.getTime())) return '-';

  // Relative mode
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const targetDate = new Date(date);
  targetDate.setHours(0, 0, 0, 0);

  const diffDays = dayIndexOf(now) - dayIndexOf(targetDate);

  if (diffDays === 0) {
    return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(0, 'day');
  }

  if (includeTime) {
    const showYear = now.getFullYear() !== targetDate.getFullYear();
    const datePart = date.toLocaleDateString(locale, {
      month: 'short',
      day: 'numeric',
      year: showYear ? 'numeric' : undefined,
    });

    const timePart = date.toLocaleTimeString(locale, {
      hour: '2-digit',
      minute: '2-digit',
    });

    return `${datePart}, ${timePart}`;
  }

  return formatDate(isoString, { mode: 'relative', locale });
}
