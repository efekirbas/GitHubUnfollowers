import React, { ChangeEvent } from 'react';
import { State } from '../model/state';
import { assertUnreachable, copyListToClipboard, getUsersForDisplay } from '../utils/utils';
import { SettingIcon } from './icons/SettingIcon';
import { CloseIcon, CopyIcon, MoonIcon, RefreshIcon, SearchIcon, SunIcon } from './icons/ActionIcons';
import { Logo } from './icons/Logo';

interface ToolBarProps {
  isActiveProcess: boolean;
  state: State;
  setState: (state: State) => void;
  toggleAllUsers: (e: ChangeEvent<HTMLInputElement>) => void;
  onRescan: () => void;
  onOpenSettings: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onNotify: (text: string, style?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const Toolbar = ({
  isActiveProcess,
  state,
  setState,
  toggleAllUsers,
  onRescan,
  onOpenSettings,
  theme,
  onToggleTheme,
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

  const allDisplayedSelected =
    state.status === 'scanning' &&
    displayedUsers.length > 0 &&
    displayedUsers.every(u => state.selectedResults.some(s => s.id === u.id));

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

  const nextThemeLabel = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';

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
              <label className='select-toggle-label' title='Select all filtered accounts'>
                <input
                  type='checkbox'
                  disabled={state.percentage < 100 || displayedUsers.length === 0}
                  checked={allDisplayedSelected}
                  onChange={toggleAllUsers}
                />
                <span>Select all</span>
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

              <button
                type='button'
                className='iu-btn iu-btn--secondary iu-btn--sm'
                onClick={onRescan}
                disabled={isActiveProcess}
                title='Rescan GitHub following and followers'
              >
                <RefreshIcon />
                <span>Rescan</span>
              </button>
            </>
          )}

          {state.status === 'initial' && (
            <button
              type='button'
              className='iu-btn iu-btn--ghost iu-btn--sm'
              onClick={() => location.reload()}
            >
              Exit to GitHub
            </button>
          )}

          <button
            type='button'
            className='iu-icon-btn'
            onClick={onToggleTheme}
            aria-label={nextThemeLabel}
            title={nextThemeLabel}
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </button>

          {state.status !== 'unfollowing' && (
            <SettingIcon onClickLogo={onOpenSettings} />
          )}
        </div>
      </div>
    </header>
  );
};
