import { UserNode } from './user';
import { ScanningTab } from './scanning-tab';
import { ScanningFilter } from './scanning-filter';
import { UnfollowLogEntry } from './unfollow-log-entry';
import { UnfollowFilter } from './unfollow-filter';

interface ScanningState {
  readonly status: 'scanning';
  readonly page: number;
  readonly currentTab: ScanningTab;
  readonly searchTerm: string;
  readonly percentage: number;
  readonly results: readonly UserNode[];
  readonly followersCount?: number;
  readonly whitelistedResults: readonly UserNode[];
  readonly selectedResults: readonly UserNode[];
  readonly filter: ScanningFilter;
  readonly scanError?: string;
}

interface UnfollowingState {
  readonly status: 'unfollowing';
  readonly searchTerm: string;
  readonly percentage: number;
  readonly selectedResults: readonly UserNode[];
  readonly unfollowLog: readonly UnfollowLogEntry[];
  readonly filter: UnfollowFilter;
  readonly previousResults: readonly UserNode[];
  readonly followersCount?: number;
  readonly whitelistedResults: readonly UserNode[];
  readonly previousTab: ScanningTab;
  readonly previousScanFilter: ScanningFilter;
}

export type State = { readonly status: 'initial' } | ScanningState | UnfollowingState;
