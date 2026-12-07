import React from 'react';
import { Logo } from './icons/Logo';

interface NotSearchingProps {
  onScan?: () => void;
  onOpenSettings?: () => void;
  whitelistedCount?: number;
}

export const NotSearching = ({ onScan, onOpenSettings, whitelistedCount = 0 }: NotSearchingProps) => (
  <section className='iu-launch'>
    <div className='iu-launch-card'>
      <div className='iu-launch-head'>
        <Logo size={40} />
        <div className='iu-launch-meta'>
          <span className='iu-mono-pill'>
            <span className='iu-status-dot' aria-hidden='true' />
            github.com session active
          </span>
        </div>
      </div>

      <h1 className='iu-launch-title'>Inspect non-followers on GitHub</h1>
      <p className='iu-launch-desc'>
        Scans your following and followers lists in this browser session, keeps whitelisted accounts protected in local storage, and lets you unfollow selected handles in controlled batches.
      </p>

      <div className='iu-launch-actions'>
        <button type='button' className='iu-btn iu-btn--primary iu-btn--lg' onClick={onScan}>
          Start scan
        </button>
        {onOpenSettings && (
          <button type='button' className='iu-btn iu-btn--secondary iu-btn--lg' onClick={onOpenSettings}>
            Settings &amp; whitelist
          </button>
        )}
      </div>

      <div className='iu-launch-footer'>
        <span className='iu-tabular'>{whitelistedCount} {whitelistedCount === 1 ? 'account' : 'accounts'} whitelisted locally</span>
        <span>Zero external servers</span>
      </div>
    </div>
  </section>
);
