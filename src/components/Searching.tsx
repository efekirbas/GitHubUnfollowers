import React, { useState } from 'react';
import { assertUnreachable, getCurrentPageUnfollowers, getMaxPage, getUsersForDisplay } from '../utils/utils';
import { State } from '../model/state';
import { UserNode } from '../model/user';
import { WHITELISTED_RESULTS_STORAGE_KEY } from '../constants/constants';
import { AlertIcon, ChevronLeftIcon, ChevronRightIcon, ExternalLinkIcon } from './icons/ActionIcons';

export interface SearchingProps {
  state: State;
  setState: (state: State) => void;
  scanningPaused: boolean;
  pauseScan: () => void;
  handleScanFilter: (e: React.ChangeEvent<HTMLInputElement>) => void;
  toggleUser: (checked: boolean, user: UserNode) => void;
  onRetryScan: () => void;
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
  UserCheckIcon,
  UserUncheckIcon,
}: SearchingProps) => {
  const [confirmUnfollow, setConfirmUnfollow] = useState(false);

  if (state.status !== 'scanning') {
    return null;
  }

  const usersForDisplay = getUsersForDisplay(
    state.results,
    state.whitelistedResults,
    state.currentTab,
    state.searchTerm,
    state.filter,
  );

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
        whitelistedResults = state.whitelistedResults.filter(result => result.id !== user.id);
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
      ...state,
      status: 'unfollowing',
      percentage: 0,
      unfollowLog: [],
      filter: {
        showSucceeded: true,
        showFailed: true,
      },
    });
  };

  return (
    <section className='workspace-layout'>
      <aside className='app-sidebar'>
        <div className='sidebar-section'>
          <p className='sidebar-heading'>Filters</p>
          <div className='filter-group'>
            <label className='filter-row'>
              <input
                type='checkbox'
                name='showNonFollowers'
                checked={state.filter.showNonFollowers}
                onChange={handleScanFilter}
              />
              <span>Non-followers</span>
            </label>
            <label className='filter-row'>
              <input
                type='checkbox'
                name='showFollowers'
                checked={state.filter.showFollowers}
                onChange={handleScanFilter}
              />
              <span>Mutual followers</span>
            </label>
          </div>
        </div>

        <div className='sidebar-stats'>
          <div className='stat-row'>
            <span className='stat-label'>Displayed</span>
            <span className='stat-value iu-tabular'>{usersForDisplay.length}</span>
          </div>
          <div className='stat-row'>
            <span className='stat-label'>Following total</span>
            <span className='stat-value iu-tabular'>{state.results.length}</span>
          </div>
          <div className='stat-row'>
            <span className='stat-label'>Whitelisted</span>
            <span className='stat-value iu-tabular'>{state.whitelistedResults.length}</span>
          </div>
          <div className='stat-row'>
            <span className='stat-label'>Selected</span>
            <span className='stat-value iu-tabular stat-value--accent'>{state.selectedResults.length}</span>
          </div>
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
              <span>Unfollow {state.selectedResults.length} selected {state.selectedResults.length === 1 ? 'account' : 'accounts'}?</span>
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
            <span className='iu-status-dot' aria-hidden='true' />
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
                  ? 'No whitelisted accounts match the active filters'
                  : 'No matching non-followers found'}
            </h3>
            <p>
              {state.searchTerm !== ''
                ? 'Clear the search filter or switch tabs to inspect other accounts.'
                : state.currentTab === 'whitelisted'
                  ? 'Use the whitelist button on any account row to keep it protected.'
                  : 'All scanned accounts matching your active filters follow you back or are whitelisted.'}
            </p>
            {state.searchTerm !== '' && (
              <button
                type='button'
                className='iu-btn iu-btn--secondary iu-btn--sm'
                onClick={() => setState({ ...state, searchTerm: '', page: 1 })}
              >
                Clear search
              </button>
            )}
          </div>
        )}

        <div className='results-list'>
          {pageUsers.map(user => {
            const firstLetter = user.username.substring(0, 1).toUpperCase();
            const isChecked = state.selectedResults.some(s => s.id === user.id);
            const showHeader = firstLetter !== currentLetter;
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
                        className='avatar'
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
                          <span>@{user.username}</span>
                          <ExternalLinkIcon />
                        </a>
                      </div>
                      <span className='user-status-sub'>
                        {user.follows_viewer ? 'Follows you' : 'Does not follow back'}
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
