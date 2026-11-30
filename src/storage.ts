import { storage } from 'wxt/utils/storage';

export interface Settings {
  enabled: boolean;
  hideNoticeOnly: boolean;
  disabledSites: string[];
}

export interface Stats {
  rejected: number;
  hidden: number;
}

export type Outcome = keyof Stats;

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  hideNoticeOnly: true,
  disabledSites: [],
};

// sync follows the user across computers
export const settingsItem = storage.defineItem<Settings>('sync:settings', {
  fallback: DEFAULT_SETTINGS,
});

export const statsItem = storage.defineItem<Stats>('local:stats', {
  fallback: { rejected: 0, hidden: 0 },
});

// cleared when the browser closes
export const tabCountsItem = storage.defineItem<Record<string, number>>(
  'session:tabCounts',
  { fallback: {} },
);

// fills in settings added in later versions
export async function getSettings(): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...(await settingsItem.getValue()) };
}

export function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  return serialize(async () => {
    const next = { ...(await getSettings()), ...patch };
    await settingsItem.setValue(next);
    return next;
  });
}

// www.example.com and example.com count as the same site
export function normalizeHost(hostname: string): string {
  return hostname.toLowerCase().replace(/^www\./, '');
}

export async function isSiteDisabled(hostname: string): Promise<boolean> {
  const { disabledSites } = await getSettings();
  return disabledSites.includes(normalizeHost(hostname));
}

export function setSiteDisabled(
  hostname: string,
  disabled: boolean,
): Promise<Settings> {
  return serialize(async () => {
    const settings = await getSettings();
    const host = normalizeHost(hostname);
    const others = settings.disabledSites.filter((site) => site !== host);
    const next = {
      ...settings,
      disabledSites: disabled ? [...others, host] : others,
    };
    await settingsItem.setValue(next);
    return next;
  });
}

export function recordOutcome(outcome: Outcome): Promise<Stats> {
  return serialize(async () => {
    const stats = await statsItem.getValue();
    const next = { ...stats, [outcome]: stats[outcome] + 1 };
    await statsItem.setValue(next);
    return next;
  });
}

export function incrementTabCount(tabId: number): Promise<number> {
  return serialize(async () => {
    const counts = await tabCountsItem.getValue();
    const count = (counts[tabId] ?? 0) + 1;
    await tabCountsItem.setValue({ ...counts, [tabId]: count });
    return count;
  });
}

export function clearTabCount(tabId: number): Promise<void> {
  return serialize(async () => {
    const counts = await tabCountsItem.getValue();
    if (tabId in counts) {
      const rest = { ...counts };
      delete rest[tabId];
      await tabCountsItem.setValue(rest);
    }
  });
}

// one read-modify-write at a time, so two updates never overwrite each other
let queue: Promise<unknown> = Promise.resolve();

function serialize<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task);
  queue = result.catch(() => undefined);
  return result;
}
