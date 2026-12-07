import React, { ChangeEvent } from 'react';
import { State } from '../model/state';
import { assertUnreachable, copyListToClipboard, getCurrentPageUnfollowers, getUsersForDisplay } from '../utils/utils';
import { SettingMenu } from './SettingMenu';
import { SettingIcon } from './icons/SettingIcon';
import { CloseIcon, CopyIcon, SearchIcon } from './icons/ActionIcons';
import { Timings } from '../model/timings';
import { Logo } from './icons/Logo';
import { UserNode } from '../model/user';

interface ToolBarProps {
  isActiveProcess: boolean;
  state: State;
  setState: (state: State) => void;
  toggleAllUsers: (e: ChangeEvent<HTMLInputElement>) => void;
  toggleCurrentePageUsers: (e: ChangeEvent<HTMLInputElement>) => void;
  currentTimings: Timings;
  setTimings: (timings: Timings) => void;
  whitelistedUsers: readonly UserNode[];
  onWhitelistUpdate: (users: readonly UserNode[]) => void;
  settingMenuOpen: boolean;
  setSettingMenuOpen: (open: boolean) => void;
  onNotify: (text: string, style?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const Toolbar = ({
  isActiveProcess,
  state,
  setState,
  toggleAllUsers,
  toggleCurrentePageUsers,
  currentTimings,
  setTimings,
  whitelistedUsers,
  onWhitelistUpdate,
  settingMenuOpen,
  setSettingMenuOpen,
  onNotify,
}: ToolBarProps) => {
  const displayedUsers =
    state.status === 'scanning'
      ? getUsersForDisplay(
          state.results,
          state.whitelistedResults,
          state.currentTab,
          state.searchTerm,
          state.filter,
        )
      : [];

  const pageUsers =
    state.status === 'scanning' ? getCurrentPageUnfollowers(displayedUsers, state.page) : [];

  const allPageSelected =
    state.status === 'scanning' &&
    pageUsers.length > 0 &&
    pageUsers.every(u => state.selectedResults.some(s => s.id === u.id));

  const allDisplayedSelected =
    state.status === 'scanning' &&
    displayedUsers.length > 0 &&
    state.selectedResults.length === displayedUsers.length;

  const handleBrandClick = () => {
    if (isActiveProcess) {
      return;
    }
    if (state.status !== 'initial') {
      setState({ status: 'initial' });
    }
  };

  const handleCopyList = async () => {
    if (state.status !== 'scanning') {
      return;
    }
    if (displayedUsers.length === 0) {
      onNotify('No displayed accounts to copy', 'info');
      return;
    }
    try {
      await copyListToClipboard(displayedUsers);
      onNotify(`Copied ${displayedUsers.length} usernames to clipboard`, 'success');
    } catch (e) {
      onNotify(`Clipboard write failed: ${(e as Error).message}`, 'error');
    }
  };

  return (
    <header className='app-header'>
      {isActiveProcess && (
        <progress
          className='progressbar'
          value={state.status !== 'initial' ? state.percentage : 0}
          max={100}
          aria-label='Operation progress'
        />
      )}
      <div className='app-header-content'>
        <button
          type='button'
          className='logo-btn'
          onClick={handleBrandClick}
          disabled={isActiveProcess}
          title={state.status === 'initial' ? 'GitHub Unfollowers' : 'Return to start view'}
        >
          <Logo size={30} />
          <span className='logo-text'>GitHub Unfollowers</span>
        </button>

        {state.status !== 'initial' && (
          <div className='search-wrap'>
            <span className='search-icon' aria-hidden='true'>
              <SearchIcon />
            </span>
            <input
              type='search'
              className='search-bar'
              placeholder='Filter by username'
              aria-label='Filter accounts by username'
              value={state.searchTerm}
              onChange={e => {
                switch (state.status) {
                  case 'scanning':
                    return setState({
                      ...state,
                      page: 1,
                      searchTerm: e.currentTarget.value,
                    });
                  case 'unfollowing':
                    return setState({
                      ...state,
                      searchTerm: e.currentTarget.value,
                    });
                  default:
                    assertUnreachable(state);
                }
              }}
            />
            {state.searchTerm !== '' && (
              <button
                type='button'
                className='search-clear-btn'
                aria-label='Clear search'
                onClick={() => {
                  switch (state.status) {
                    case 'scanning':
                      setState({ ...state, page: 1, searchTerm: '' });
                      break;
                    case 'unfollowing':
                      setState({ ...state, searchTerm: '' });
                      break;
                    default:
                      assertUnreachable(state);
                  }
                }}
              >
                <CloseIcon />
              </button>
            )}
          </div>
        )}

        <div className='header-actions'>
          {state.status === 'scanning' && (
            <>
              <label className='select-toggle-label' title='Select all accounts on the current page'>
                <input
                  type='checkbox'
                  disabled={state.percentage < 100}
                  checked={allPageSelected}
                  onChange={toggleCurrentePageUsers}
                />
                <span>Page</span>
              </label>

              <label className='select-toggle-label' title='Select all filtered accounts across all pages'>
                <input
                  type='checkbox'
                  disabled={state.percentage < 100}
                  checked={allDisplayedSelected}
                  onChange={toggleAllUsers}
                />
                <span>All</span>
              </label>

              <button
                type='button'
                className='iu-btn iu-btn--secondary iu-btn--sm'
                onClick={handleCopyList}
                disabled={state.percentage < 100}
              >
                <CopyIcon />
                <span>Copy list</span>
              </button>
            </>
          )}

          {state.status === 'initial' && (
            <>
              <button
                type='button'
                className='iu-btn iu-btn--ghost iu-btn--sm'
                onClick={() => location.reload()}
              >
                Exit to GitHub
              </button>
              <SettingIcon onClickLogo={() => setSettingMenuOpen(true)} />
            </>
          )}
        </div>
      </div>

      {settingMenuOpen && (
        <SettingMenu
          setSettingState={setSettingMenuOpen}
          currentTimings={currentTimings}
          setTimings={setTimings}
          whitelistedUsers={whitelistedUsers}
          onWhitelistUpdate={onWhitelistUpdate}
        />
      )}
    </header>
  );
};
