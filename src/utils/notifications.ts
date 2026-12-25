export type NotificationPermState = 'granted' | 'denied' | 'default' | 'unsupported';

const FIRED_PREFIX = 'dukaan_notif_fired_';

export function getNotificationPermission(): NotificationPermState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission || 'default';
  }
}

export async function sendPhoneNotification(params: {
  title: string;
  body: string;
  tag?: string;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }
  const options: NotificationOptions = {
    body: params.body,
    tag: params.tag || 'dukaan-khata-reminder',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    silent: false,
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(params.title, options);
        return true;
      }
    }
  } catch {
    // Fall back to direct Notification constructor below
  }

  try {
    const n = new Notification(params.title, options);
    n.onclick = () => {
      window.focus();
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

export function getCurrentHHMM(date = new Date()): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function parseMinutesHHMM(hhmm: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec((hhmm || '').trim());
  if (!match) return -1;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) return -1;
  return h * 60 + m;
}

/**
 * Pure helper determining whether a scheduled reminder should fire now.
 * Fires once per day as soon as current local time reaches or passes target time.
 */
export function shouldFireDailyReminderNow(
  nowTimeHHMM: string,
  targetTimeHHMM: string,
  lastFiredDate: string | null | undefined,
  todayKey: string
): boolean {
  if (!todayKey || lastFiredDate === todayKey) return false;
  const nowMin = parseMinutesHHMM(nowTimeHHMM);
  const targetMin = parseMinutesHHMM(targetTimeHHMM);
  if (nowMin < 0 || targetMin < 0) return false;
  return nowMin >= targetMin;
}

export function getReminderLastFired(reminderKey: string): string | null {
  try {
    return localStorage.getItem(`${FIRED_PREFIX}${reminderKey}`);
  } catch {
    return null;
  }
}

export function markReminderFired(reminderKey: string, dateKey: string): void {
  try {
    localStorage.setItem(`${FIRED_PREFIX}${reminderKey}`, dateKey);
  } catch {
    // Ignore storage quota errors
  }
}
