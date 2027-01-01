export const NOTICE_LINK_NAVIGATION_KEY = 'rina_shel_torah_skip_notice_once';

export function createDirectLink(parameters: Record<string, string | undefined>): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';

  Object.entries(parameters).forEach(([key, value]) => {
    if (value) url.searchParams.set(key, value);
  });

  return url.toString();
}

export function updateDirectLinkParameters(
  parameters: Record<string, string | null | undefined>
): void {
  const url = new URL(window.location.href);
  Object.entries(parameters).forEach(([key, value]) => {
    if (value) {
      url.searchParams.set(key, value);
    } else {
      url.searchParams.delete(key);
    }
  });
  window.history.replaceState(window.history.state, '', url.toString());
}

export function normalizeInternalDirectLink(value: string): string | null {
  const trimmedValue = value.trim();
  if (!trimmedValue) return null;

  try {
    const url = new URL(trimmedValue, window.location.origin);
    if (
      url.origin !== window.location.origin ||
      (url.protocol !== 'http:' && url.protocol !== 'https:')
    ) {
      return null;
    }

    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}
