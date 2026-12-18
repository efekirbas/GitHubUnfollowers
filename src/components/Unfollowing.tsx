import React from 'react';
import { getUnfollowLogForDisplay } from '../utils/utils';
import { State } from '../model/state';
import { AlertIcon, CheckIcon, ExternalLinkIcon, RefreshIcon } from './icons/ActionIcons';

interface UnfollowingProps {
  state: State;
  handleUnfollowFilter: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onBackToResults: () => void;
  onRescan: () => void;
}

export const Unfollowing = ({
  state,
  handleUnfollowFilter,
  onBackToResults,
  onRescan,
}: UnfollowingProps) => {
  if (state.status !== 'unfollowing') {
    return null;
  }

  const succeededCount = state.unfollowLog.filter(entry => entry.unfollowedSuccessfully).length;
  const failedCount = state.unfollowLog.length - succeededCount;
  const isFinished = state.unfollowLog.length === state.selectedResults.length;
  const displayedLogs = getUnfollowLogForDisplay(state.unfollowLog, state.searchTerm, state.filter);

  return (
    <section className='workspace-layout'>
      <aside className='app-sidebar'>
        <div className='sidebar-section'>
          <p className='sidebar-heading'>Log filter</p>
          <div className='filter-group'>
            <label className='filter-row'>
              <input
                type='checkbox'
                name='showSucceeded'
                checked={state.filter.showSucceeded}
                onChange={handleUnfollowFilter}
              />
              <span>Succeeded</span>
            </label>
            <label className='filter-row'>
              <input
                type='checkbox'
                name='showFailed'
                checked={state.filter.showFailed}
                onChange={handleUnfollowFilter}
              />
              <span>Failed</span>
            </label>
          </div>
        </div>

        <div className='sidebar-stats'>
          <div className='stat-row'>
            <span className='stat-label'>Processed</span>
            <span className='stat-value iu-tabular'>
              {state.unfollowLog.length} / {state.selectedResults.length}
            </span>
          </div>
          <div className='stat-row'>
            <span className='stat-label'>Succeeded</span>
            <span className='stat-value iu-tabular stat-value--positive'>{succeededCount}</span>
          </div>
          <div className='stat-row'>
            <span className='stat-label'>Failed</span>
            <span className='stat-value iu-tabular stat-value--danger'>{failedCount}</span>
          </div>
        </div>

        {isFinished && (
          <div className='sidebar-footer-action sidebar-footer-stack'>
            <button
              type='button'
              className='iu-btn iu-btn--primary iu-btn--full'
              onClick={onBackToResults}
            >
              Back to list
            </button>
            <button
              type='button'
              className='iu-btn iu-btn--secondary iu-btn--full'
              onClick={onRescan}
            >
              <RefreshIcon />
              <span>Rescan from GitHub</span>
            </button>
          </div>
        )}
      </aside>

      <article className='unfollow-log-container'>
        {isFinished ? (
          <div className='status-banner status-banner--success status-banner--spread' role='status'>
            <span className='status-banner-main'>
              <CheckIcon />
              <span>
                Unfollow batch complete: {succeededCount} succeeded, {failedCount} failed
              </span>
            </span>
            <button
              type='button'
              className='iu-btn iu-btn--secondary iu-btn--sm'
              onClick={onBackToResults}
            >
              Back to list
            </button>
          </div>
        ) : (
          <div className='status-banner' role='status'>
            <span className='iu-status-dot iu-status-dot--live' aria-hidden='true' />
            <span>
              Unfollowing selected accounts ({state.unfollowLog.length} / {state.selectedResults.length})
            </span>
          </div>
        )}

        {displayedLogs.length === 0 ? (
          <div className='empty-state'>
            <h3>No log entries match the active filters</h3>
            <p>Toggle Succeeded or Failed filters or clear your search query.</p>
          </div>
        ) : (
          <div className='log-list'>
            {displayedLogs.map((entry, index) => (
              <div className='log-row' key={entry.user.id}>
                <div className='log-row-main'>
                  <span className={`log-status ${entry.unfollowedSuccessfully ? 'log-status--ok' : 'log-status--err'}`}>
                    {entry.unfollowedSuccessfully ? <CheckIcon /> : <AlertIcon />}
                    <span>{entry.unfollowedSuccessfully ? 'Unfollowed' : 'Failed'}</span>
                  </span>
                  <a
                    className='username-link'
                    target='_blank'
                    href={`/${entry.user.username}`}
                    rel='noreferrer'
                  >
                    <span>@{entry.user.username}</span>
                    <ExternalLinkIcon />
                  </a>
                </div>
                <span className='log-index iu-tabular'>
                  {index + 1} / {state.selectedResults.length}
                </span>
              </div>
            ))}
          </div>
        )}
      </article>
    </section>
  );
};
