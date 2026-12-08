import React, { ChangeEvent, useEffect, useRef, useState } from 'react';
// eslint-disable-next-line react/no-deprecated
import { render } from 'react-dom';
import './styles.scss';

import { UserNode } from './model/user';
import { Toast } from './components/Toast';
import { UserCheckIcon } from './components/icons/UserCheckIcon';
import { UserUncheckIcon } from './components/icons/UserUncheckIcon';
import {
  DEFAULT_TIME_BETWEEN_SEARCH_CYCLES,
  DEFAULT_TIME_BETWEEN_UNFOLLOWS,
  DEFAULT_TIME_TO_WAIT_AFTER_FIVE_SEARCH_CYCLES,
  DEFAULT_TIME_TO_WAIT_AFTER_FIVE_UNFOLLOWS,
  GITHUB_HOSTNAME,
} from './constants/constants';
import {
  assertUnreachable,
  getUsersForDisplay,
} from './utils/utils';
import { scanGithubNetwork, unfollowGithubUser } from './utils/github';
import { NotSearching } from './components/NotSearching';
import { State } from './model/state';
import { Searching } from './components/Searching';
import { Toolbar } from './components/Toolbar';
import { SettingMenu } from './components/SettingMenu';
import { Unfollowing } from './components/Unfollowing';
import { Timings } from './model/timings';
import { loadWhitelist, saveWhitelist } from './utils/whitelist-manager';

type ThemeMode = 'dark' | 'light';
const THEME_STORAGE_KEY = 'iu_theme';

function detectInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }

  const ghColorMode = document.documentElement.getAttribute('data-color-mode');
  if (ghColorMode === 'light') {
    return 'light';
  }
  if (ghColorMode === 'dark') {
    return 'dark';
  }
  if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: light)').matches) {
    return 'light';
  }
  return 'dark';
}

const INITIAL_DETECTED_THEME: ThemeMode = detectInitialTheme();

interface ToastState {
  readonly show: boolean;
  readonly text?: string;
  readonly style?: 'success' | 'error' | 'warning' | 'info';
}

function App() {
  const [state, setState] = useState<State>({
    status: 'initial',
  });
  const [theme, setTheme] = useState<ThemeMode>(INITIAL_DETECTED_THEME);
  const [settingMenuOpen, setSettingMenuOpen] = useState(false);
  const [scanningPaused, setScanningPaused] = useState(false);
  const scanningPausedRef = useRef(false);
  const [scanAttempt, setScanAttempt] = useState(0);
  const executedScanRef = useRef(0);

  const [toast, setToast] = useState<ToastState>({
    show: false,
  });
  const toastTimerRef = useRef<number | null>(null);

  const [timings, setTimings] = useState<Timings>({
    timeBetweenSearchCycles: DEFAULT_TIME_BETWEEN_SEARCH_CYCLES,
    timeToWaitAfterFiveSearchCycles: DEFAULT_TIME_TO_WAIT_AFTER_FIVE_SEARCH_CYCLES,
    timeBetweenUnfollows: DEFAULT_TIME_BETWEEN_UNFOLLOWS,
    timeToWaitAfterFiveUnfollows: DEFAULT_TIME_TO_WAIT_AFTER_FIVE_UNFOLLOWS,
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-iu-theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const showToast = (text: string, style: 'success' | 'error' | 'warning' | 'info' = 'info') => {
    setToast({ show: true, text, style });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast({ show: false });
    }, 3600);
  };

  const pauseScan = () => {
    scanningPausedRef.current = !scanningPausedRef.current;
    setScanningPaused(scanningPausedRef.current);
  };

  let isActiveProcess: boolean;
  switch (state.status) {
    case 'initial':
      isActiveProcess = false;
      break;
    case 'scanning':
      isActiveProcess = state.percentage < 100 && !state.scanError;
      break;
    case 'unfollowing':
      isActiveProcess = state.percentage < 100;
      break;
    default:
      assertUnreachable(state);
  }

  const onScan = () => {
    if (state.status !== 'initial') {
      return;
    }
    scanningPausedRef.current = false;
    setScanningPaused(false);
    const whitelistedResults = loadWhitelist();
    setScanAttempt(prev => prev + 1);
    setState({
      status: 'scanning',
      page: 1,
      searchTerm: '',
      currentTab: 'non_whitelisted',
      percentage: 0,
      results: [],
      selectedResults: [],
      whitelistedResults,
      filter: {
        showNonFollowers: true,
        showFollowers: false,
        showVerified: true,
        showPrivate: true,
        showWithOutProfilePicture: true,
        showOrganizations: false,
      },
    });
  };

  const onRescan = () => {
    if (isActiveProcess) {
      return;
    }
    scanningPausedRef.current = false;
    setScanningPaused(false);
    const whitelistedResults =
      state.status === 'scanning' || state.status === 'unfollowing'
        ? state.whitelistedResults
        : loadWhitelist();

    setScanAttempt(prev => prev + 1);

    if (state.status === 'scanning') {
      setState({
        ...state,
        page: 1,
        percentage: 0,
        results: [],
        selectedResults: [],
        whitelistedResults,
        scanError: undefined,
      });
      return;
    }

    if (state.status === 'unfollowing') {
      setState({
        status: 'scanning',
        page: 1,
        searchTerm: '',
        currentTab: state.previousTab,
        percentage: 0,
        results: [],
        selectedResults: [],
        whitelistedResults,
        filter: state.previousScanFilter,
      });
    }
  };

  const onBackToResults = () => {
    if (state.status !== 'unfollowing') {
      return;
    }
    const unfollowedLowerIds = new Set(
      state.unfollowLog
        .filter(entry => entry.unfollowedSuccessfully)
        .map(entry => entry.user.id.toLowerCase()),
    );
    const updatedResults = state.previousResults.filter(
      user => !unfollowedLowerIds.has(user.id.toLowerCase()),
    );
    setState({
      status: 'scanning',
      page: 1,
      searchTerm: '',
      currentTab: state.previousTab,
      percentage: 100,
      results: updatedResults,
      followersCount: state.followersCount,
      whitelistedResults: state.whitelistedResults,
      selectedResults: [],
      filter: state.previousScanFilter,
    });
  };

  const handleScanFilter = (e: ChangeEvent<HTMLInputElement>) => {
    if (state.status !== 'scanning') {
      return;
    }
    const hadSelection = state.selectedResults.length > 0;
    setState({
      ...state,
      page: 1,
      selectedResults: [],
      filter: {
        ...state.filter,
        [e.currentTarget.name]: e.currentTarget.checked,
      },
    });
    if (hadSelection) {
      showToast('Filter updated and previous selection cleared', 'info');
    }
  };

  const handleUnfollowFilter = (e: ChangeEvent<HTMLInputElement>) => {
    if (state.status !== 'unfollowing') {
      return;
    }
    setState({
      ...state,
      filter: {
        ...state.filter,
        [e.currentTarget.name]: e.currentTarget.checked,
      },
    });
  };

  const toggleUser = (newStatus: boolean, user: UserNode) => {
    if (state.status !== 'scanning') {
      return;
    }
    if (newStatus) {
      if (state.selectedResults.some(s => s.id === user.id)) {
        return;
      }
      setState({
        ...state,
        selectedResults: [...state.selectedResults, user],
      });
    } else {
      setState({
        ...state,
        selectedResults: state.selectedResults.filter(result => result.id !== user.id),
      });
    }
  };

  const toggleAllUsers = (e: ChangeEvent<HTMLInputElement>) => {
    if (state.status !== 'scanning') {
      return;
    }
    if (e.currentTarget.checked) {
      setState({
        ...state,
        selectedResults: getUsersForDisplay(
          state.results,
          state.whitelistedResults,
          state.currentTab,
          state.searchTerm,
          state.filter,
        ),
      });
    } else {
      setState({
        ...state,
        selectedResults: [],
      });
    }
  };

  const onWhitelistUpdate = (updatedWhitelist: readonly UserNode[]) => {
    saveWhitelist(updatedWhitelist);
    if (state.status === 'scanning') {
      const whiteIds = new Set(updatedWhitelist.map(u => u.id.toLowerCase()));
      setState({
        ...state,
        whitelistedResults: updatedWhitelist,
        selectedResults: state.selectedResults.filter(s => !whiteIds.has(s.id.toLowerCase())),
      });
    } else if (state.status === 'unfollowing') {
      setState({
        ...state,
        whitelistedResults: updatedWhitelist,
      });
    }
  };

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isActiveProcess) {
        return;
      }
      e.preventDefault();
      e.returnValue = 'Changes you made may not be saved.';
      return 'Changes you made may not be saved.';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isActiveProcess]);

  useEffect(() => {
    if (state.status !== 'scanning' || scanAttempt === 0 || executedScanRef.current === scanAttempt) {
      return;
    }
    executedScanRef.current = scanAttempt;
    const controller = new AbortController();

    const scan = async () => {
      if (location.hostname !== GITHUB_HOSTNAME) {
        setState(prev => {
          if (prev.status !== 'scanning') {
            return prev;
          }
          return { ...prev, scanError: 'This tool only runs on github.com' };
        });
        return;
      }

      try {
        const scanResult = await scanGithubNetwork({
          signal: controller.signal,
          isPaused: () => scanningPausedRef.current,
          onProgress: pct => {
            setState(prev => {
              if (prev.status !== 'scanning' || prev.percentage >= 100) {
                return prev;
              }
              return { ...prev, percentage: pct };
            });
          },
        });
        if (controller.signal.aborted) {
          return;
        }
        setState(prev => {
          if (prev.status !== 'scanning') {
            return prev;
          }
          return {
            ...prev,
            results: scanResult.users,
            followersCount: scanResult.followersCount,
            percentage: 100,
            scanError: undefined,
          };
        });
        showToast(
          `Scan complete — ${scanResult.users.length} following, ${scanResult.followersCount} followers`,
          'success',
        );
      } catch (e) {
        if (controller.signal.aborted) {
          return;
        }
        const message = (e as Error).message || 'Unknown error while scanning';
        setState(prev => {
          if (prev.status !== 'scanning') {
            return prev;
          }
          return { ...prev, scanError: message };
        });
        showToast(`Scan failed: ${message}`, 'error');
      }
    };

    scan();
    return () => controller.abort();
  }, [state.status, scanAttempt]);

  useEffect(() => {
    if (state.status !== 'unfollowing') {
      return;
    }
    const controller = new AbortController();

    const unfollow = async () => {
      if (location.hostname !== GITHUB_HOSTNAME) {
        return;
      }
      let counter = 0;
      for (const user of state.selectedResults) {
        if (controller.signal.aborted) {
          return;
        }
        counter += 1;
        const percentage = Math.round((counter / state.selectedResults.length) * 100);
        try {
          await unfollowGithubUser(user.username);
          // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
          if (controller.signal.aborted) {
            return;
          }
          setState(prev => {
            if (prev.status !== 'unfollowing') {
              return prev;
            }
            return {
              ...prev,
              percentage,
              unfollowLog: [...prev.unfollowLog, { user, unfollowedSuccessfully: true }],
            };
          });
        } catch (e) {
          console.error(e);
          // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
          if (controller.signal.aborted) {
            return;
          }
          setState(prev => {
            if (prev.status !== 'unfollowing') {
              return prev;
            }
            return {
              ...prev,
              percentage,
              unfollowLog: [...prev.unfollowLog, { user, unfollowedSuccessfully: false }],
            };
          });
        }
      }
    };

    unfollow();
    return () => {
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.status]);

  let markup: React.JSX.Element;
  const currentWhitelisted =
    state.status === 'scanning' || state.status === 'unfollowing'
      ? state.whitelistedResults
      : loadWhitelist();

  switch (state.status) {
    case 'initial':
      markup = (
        <NotSearching
          onScan={onScan}
          whitelistedCount={currentWhitelisted.length}
        />
      );
      break;

    case 'scanning':
      markup = (
        <Searching
          state={state}
          handleScanFilter={handleScanFilter}
          toggleUser={toggleUser}
          pauseScan={pauseScan}
          setState={setState}
          scanningPaused={scanningPaused}
          onRetryScan={onRescan}
          onOpenSettings={() => setSettingMenuOpen(true)}
          UserCheckIcon={UserCheckIcon}
          UserUncheckIcon={UserUncheckIcon}
        />
      );
      break;

    case 'unfollowing':
      markup = (
        <Unfollowing
          state={state}
          handleUnfollowFilter={handleUnfollowFilter}
          onBackToResults={onBackToResults}
          onRescan={onRescan}
        />
      );
      break;

    default:
      assertUnreachable(state);
  }

  return (
    <main id='main' role='main' className='iu' data-theme={theme}>
      <div className='overlay'>
        <Toolbar
          state={state}
          setState={setState}
          isActiveProcess={isActiveProcess}
          toggleAllUsers={toggleAllUsers}
          onRescan={onRescan}
          onOpenSettings={() => setSettingMenuOpen(true)}
          theme={theme}
          onToggleTheme={toggleTheme}
          onNotify={showToast}
        />

        {markup}

        {settingMenuOpen && (
          <SettingMenu
            setSettingState={setSettingMenuOpen}
            currentTimings={timings}
            setTimings={setTimings}
            whitelistedUsers={currentWhitelisted}
            onWhitelistUpdate={onWhitelistUpdate}
          />
        )}

        {toast.show && (
          <Toast
            show={toast.show}
            style={toast.style}
            message={toast.text || ''}
            onClose={() => setToast({ show: false })}
          />
        )}
      </div>
    </main>
  );
}

if (location.hostname === GITHUB_HOSTNAME) {
  document.documentElement.setAttribute('data-iu-theme', INITIAL_DETECTED_THEME);
  document.title = 'GitHub Unfollowers';
  document.body.innerHTML = '';
  // eslint-disable-next-line react/no-deprecated
  render(<App />, document.body);
} else {
  alert('GitHub Unfollowers can only run on github.com.');
}
