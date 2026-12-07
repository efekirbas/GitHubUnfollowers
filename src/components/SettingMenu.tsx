import React, { useEffect, useState } from 'react';
import { Timings } from '../model/timings';
import { UserNode } from '../model/user';
import { WhitelistManager } from './WhitelistManager';
import { AlertIcon, CloseIcon } from './icons/ActionIcons';

interface SettingMenuProps {
  setSettingState: (state: boolean) => void;
  currentTimings: Timings;
  setTimings: (timings: Timings) => void;
  whitelistedUsers: readonly UserNode[];
  onWhitelistUpdate: (users: readonly UserNode[]) => void;
}

export const SettingMenu = ({
  setSettingState,
  currentTimings,
  setTimings,
  whitelistedUsers,
  onWhitelistUpdate,
}: SettingMenuProps) => {
  const [timeBetweenSearchCycles, setTimeBetweenSearchCycles] = useState(currentTimings.timeBetweenSearchCycles);
  const [timeToWaitAfterFiveSearchCycles, setTimeToWaitAfterFiveSearchCycles] = useState(
    currentTimings.timeToWaitAfterFiveSearchCycles,
  );
  const [timeBetweenUnfollows, setTimeBetweenUnfollows] = useState(currentTimings.timeBetweenUnfollows);
  const [timeToWaitAfterFiveUnfollows, setTimeToWaitAfterFiveUnfollows] = useState(
    currentTimings.timeToWaitAfterFiveUnfollows,
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSettingState(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setSettingState]);

  const handleSave = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTimings({
      timeBetweenSearchCycles,
      timeToWaitAfterFiveSearchCycles,
      timeBetweenUnfollows,
      timeToWaitAfterFiveUnfollows,
    });
    setSettingState(false);
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>, setter: (value: number) => void) => {
    const value = Number(event.currentTarget.value);
    if (!Number.isNaN(value)) {
      setter(value);
    }
  };

  return (
    <div
      className='backdrop'
      onClick={e => {
        if (e.target === e.currentTarget) {
          setSettingState(false);
        }
      }}
    >
      <form
        className='setting-menu'
        role='dialog'
        aria-modal='true'
        aria-labelledby='settings-modal-title'
        onSubmit={handleSave}
      >
        <div className='setting-modal-header'>
          <div>
            <h2 id='settings-modal-title'>Settings &amp; whitelist</h2>
            <p className='setting-modal-subtitle'>Configure pacing thresholds and manage locally saved accounts</p>
          </div>
          <button
            type='button'
            className='iu-icon-btn'
            onClick={() => setSettingState(false)}
            aria-label='Close settings'
          >
            <CloseIcon />
          </button>
        </div>

        <div className='setting-modal-body'>
          <section className='settings-module'>
            <div className='module-header'>
              <h3>Request timings</h3>
            </div>

            <div className='settings-content'>
              <div className='row'>
                <label className='row-label' htmlFor='searchCycles'>
                  Delay between scan cycles
                </label>
                <div className='input-unit-wrap'>
                  <input
                    type='number'
                    id='searchCycles'
                    name='searchCycles'
                    min={500}
                    max={999999}
                    value={timeBetweenSearchCycles}
                    onChange={e => handleInputChange(e, setTimeBetweenSearchCycles)}
                  />
                  <span className='unit-tag'>ms</span>
                </div>
              </div>

              <div className='row'>
                <label className='row-label' htmlFor='fiveSearchCycles'>
                  Pause after five scan cycles
                </label>
                <div className='input-unit-wrap'>
                  <input
                    type='number'
                    id='fiveSearchCycles'
                    name='fiveSearchCycles'
                    min={4000}
                    max={999999}
                    value={timeToWaitAfterFiveSearchCycles}
                    onChange={e => handleInputChange(e, setTimeToWaitAfterFiveSearchCycles)}
                  />
                  <span className='unit-tag'>ms</span>
                </div>
              </div>

              <div className='row'>
                <label className='row-label' htmlFor='timeBetweenUnfollow'>
                  Delay between unfollow requests
                </label>
                <div className='input-unit-wrap'>
                  <input
                    type='number'
                    id='timeBetweenUnfollow'
                    name='timeBetweenUnfollow'
                    min={1000}
                    max={999999}
                    value={timeBetweenUnfollows}
                    onChange={e => handleInputChange(e, setTimeBetweenUnfollows)}
                  />
                  <span className='unit-tag'>ms</span>
                </div>
              </div>

              <div className='row'>
                <label className='row-label' htmlFor='timeAfterFiveUnfollows'>
                  Cooldown after five unfollows
                </label>
                <div className='input-unit-wrap'>
                  <input
                    type='number'
                    id='timeAfterFiveUnfollows'
                    name='timeAfterFiveUnfollows'
                    min={70000}
                    max={999999}
                    value={timeToWaitAfterFiveUnfollows}
                    onChange={e => handleInputChange(e, setTimeToWaitAfterFiveUnfollows)}
                  />
                  <span className='unit-tag'>ms</span>
                </div>
              </div>

              <div className='warning-container'>
                <span className='warning-icon' aria-hidden='true'>
                  <AlertIcon />
                </span>
                <p className='warning-text'>
                  Lowering intervals too aggressively can trigger GitHub rate limits or temporary account restrictions.
                </p>
              </div>
            </div>
          </section>

          <hr className='module-divider' />

          <section className='whitelist-module'>
            <WhitelistManager
              whitelistedUsers={whitelistedUsers}
              onWhitelistUpdate={onWhitelistUpdate}
            />
          </section>
        </div>

        <div className='btn-container'>
          <button className='iu-btn iu-btn--secondary' type='button' onClick={() => setSettingState(false)}>
            Cancel
          </button>
          <button className='iu-btn iu-btn--primary' type='submit'>
            Save settings
          </button>
        </div>
      </form>
    </div>
  );
};
