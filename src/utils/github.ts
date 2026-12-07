import { UserNode } from '../model/user';
import { sleep } from './utils';

export interface ScanOptions {
  readonly onProgress?: (percentage: number) => void;
  readonly isPaused?: () => boolean;
  readonly signal?: AbortSignal;
}

export interface GithubNetworkScanResult {
  readonly users: readonly UserNode[];
  readonly followersCount: number;
}

interface ExtractedAccount {
  username: string;
  fullName: string;
  avatarUrl: string;
  isOrganization: boolean;
}

function getCurrentGithubLogin(): string {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="user-login"]');
  if (meta && meta.content) {
    return meta.content;
  }
  const m = location.pathname.match(/^\/([A-Za-z0-9-_.]+)(?:\/|$)/);
  if (m) {
    return m[1];
  }
  throw new Error('Could not determine GitHub login. Make sure you are signed in.');
}

async function waitWhilePaused(options?: ScanOptions): Promise<void> {
  while (options?.isPaused?.()) {
    if (options.signal?.aborted) {
      throw new Error('Scan cancelled');
    }
    await sleep(250);
  }
  if (options?.signal?.aborted) {
    throw new Error('Scan cancelled');
  }
}

async function fetchHtml(path: string, signal?: AbortSignal): Promise<Document> {
  const url = path.startsWith('http') ? path : `${location.origin}${path}`;
  const res = await fetch(url, { credentials: 'include', signal });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} while reading ${path}`);
  }
  const text = await res.text();
  return new DOMParser().parseFromString(text, 'text/html');
}

export function extractAccountsFromDoc(doc: Document): ExtractedAccount[] {
  const accounts = new Map<string, ExtractedAccount>();
  const root = doc.querySelector('#user-profile-frame') ?? doc;
  const anchors = Array.from(
    root.querySelectorAll<HTMLAnchorElement>(
      'a[data-hovercard-type="user"], a[data-hovercard-type="organization"]',
    ),
  );

  for (const a of anchors) {
    const href = a.getAttribute('href') || '';
    const m = href.match(/^\/([A-Za-z0-9-_.]+)$/);
    if (!m) {
      continue;
    }
    const username = m[1];
    const key = username.toLowerCase();
    const hovercardType = a.getAttribute('data-hovercard-type');
    const isOrgFromAttr = hovercardType === 'organization';

    const existing: ExtractedAccount = accounts.get(key) ?? {
      username,
      fullName: username,
      avatarUrl: `https://avatars.githubusercontent.com/${encodeURIComponent(username)}`,
      isOrganization: isOrgFromAttr,
    };

    if (isOrgFromAttr) {
      existing.isOrganization = true;
    }

    const img = a.querySelector<HTMLImageElement>('img.avatar');
    if (img) {
      const src = img.getAttribute('src');
      if (src) {
        existing.avatarUrl = src;
      }
      if (!img.classList.contains('avatar-user') && hovercardType !== 'user') {
        existing.isOrganization = true;
      }
    }

    const primarySpan = a.querySelector<HTMLElement>('.Link--primary');
    const displayName = (primarySpan?.textContent || '').trim();
    if (displayName) {
      existing.fullName = displayName;
    }

    accounts.set(key, existing);
  }

  return Array.from(accounts.values());
}

export function getNextPage(doc: Document): string | null {
  const directNext = doc.querySelector<HTMLAnchorElement>(
    'a.next_page, a[rel="next"], .paginate-container a.next_page, .pagination a.next_page',
  );
  let nextHref = directNext?.getAttribute('href') ?? null;

  if (!nextHref) {
    const paginationLinks = Array.from(
      doc.querySelectorAll<HTMLAnchorElement>('.paginate-container a, .pagination a'),
    );
    const matchingLink = paginationLinks.find(link => {
      const label = (link.textContent || '').trim().toLowerCase();
      const aria = (link.getAttribute('aria-label') || '').trim().toLowerCase();
      return label === 'next' || aria.includes('next');
    });
    nextHref = matchingLink?.getAttribute('href') ?? null;
  }

  if (!nextHref) {
    return null;
  }
  if (nextHref.startsWith('http')) {
    const parsed = new URL(nextHref);
    return parsed.pathname + parsed.search;
  }
  return nextHref;
}

async function getAllAccounts(
  listPath: string,
  baseProgress: number,
  spanProgress: number,
  options?: ScanOptions,
): Promise<Map<string, ExtractedAccount>> {
  const result = new Map<string, ExtractedAccount>();
  let path: string | null = listPath;
  const visitedPaths = new Set<string>();

  for (let guard = 0; guard < 100 && path; guard++) {
    if (visitedPaths.has(path)) {
      break;
    }
    visitedPaths.add(path);
    await waitWhilePaused(options);
    const doc = await fetchHtml(path, options?.signal);
    extractAccountsFromDoc(doc).forEach(acc => {
      result.set(acc.username.toLowerCase(), acc);
    });
    const progressEstimate = Math.min(
      baseProgress + spanProgress - 2,
      baseProgress + Math.round(((guard + 1) / Math.max(guard + 2, 4)) * spanProgress),
    );
    options?.onProgress?.(progressEstimate);
    const next = getNextPage(doc);
    if (!next) {
      break;
    }
    path = next;
  }
  options?.onProgress?.(baseProgress + spanProgress);
  return result;
}

export async function scanGithubNetwork(options?: ScanOptions): Promise<GithubNetworkScanResult> {
  const login = getCurrentGithubLogin();
  options?.onProgress?.(5);
  const followingMap = await getAllAccounts(`/${encodeURIComponent(login)}?tab=following`, 5, 45, options);
  const followersMap = await getAllAccounts(`/${encodeURIComponent(login)}?tab=followers`, 50, 45, options);

  const users: UserNode[] = [];
  followingMap.forEach((acc, lowerKey) => {
    users.push({
      id: acc.username,
      username: acc.username,
      full_name: acc.fullName,
      profile_pic_url: acc.avatarUrl,
      is_private: false,
      is_verified: false,
      is_organization: acc.isOrganization,
      follows_viewer: !acc.isOrganization && followersMap.has(lowerKey),
      followed_by_viewer: true,
      requested_by_viewer: false,
      reel: {
        id: acc.username,
        expiring_at: 0,
        has_pride_media: false,
        latest_reel_media: 0,
        seen: null,
        owner: {
          __typename: 0 as unknown as any,
          id: acc.username,
          profile_pic_url: acc.avatarUrl,
          username: acc.username,
        },
      },
    });
  });

  options?.onProgress?.(100);
  return {
    users,
    followersCount: followersMap.size,
  };
}

export async function scanGithubUsers(options?: ScanOptions): Promise<readonly UserNode[]> {
  const res = await scanGithubNetwork(options);
  return res.users;
}

function getGithubCsrfToken(): string | null {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]');
  return meta && meta.content ? meta.content : null;
}

export async function unfollowGithubUser(username: string): Promise<void> {
  const token = getGithubCsrfToken();
  const params = new URLSearchParams();
  params.set('target', username);
  if (token) {
    const res = await fetch(`${location.origin}/users/unfollow`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'x-requested-with': 'XMLHttpRequest',
        'x-csrf-token': token,
      },
      body: params.toString(),
    });
    if (res.ok) {
      return;
    }
  }

  try {
    const htmlRes = await fetch(`${location.origin}/${encodeURIComponent(username)}`, {
      credentials: 'include',
    });
    if (!htmlRes.ok) {
      throw new Error(`profile HTTP ${htmlRes.status}`);
    }
    const html = await htmlRes.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const form = doc.querySelector<HTMLFormElement>(
      'form[action*="/users/unfollow"], form[action*="unfollow"]',
    );
    if (!form) {
      throw new Error('unfollow form not found');
    }
    const action = form.getAttribute('action') || '/users/unfollow';
    const auth =
      form.querySelector<HTMLInputElement>('input[name="authenticity_token"]')?.value || token || '';
    const target =
      form.querySelector<HTMLInputElement>('input[name="target"]')?.value || username;
    const body = new URLSearchParams();
    body.set('authenticity_token', auth);
    body.set('target', target);
    const formRes = await fetch(`${location.origin}${action}`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'x-requested-with': 'XMLHttpRequest',
        'x-csrf-token': auth,
      },
      body: body.toString(),
    });
    if (!formRes.ok) {
      throw new Error(`form HTTP ${formRes.status}`);
    }
  } catch (e) {
    throw new Error(`Unfollow ${username} failed: ${(e as Error).message}`);
  }
}
