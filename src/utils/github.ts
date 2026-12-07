import { UserNode } from '../model/user';
import { sleep } from './utils';

export interface ScanOptions {
  readonly onProgress?: (percentage: number) => void;
  readonly isPaused?: () => boolean;
  readonly signal?: AbortSignal;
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

function extractUsernames(doc: Document): string[] {
  const usernames = new Set<string>();
  const anchors = Array.from(
    doc.querySelectorAll<HTMLAnchorElement>('a[data-hovercard-type="user"], a.Link--secondary, a.Link--primary'),
  );
  for (const a of anchors) {
    const href = a.getAttribute('href') || '';
    const m = href.match(/^\/([A-Za-z0-9-_.]+)$/);
    if (m) {
      usernames.add(m[1]);
    }
  }
  return Array.from(usernames);
}

function getNextPage(doc: Document): string | null {
  const nextEl = doc.querySelector<HTMLAnchorElement>(
    'a.next_page, a[rel="next"], .paginate-container a.next_page, .pagination a.next_page',
  );
  const next = nextEl?.getAttribute('href');
  if (!next) {
    return null;
  }
  if (next.startsWith('http')) {
    const parsed = new URL(next);
    return parsed.pathname + parsed.search;
  }
  return next;
}

async function getAllUsernames(
  listPath: string,
  baseProgress: number,
  spanProgress: number,
  options?: ScanOptions,
): Promise<Set<string>> {
  const result = new Set<string>();
  let path: string | null = listPath;
  for (let guard = 0; guard < 100 && path; guard++) {
    await waitWhilePaused(options);
    const doc = await fetchHtml(path, options?.signal);
    extractUsernames(doc).forEach(u => result.add(u));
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

export async function scanGithubUsers(options?: ScanOptions): Promise<readonly UserNode[]> {
  const login = getCurrentGithubLogin();
  options?.onProgress?.(5);
  const following = await getAllUsernames(`/${encodeURIComponent(login)}?tab=following`, 5, 45, options);
  const followers = await getAllUsernames(`/${encodeURIComponent(login)}?tab=followers`, 50, 45, options);

  const users: UserNode[] = [];
  Array.from(following).forEach(u => {
    users.push({
      id: u,
      username: u,
      full_name: u,
      profile_pic_url: `https://avatars.githubusercontent.com/${encodeURIComponent(u)}`,
      is_private: false,
      is_verified: false,
      follows_viewer: followers.has(u),
      followed_by_viewer: true,
      requested_by_viewer: false,
      reel: {
        id: u,
        expiring_at: 0,
        has_pride_media: false,
        latest_reel_media: 0,
        seen: null,
        owner: {
          __typename: 0 as unknown as any,
          id: u,
          profile_pic_url: `https://avatars.githubusercontent.com/${encodeURIComponent(u)}`,
          username: u,
        },
      },
    });
  });
  options?.onProgress?.(100);
  return users;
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
    const form = doc.querySelector<HTMLFormElement>('form[action*="/users/unfollow"]');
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
