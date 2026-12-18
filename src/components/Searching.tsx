import React, { useState } from 'react';
import { assertUnreachable, getCurrentPageUnfollowers, getMaxPage, getUsersForDisplay } from '../utils/utils';
import { State } from '../model/state';
import { UserNode } from '../model/user';
import { WHITELISTED_RESULTS_STORAGE_KEY } from '../constants/constants';
import { AlertIcon, ChevronLeftIcon, ChevronRightIcon, ExternalLinkIcon } from './icons/ActionIcons';

type RelationshipMode = 'non_followers' | 'all' | 'mutuals';

export interface SearchingProps {
  state: State;
  setState: (state: State) => void;
  scanningPaused: boolean;
  pauseScan: () => void;
  handleScanFilter: (e: React.ChangeEvent<HTMLInputElement>) => void;
  toggleUser: (checked: boolean, user: UserNode) => void;
  onRetryScan: () => void;
  onOpenSettings?: () => void;
  UserCheckIcon: React.FC;
  UserUncheckIcon: React.FC;
}

export const Searching = ({
  state,
  setState,
  scanningPaused,
  pauseScan,
  handleScanFilter,
  toggleUser,
  onRetryScan,
  onOpenSettings,
  UserCheckIcon,
  UserUncheckIcon,
}: SearchingProps) => {
  const [confirmUnfollow, setConfirmUnfollow] = useState(false);

  if (state.status !== 'scanning') {
    return null;
  }

  const relationshipMode: RelationshipMode =
    state.filter.showNonFollowers && state.filter.showFollowers
      ? 'all'
      : state.filter.showFollowers
        ? 'mutuals'
        : 'non_followers';

  const setRelationshipMode = (mode: RelationshipMode) => {
    const showNonFollowers = mode === 'non_followers' || mode === 'all';
    const showFollowers = mode === 'mutuals' || mode === 'all';
    if (
      state.filter.showNonFollowers === showNonFollowers &&
      state.filter.showFollowers === showFollowers
    ) {
      return;
    }
    setConfirmUnfollow(false);
    setState({
      ...state,
      page: 1,
      selectedResults: [],
      filter: {
        ...state.filter,
        showNonFollowers,
        showFollowers,
      },
    });
  };

  const usersForDisplay = getUsersForDisplay(
    state.results,
    state.whitelistedResults,
    state.currentTab,
    state.searchTerm,
    state.filter,
  );

  const nonFollowersModeCount = getUsersForDisplay(
    state.results,
    state.whitelistedResults,
    state.currentTab,
    state.searchTerm,
    { ...state.filter, showNonFollowers: true, showFollowers: false },
  ).length;

  const allFollowingModeCount = getUsersForDisplay(
    state.results,
    state.whitelistedResults,
    state.currentTab,
    state.searchTerm,
    { ...state.filter, showNonFollowers: true, showFollowers: true },
  ).length;

  const mutualsModeCount = getUsersForDisplay(
    state.results,
    state.whitelistedResults,
    state.currentTab,
    state.searchTerm,
    { ...state.filter, showNonFollowers: false, showFollowers: true },
  ).length;

  const organizationsTotal = state.results.filter(u => Boolean(u.is_organization)).length;

  const nonWhitelistedTotal = getUsersForDisplay(
    state.results,
    state.whitelistedResults,
    'non_whitelisted',
    state.searchTerm,
    state.filter,
  ).length;

  const whitelistedMatchingTotal = getUsersForDisplay(
    state.results,
    state.whitelistedResults,
    'whitelisted',
    state.searchTerm,
    state.filter,
  ).length;

  const maxPage = getMaxPage(usersForDisplay);
  const safePage = Math.min(state.page, maxPage);
  const pageUsers = getCurrentPageUnfollowers(usersForDisplay, safePage);
  const isScanning = state.percentage < 100 && !state.scanError;
  const includeOrganizations = Boolean(state.filter.showOrganizations);

  let currentLetter = '';
  const renderAlphabetHeading = (firstLetter: string) => {
    currentLetter = firstLetter;
    return <div className='alphabet-character'>{currentLetter}</div>;
  };

  const toggleWhitelistUser = (user: UserNode) => {
    let whitelistedResults: readonly UserNode[] = [];
    switch (state.currentTab) {
      case 'non_whitelisted':
        whitelistedResults = [...state.whitelistedResults, user];
        break;
      case 'whitelisted':
        whitelistedResults = state.whitelistedResults.filter(
          result => result.id.toLowerCase() !== user.id.toLowerCase(),
        );
        break;
      default:
        assertUnreachable(state.currentTab);
    }
    localStorage.setItem(WHITELISTED_RESULTS_STORAGE_KEY, JSON.stringify(whitelistedResults));
    setState({
      ...state,
      whitelistedResults,
      selectedResults: state.selectedResults.filter(s => s.id !== user.id),
    });
  };

  const startUnfollow = () => {
    if (state.selectedResults.length === 0) {
      return;
    }
    setConfirmUnfollow(false);
    setState({
      status: 'unfollowing',
      searchTerm: '',
      percentage: 0,
      selectedResults: state.selectedResults,
      unfollowLog: [],
      filter: {
        showSucceeded: true,
        showFailed: true,
      },
      previousResults: state.results,
      followersCount: state.followersCount,
      whitelistedResults: state.whitelistedResults,
      previousTab: state.currentTab,
      previousScanFilter: state.filter,
    });
  };

  return (
    <section className='workspace-layout'>
      <aside className='app-sidebar'>
        <div className='sidebar-section'>
          <p className='sidebar-heading'>View</p>
          <div className='mode-group' role='radiogroup' aria-label='Relationship view'>
            <button
              type='button'
              role='radio'
              aria-checked={relationshipMode === 'non_followers'}
              className={`mode-btn ${relationshipMode === 'non_followers' ? 'mode-btn--active' : ''}`}
              onClick={() => setRelationshipMode('non_followers')}
            >
              <span>Non-followers</span>
              <span className='mode-count iu-tabular'>{nonFollowersModeCount}</span>
            </button>
            <button
              type='button'
              role='radio'
              aria-checked={relationshipMode === 'all'}
              className={`mode-btn ${relationshipMode === 'all' ? 'mode-btn--active' : ''}`}
              onClick={() => setRelationshipMode('all')}
            >
              <span>All following</span>
              <span className='mode-count iu-tabular'>{allFollowingModeCount}</span>
            </button>
            <button
              type='button'
              role='radio'
              aria-checked={relationshipMode === 'mutuals'}
              className={`mode-btn ${relationshipMode === 'mutuals' ? 'mode-btn--active' : ''}`}
              onClick={() => setRelationshipMode('mutuals')}
            >
              <span>Mutuals</span>
              <span className='mode-count iu-tabular'>{mutualsModeCount}</span>
            </button>
          </div>
        </div>

        <div className='sidebar-section'>
          <p className='sidebar-heading'>Account types</p>
          <div className='filter-group'>
            <label className='filter-row filter-row--spread'>
              <span className='filter-row-left'>
                <input
                  type='checkbox'
                  name='showOrganizations'
                  checked={includeOrganizations}
                  onChange={handleScanFilter}
                />
                <span>Include organizations</span>
              </span>
              <span className='mode-count iu-tabular'>{organizationsTotal}</span>
            </label>
          </div>
        </div>

        <div className='sidebar-stats'>
          <div className='stat-row'>
            <span className='stat-label'>Displayed</span>
            <span className='stat-value iu-tabular'>{usersForDisplay.length}</span>
          </div>
          <div className='stat-row'>
            <span className='stat-label'>Following</span>
            <span className='stat-value iu-tabular'>{state.results.length}</span>
          </div>
          {state.followersCount !== undefined && (
            <div className='stat-row'>
              <span className='stat-label'>Followers</span>
              <span className='stat-value iu-tabular'>{state.followersCount}</span>
            </div>
          )}
          <div className='stat-row'>
            <span className='stat-label'>Whitelisted</span>
            <span className='stat-value iu-tabular'>{state.whitelistedResults.length}</span>
          </div>
          <div className='stat-row'>
            <span className='stat-label'>Selected</span>
            <span className='stat-value iu-tabular stat-value--accent'>{state.selectedResults.length}</span>
          </div>
          {onOpenSettings && (
            <button
              type='button'
              className='iu-btn iu-btn--secondary iu-btn--sm iu-btn--full sidebar-whitelist-btn'
              onClick={onOpenSettings}
            >
              Manage whitelist (JSON)
            </button>
          )}
        </div>

        {isScanning && (
          <div className='controls'>
            <button
              type='button'
              className='iu-btn iu-btn--secondary iu-btn--full'
              onClick={pauseScan}
            >
              {scanningPaused ? 'Resume scan' : 'Pause scan'}
            </button>
          </div>
        )}

        <div className='sidebar-pagination'>
          <span className='sidebar-heading'>Page</span>
          <div className='pagination-controls'>
            <button
              type='button'
              className='page-btn'
              disabled={safePage <= 1}
              aria-label='Previous page'
              onClick={() => {
                if (safePage > 1) {
                  setState({ ...state, page: safePage - 1 });
                }
              }}
            >
              <ChevronLeftIcon />
            </button>
            <span className='page-indicator iu-tabular'>
              {safePage} / {maxPage}
            </span>
            <button
              type='button'
              className='page-btn'
              disabled={safePage >= maxPage}
              aria-label='Next page'
              onClick={() => {
                if (safePage < maxPage) {
                  setState({ ...state, page: safePage + 1 });
                }
              }}
            >
              <ChevronRightIcon />
            </button>
          </div>
        </div>

        <div className='sidebar-footer-action'>
          {!confirmUnfollow ? (
            <button
              type='button'
              className='iu-btn iu-btn--danger iu-btn--full'
              disabled={state.selectedResults.length === 0 || isScanning}
              onClick={() => setConfirmUnfollow(true)}
            >
              Unfollow ({state.selectedResults.length})
            </button>
          ) : (
            <div className='inline-confirm-box inline-confirm-box--stacked' role='alert'>
              <span>
                Unfollow {state.selectedResults.length} selected{' '}
                {state.selectedResults.length === 1 ? 'account' : 'accounts'}?
              </span>
              <div className='inline-confirm-actions'>
                <button
                  type='button'
                  className='iu-btn iu-btn--secondary iu-btn--sm'
                  onClick={() => setConfirmUnfollow(false)}
                >
                  Cancel
                </button>
                <button
                  type='button'
                  className='iu-btn iu-btn--danger iu-btn--sm'
                  onClick={startUnfollow}
                >
                  Confirm
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>

      <article className='results-container'>
        <nav className='tabs-container' role='tablist' aria-label='Account whitelist filter'>
          <button
            type='button'
            role='tab'
            aria-selected={state.currentTab === 'non_whitelisted'}
            className={`tab ${state.currentTab === 'non_whitelisted' ? 'tab-active' : ''}`}
            onClick={() => {
              if (state.currentTab === 'non_whitelisted') {
                return;
              }
              setConfirmUnfollow(false);
              setState({
                ...state,
                page: 1,
                currentTab: 'non_whitelisted',
                selectedResults: [],
              });
            }}
          >
            <span>Non-whitelisted</span>
            <span className='tab-count iu-tabular'>{nonWhitelistedTotal}</span>
          </button>

          <button
            type='button'
            role='tab'
            aria-selected={state.currentTab === 'whitelisted'}
            className={`tab ${state.currentTab === 'whitelisted' ? 'tab-active' : ''}`}
            onClick={() => {
              if (state.currentTab === 'whitelisted') {
                return;
              }
              setConfirmUnfollow(false);
              setState({
                ...state,
                page: 1,
                currentTab: 'whitelisted',
                selectedResults: [],
              });
            }}
          >
            <span>Whitelisted</span>
            <span className='tab-count iu-tabular'>{whitelistedMatchingTotal}</span>
          </button>
        </nav>

        {isScanning && (
          <div className='status-banner' role='status'>
            <span className={`iu-status-dot ${scanningPaused ? 'iu-status-dot--warn' : 'iu-status-dot--live'}`} aria-hidden='true' />
            <span>
              {scanningPaused
                ? `Scan paused at ${state.percentage}%`
                : `Scanning GitHub following and followers (${state.percentage}%)`}
            </span>
          </div>
        )}

        {state.scanError && (
          <div className='error-banner' role='alert'>
            <div className='error-banner-text'>
              <AlertIcon />
              <span>{state.scanError}</span>
            </div>
            <button type='button' className='iu-btn iu-btn--secondary iu-btn--sm' onClick={onRetryScan}>
              Retry scan
            </button>
          </div>
        )}

        {isScanning && state.results.length === 0 && (
          <div className='skeleton-list' aria-hidden='true'>
            {[1, 2, 3, 4, 5].map(idx => (
              <div className='skeleton-row' key={idx}>
                <div className='skeleton-avatar' />
                <div className='skeleton-lines'>
                  <div className='skeleton-line skeleton-line--name' />
                  <div className='skeleton-line skeleton-line--sub' />
                </div>
              </div>
            ))}
          </div>
        )}

        {!isScanning && !state.scanError && usersForDisplay.length === 0 && (
          <div className='empty-state'>
            <h3>
              {state.searchTerm !== ''
                ? `No accounts match "${state.searchTerm}"`
                : state.currentTab === 'whitelisted'
                  ? 'No whitelisted accounts match the active view'
                  : relationshipMode === 'mutuals'
                    ? 'No mutual followers found'
                    : relationshipMode === 'all'
                      ? 'You are not following any matching accounts'
                      : 'No matching non-followers found'}
            </h3>
            <p>
              {state.searchTerm !== ''
                ? 'Clear the search filter or switch views to inspect other accounts.'
                : !includeOrganizations && organizationsTotal > 0
                  ? `${organizationsTotal} followed ${organizationsTotal === 1 ? 'organization is' : 'organizations are'} hidden by your Account types filter.`
                  : state.currentTab === 'whitelisted'
                    ? 'Use the whitelist button on any account row to keep it protected.'
                    : relationshipMode === 'non_followers' && state.results.length > 0
                      ? 'Everyone you follow follows you back. Switch to All following or Mutuals in the sidebar to view them.'
                      : 'Switch views in the sidebar to inspect other connections.'}
            </p>
            <div className='empty-state-actions'>
              {state.searchTerm !== '' && (
                <button
                  type='button'
                  className='iu-btn iu-btn--secondary iu-btn--sm'
                  onClick={() => setState({ ...state, searchTerm: '', page: 1 })}
                >
                  Clear search
                </button>
              )}
              {!includeOrganizations && organizationsTotal > 0 && (
                <button
                  type='button'
                  className='iu-btn iu-btn--secondary iu-btn--sm'
                  onClick={() =>
                    setState({
                      ...state,
                      page: 1,
                      filter: { ...state.filter, showOrganizations: true },
                    })
                  }
                >
                  Include organizations ({organizationsTotal})
                </button>
              )}
              {relationshipMode === 'non_followers' && state.results.length > 0 && allFollowingModeCount > 0 && (
                <button
                  type='button'
                  className='iu-btn iu-btn--secondary iu-btn--sm'
                  onClick={() => setRelationshipMode('all')}
                >
                  View all following ({allFollowingModeCount})
                </button>
              )}
            </div>
          </div>
        )}

        <div className='results-list'>
          {pageUsers.map(user => {
            const firstLetter = user.username.substring(0, 1).toUpperCase();
            const isChecked = state.selectedResults.some(s => s.id === user.id);
            const showHeader = firstLetter !== currentLetter;
            const hasDistinctDisplayName =
              Boolean(user.full_name) && user.full_name.toLowerCase() !== user.username.toLowerCase();

            return (
              <React.Fragment key={user.id}>
                {showHeader && renderAlphabetHeading(firstLetter)}
                <div className={`result-item ${isChecked ? 'result-item--selected' : ''}`}>
                  <label className='result-select-area'>
                    <input
                      className='account-checkbox'
                      type='checkbox'
                      checked={isChecked}
                      aria-label={`Select ${user.username}`}
                      onChange={e => toggleUser(e.currentTarget.checked, user)}
                    />
                    <div
                      className='avatar-container'
                      onClick={e => {
                        e.preventDefault();
                        e.stopPropagation();
                        toggleWhitelistUser(user);
                      }}
                    >
                      <img
                        className={`avatar ${user.is_organization ? 'avatar--org' : ''}`}
                        alt={`${user.username} avatar`}
                        src={user.profile_pic_url}
                        loading='lazy'
                      />
                    </div>
                    <div className='user-meta'>
                      <div className='user-name-line'>
                        <a
                          className='username-link'
                          target='_blank'
                          href={`/${user.username}`}
                          rel='noreferrer'
                          onClick={e => e.stopPropagation()}
                        >
                          {hasDistinctDisplayName ? (
                            <>
                              <span className='user-display-name'>{user.full_name}</span>
                              <span className='user-handle-muted'>@{user.username}</span>
                            </>
                          ) : (
                            <span>@{user.username}</span>
                          )}
                          <ExternalLinkIcon />
                        </a>
                        {user.is_organization && <span className='org-tag'>Org</span>}
                      </div>
                      <span className={`user-status-sub ${user.follows_viewer ? 'user-status-sub--mutual' : ''}`}>
                        {user.is_organization
                          ? 'Organization · cannot follow back'
                          : user.follows_viewer
                            ? 'Follows you'
                            : 'Does not follow back'}
                      </span>
                    </div>
                  </label>

                  <div className='result-row-actions'>
                    <button
                      type='button'
                      className={`iu-btn iu-btn--sm ${
                        state.currentTab === 'whitelisted' ? 'iu-btn--accent-soft' : 'iu-btn--secondary'
                      }`}
                      onClick={() => toggleWhitelistUser(user)}
                      title={
                        state.currentTab === 'non_whitelisted'
                          ? `Protect ${user.username} in whitelist`
                          : `Remove ${user.username} from whitelist`
                      }
                    >
                      {state.currentTab === 'non_whitelisted' ? <UserCheckIcon /> : <UserUncheckIcon />}
                      <span>{state.currentTab === 'non_whitelisted' ? 'Whitelist' : 'Remove'}</span>
                    </button>
                  </div>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </article>
    </section>
  );
};
