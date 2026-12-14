import React, { useEffect, useRef, useState } from 'react';
import QuickStatsAccordion from './QuickStatsAccordion';
import { useAuth } from '../context/AuthContext';
import { useAudio } from '../context/AudioContext';
import { usePlatformSettings } from '../context/SettingsContext';
import { useLanguage } from '../context/LanguageContext';
import { useNavigate } from 'react-router-dom';
import SongPlayerModal from './SongPlayerModal';
import LanguageToggle from './LanguageToggle';
import MobileBottomNav from './MobileBottomNav';

interface SidebarProps {
  navItems: { label?: string; icon?: string; view?: string; section?: string }[];
  activeView: string;
  onNavClick: (view: string) => void;
  onLogout: () => void;
  totalPlays?: number;
  totalLikes?: number;
  notifCount?: number;
  showQuickStats?: boolean;
}

export const Sidebar: React.FC<SidebarProps & { isOpen: boolean; onClose: () => void }> = ({
  navItems, activeView, onNavClick, onLogout, isOpen, onClose, totalLikes = 0, notifCount = 0, showQuickStats = false
}) => {
  const { user } = useAuth();
  const { isPlaying } = useAudio();
  const { settings } = usePlatformSettings();
  const { t } = useLanguage();

  const getTranslatedSection = (sec?: string) => {
    if (!sec) return '';
    const s = sec.toUpperCase();
    if (s === 'DISCOVER') return t('nav.discover_sec', sec);
    if (s === 'MY MUSIC') return t('nav.my_music_sec', sec);
    if (s === 'FOLLOWING') return t('nav.following_sec', sec);
    if (s === 'ACCOUNT') return t('nav.account_sec', sec);
    if (s === 'SYSTEM') return t('nav.system_sec', sec);
    return sec;
  };

  const getTranslatedLabel = (label?: string, view?: string) => {
    if (view && t(`nav.${view}`)) return t(`nav.${view}`);
    if (label) {
      const key = `nav.${label.toLowerCase().replace(/\s+/g, '_')}`;
      return t(key, label);
    }
    return label || '';
  };

  return (
    <>
      {/* Overlay for mobile */}
      {isOpen && (
        <button
          type="button"
          className="sidebar-overlay show"
          onClick={onClose}
          aria-label="Close navigation menu"
          tabIndex={-1}
        />
      )}
      
      <aside
        id="primary-navigation"
        className={`sidebar-wrapper ${isOpen ? 'open' : ''}`}
        aria-label="Primary navigation"
      >
        <div className="sidebar-header" style={{ paddingBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 42, height: 42, borderRadius: '50%',
              background: 'var(--accent-color)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 0 16px var(--glow-accent)',
              overflow: 'hidden', flexShrink: 0
            }}>
              {settings.logoUrl ? (
                <img src={settings.logoUrl} alt={settings.platformName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <i className={`fas ${settings.logoIcon || 'fa-drum'} ${isPlaying ? 'fa-spin' : ''}`} style={{ color: '#0b0f0c', fontSize: '1.3rem' }} />
              )}
            </div>
            <div style={{ overflow: 'hidden' }}>
              <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: 'var(--accent-color)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {settings.platformName || 'CamSound'}
              </h1>
              <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--accent-color)', fontWeight: 600, letterSpacing: 0.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {settings.platformDesc || 'Discover Cameroonian Music'}
              </p>
            </div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item, idx) => {
            if (item.section) {
              return (
                <div key={`sec-${idx}`} style={{
                  marginTop: 22, marginBottom: 8, paddingLeft: 14,
                  fontSize: '0.7rem', textTransform: 'uppercase', fontWeight: 700,
                  color: 'rgba(250, 204, 21, 0.7)', letterSpacing: 1.2
                }}>
                  {getTranslatedSection(item.section)}
                </div>
              );
            }
            return (
              <button
                key={item.view}
                className={`sidebar-nav-btn ${activeView === item.view ? 'active' : ''}`}
                onClick={() => { if(item.view) { onNavClick(item.view); onClose(); } }}
              >
                <i className={`fas ${item.icon}`} style={{ width: 20, textAlign: 'center' }} />
                <span>{getTranslatedLabel(item.label, item.view)}</span>
                {(item.view === 'favorites' || item.label === 'Favorites' || item.label === 'Favoris' || item.label === 'My Music') && totalLikes > 0 && (
                  <span className="nav-badge" style={{ background: '#ef4444', color: '#fff' }}>{totalLikes}</span>
                )}
                {(item.view === 'notifications' || item.label === 'Notifications') && notifCount > 0 && (
                  <span className="nav-badge">{notifCount}</span>
                )}
              </button>
            );
          })}

          <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', marginTop: 16, paddingTop: 16 }}>
            {user && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px',
                background: 'rgba(255, 255, 255, 0.04)', borderRadius: 12, border: '1px solid rgba(255,255,255,0.06)',
                marginBottom: 10
              }}>
                <div className="hero-avatar-ring" style={{ padding: 2 }}>
                  {user.avatar ? (
                    <img src={user.avatar} alt={user.name} style={{ width: 34, height: 34, borderRadius: '50%' }} />
                  ) : (
                    <div className="avatar-placeholder" style={{ width: 34, height: 34, borderRadius: '50%', background: 'var(--accent-color)', color: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.9rem' }}>
                      {user.name?.charAt(0) ?? 'U'}
                    </div>
                  )}
                </div>
                <div style={{ overflow: 'hidden', flex: 1 }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {user.name}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--accent-color)', textTransform: 'capitalize', fontWeight: 600 }}>
                    {user.type || (user as any).role || 'Fan'} Account
                  </div>
                </div>
              </div>
            )}

            <button className="sidebar-nav-btn" onClick={onLogout} style={{ color: '#ef4444' }}>
              <i className="fas fa-sign-out-alt" style={{ width: 20, textAlign: 'center' }} />
              <span>Logout</span>
            </button>
          </div>
        </nav>

        {showQuickStats && <QuickStatsAccordion />}
      </aside>
    </>
  );
};

/* ─── Top Bar ─── */
interface TopBarProps {
  onMenuToggle: () => void;
  menuExpanded: boolean;
  searchValue: string;
  onSearchChange: (v: string) => void;
  notifCount?: number;
  userName?: string;
  userAvatar?: string;
  onLogout: () => void;
  onNavClick?: (view: string) => void;
  onSearchSubmit?: () => void;
  title?: string;
  showSearch?: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  onMenuToggle, menuExpanded, searchValue, onSearchChange, notifCount, userName, userAvatar, onLogout, onNavClick, onSearchSubmit, title, showSearch = true
}) => {
  const { t } = useLanguage();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!dropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [dropdownOpen]);

  return (
    <div className="top-bar" style={{ backdropFilter: 'blur(16px)', background: 'rgba(11, 15, 12, 0.85)', borderBottom: '1px solid rgba(255, 255, 255, 0.07)' }}>
      <div className="top-bar-left">
        <button
          type="button"
          className="notif-btn d-lg-none"
          onClick={onMenuToggle}
          style={{ width: 38, height: 38 }}
          aria-label={menuExpanded ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuExpanded}
          aria-controls="primary-navigation"
        >
          <i className={`fas ${menuExpanded ? 'fa-times' : 'fa-bars'}`} />
        </button>
        {title && <h1 className="top-bar-title">{title}</h1>}
        {showSearch && <div className="search-wrap" style={{ position: 'relative', width: '100%', maxWidth: 420 }}>
          <i className="fas fa-search" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '0.9rem' }} />
          <input
            type="text"
            className="search-input-db"
            placeholder={t('common.search_placeholder', 'Search songs, artists, playlists...')}
            value={searchValue}
            onChange={e => onSearchChange(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') onSearchSubmit?.();
            }}
            style={{
              width: '100%', paddingLeft: 40, paddingRight: searchValue ? 36 : 14,
              background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: 20, color: '#fff', fontSize: '0.9rem', outline: 'none', transition: 'all 0.25s'
            }}
          />
          {searchValue && (
            <button
              onClick={() => onSearchChange('')}
              style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
            >
              <i className="fas fa-times" />
            </button>
          )}
        </div>}
      </div>

      <div className="top-bar-right" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <LanguageToggle />
        <button
          className={`notif-btn${notifCount ? ' notif-btn--has-unread' : ''}`}
          onClick={() => onNavClick?.('notifications')}
          title="Notifications"
          aria-label={notifCount ? `${notifCount} unread notifications` : 'Notifications'}
          style={{ position: 'relative', width: 40, height: 40, borderRadius: '50%', background: 'rgba(255,255,255,0.05)', border: `1px solid ${notifCount ? 'rgba(239,68,68,0.4)' : 'rgba(255,255,255,0.1)'}`, color: '#fff', cursor: 'pointer', transition: 'all 0.2s ease' }}
        >
          <i className={`fas fa-bell${notifCount ? ' notif-bell-shake' : ''}`} />
          {notifCount ? (
            <>
              {/* Pulse ring */}
              <span style={{ position: 'absolute', inset: -3, borderRadius: '50%', border: '2px solid rgba(239,68,68,0.5)', animation: 'notif-pulse 1.8s ease-in-out infinite', pointerEvents: 'none' }} />
              <span className="notif-badge" style={{ position: 'absolute', top: -4, right: -4, background: '#ef4444', color: '#fff', fontSize: '0.6rem', fontWeight: 800, minWidth: 18, height: 18, borderRadius: 9, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 10px rgba(239, 68, 68, 0.7)', border: '2px solid #0B0F0C' }}>
                {notifCount > 99 ? '99+' : notifCount}
              </span>
            </>
          ) : null}
        </button>


        <div ref={dropdownRef} style={{ position: 'relative' }}>
          <button
            className="user-dropdown-btn"
            onClick={() => setDropdownOpen(o => !o)}
            style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 12px 6px 6px', background: 'rgba(255, 255, 255, 0.06)', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: 24, cursor: 'pointer' }}
          >
            <div className="user-avatar-sm" style={{ width: 32, height: 32, borderRadius: '50%', overflow: 'hidden', background: 'var(--accent-color)', color: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>
              {userAvatar
                ? <img src={userAvatar} alt={userName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                : (userName?.charAt(0) ?? 'U')}
            </div>
            <span className="d-none d-md-inline" style={{ fontWeight: 600, color: '#fff', fontSize: '0.88rem' }}>{userName || 'User'}</span>
            <i className="fas fa-chevron-down" style={{ fontSize: '0.7rem', color: 'var(--accent-color)' }} />
          </button>

          {dropdownOpen && (
            <div style={{
              position: 'absolute', top: 'calc(100% + 8px)', right: 0, minWidth: 190,
              background: 'rgba(18, 26, 22, 0.95)', border: '1px solid rgba(250, 204, 21, 0.3)',
              borderRadius: 14, padding: 6, zIndex: 999, boxShadow: '0 12px 30px rgba(0,0,0,0.5)', backdropFilter: 'blur(16px)'
            }}>
              {[
                { label: t('nav.profile', 'Profile'), icon: 'fa-user', view: 'profile' },
                { label: t('nav.settings', 'Settings'), icon: 'fa-cog', view: 'settings' },
              ].map(item => (
                <button
                  key={item.label}
                  style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '10px 14px', background: 'none', border: 'none', color: 'var(--text-light)', fontSize: '0.88rem', cursor: 'pointer', borderRadius: 8, transition: 'background 0.2s' }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'rgba(250,204,21,0.15)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'none')}
                  onClick={() => { setDropdownOpen(false); onNavClick?.(item.view); }}
                >
                  <i className={`fas ${item.icon}`} style={{ width: 16, color: 'var(--accent-color)' }} />
                  {item.label}
                </button>
              ))}
              <div style={{ height: 1, background: 'rgba(255,255,255,0.08)', margin: '4px 0' }} />
              <button
                onClick={() => { setDropdownOpen(false); onLogout(); }}
                style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '10px 14px', background: 'none', border: 'none', color: '#ef4444', fontSize: '0.88rem', cursor: 'pointer', borderRadius: 8, transition: 'background 0.2s' }}
                onMouseEnter={e => (e.currentTarget.style.background = 'rgba(239,68,68,0.12)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'none')}
              >
                <i className="fas fa-sign-out-alt" style={{ width: 16 }} />
                {t('landing.logout', 'Logout')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ─── Equalizer Stub Animation ─── */
const AudioEqualizer: React.FC<{ isPlaying: boolean }> = ({ isPlaying }) => (
  <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 16, width: 18 }}>
    {[0.4, 0.8, 0.5, 0.9].map((h, i) => (
      <div
        key={i}
        style={{
          width: 3,
          height: isPlaying ? `${h * 100}%` : '20%',
          background: 'var(--accent-color, #facc15)',
          borderRadius: 2,
          transition: 'height 0.2s ease',
          animation: isPlaying ? `equalizerPulse ${0.5 + i * 0.2}s ease-in-out infinite alternate` : 'none'
        }}
      />
    ))}
  </div>
);

/* ─── Player Bar ─── */
export const PlayerBar: React.FC = () => {
  const { t } = useLanguage();
  const [queueOpen, setQueueOpen] = useState(false);
  const queueControlRef = useRef<HTMLDivElement>(null);
  const {
    currentSong,
    isPlaying,
    songQueue,
    progress,
    duration,
    togglePlay,
    seek,
    nextSong,
    previousSong,
    playQueuedSong,
    removeSongFromQueue,
    moveSongInQueue,
    openPlayer,
    volume,
    setVolume,
    isMuted,
    toggleMute,
  } = useAudio();

  const pct = duration ? (progress / duration) * 100 : 0;
  const currentQueueIndex = songQueue.findIndex((song) => song._id === currentSong?._id);
  const upcomingSongs = currentQueueIndex >= 0 ? songQueue.slice(currentQueueIndex + 1) : [];
  const hasPreviousSong = currentQueueIndex > 0;
  const hasNextSong = currentQueueIndex >= 0 && currentQueueIndex < songQueue.length - 1;

  const fmt = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, '0')}`;
  };

  useEffect(() => {
    if (!queueOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (queueControlRef.current && !queueControlRef.current.contains(event.target as Node)) {
        setQueueOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setQueueOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [queueOpen]);

  if (!currentSong) return null;

  return (
    <div className="music-player-bar">
      {/* Mobile Thin Progress Line on top of mini-player */}
      <div className="mobile-player-progress-track">
        <div className="mobile-player-progress-fill" style={{ width: `${pct}%` }} />
      </div>

      <div
        className="player-info"
        onClick={() => openPlayer()}
        role="button"
        tabIndex={0}
        title="Tap to open full player"
      >
        <div className="player-cover-art">
          {currentSong?.coverArt ? (
            <img src={currentSong.coverArt} alt="" />
          ) : (
            <i className="fas fa-music" />
          )}
        </div>
        <div className="player-info-text">
          <div className="player-title-row">
            <span className="player-song-name">
              {currentSong?.title ?? t('player.no_track', 'No track selected')}
            </span>
            {currentSong && <AudioEqualizer isPlaying={isPlaying} />}
          </div>
          <div className="player-artist-name">
            {currentSong?.artistId?.name ?? (currentSong as any)?.artist ?? t('player.select_track', 'Select a track to play')}
          </div>
        </div>
      </div>

      <div className="player-controls">
        <div className="control-buttons">
          <button
            type="button"
            className="ctrl-btn ctrl-prev"
            onClick={previousSong}
            disabled={!hasPreviousSong}
            aria-label={t('player.prev_track', 'Previous track')}
          >
            <i className="fas fa-step-backward" />
          </button>
          <button
            type="button"
            className="ctrl-btn play-main"
            onClick={(e) => {
              e.stopPropagation();
              togglePlay();
            }}
            disabled={!currentSong}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            <i className={`fas ${isPlaying ? 'fa-pause' : 'fa-play'}`} />
          </button>
          <button
            type="button"
            className="ctrl-btn ctrl-next"
            onClick={(e) => {
              e.stopPropagation();
              nextSong();
            }}
            disabled={!hasNextSong}
            aria-label={t('player.next_track', 'Next track')}
          >
            <i className="fas fa-step-forward" />
          </button>
        </div>
        <div className="progress-row">
          <span className="time-display">{fmt(progress)}</span>
          <div
            className="progress-bar-bg"
            onClick={(e) => {
              if (!currentSong) return;
              const rect = e.currentTarget.getBoundingClientRect();
              seek(((e.clientX - rect.left) / rect.width) * 100);
            }}
          >
            <div className="progress-bar-fill" style={{ width: `${pct}%` }} />
          </div>
          <span className="time-display">{fmt(duration)}</span>
        </div>
      </div>

      <div className="player-volume-area">
        <i
          className={`fas ${
            isMuted || volume === 0
              ? 'fa-volume-mute'
              : volume < 0.5
              ? 'fa-volume-down'
              : 'fa-volume-up'
          } vol-icon`}
          onClick={toggleMute}
          title={isMuted ? 'Unmute' : 'Mute'}
        />
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={isMuted ? 0 : volume}
          onChange={(e) => setVolume(parseFloat(e.target.value))}
          aria-label="Volume control"
        />
      </div>

      <div className="player-queue-control" ref={queueControlRef}>
        <button
          type="button"
          className="player-queue-toggle"
          onClick={() => setQueueOpen((isOpen) => !isOpen)}
          aria-label={`${t('player.up_next', 'Up Next')}, ${upcomingSongs.length}`}
          aria-expanded={queueOpen}
          aria-controls="player-queue-panel"
          title={t('player.up_next', 'Up Next')}
        >
          <i className="fas fa-list-ol" />
          <span>{upcomingSongs.length}</span>
        </button>
        {queueOpen && (
          <section
            id="player-queue-panel"
            className="player-queue-panel"
            aria-label={t('player.up_next', 'Up Next')}
          >
            <header className="player-queue-header">
              <div>
                <h2>{t('player.up_next', 'Up Next')}</h2>
                <span>{upcomingSongs.length}</span>
              </div>
              <button
                type="button"
                className="player-queue-close"
                onClick={() => setQueueOpen(false)}
                aria-label={t('player.close_queue', 'Close queue')}
              >
                <i className="fas fa-times" />
              </button>
            </header>
            <div className="player-queue-current">
              <i className="fas fa-volume-high" aria-hidden="true" />
              <div>
                <span>{t('player.now_playing_short', 'Now playing')}</span>
                <strong>{currentSong.title}</strong>
              </div>
            </div>
            {upcomingSongs.length ? (
              <ol className="player-queue-list">
                {upcomingSongs.map((song, index) => (
                  <li key={`${song._id}-${index}`}>
                    <button
                      type="button"
                      className="player-queue-track"
                      onClick={() => {
                        playQueuedSong(song._id);
                        setQueueOpen(false);
                      }}
                      title={t('player.play_queued_track', 'Play this track')}
                    >
                      {song.coverArt ? (
                        <img src={song.coverArt} alt="" />
                      ) : (
                        <span className="player-queue-cover-placeholder">
                          <i className="fas fa-music" aria-hidden="true" />
                        </span>
                      )}
                      <span className="player-queue-track-info">
                        <strong>{song.title}</strong>
                        <span>{song.artistId?.name || song.artist || t('player.unknown_artist', 'Unknown Artist')}</span>
                      </span>
                    </button>
                    <div className="player-queue-actions">
                      <button
                        type="button"
                        onClick={() => moveSongInQueue(song._id, -1)}
                        disabled={index === 0}
                        aria-label={`${t('player.move_up', 'Move up')} ${song.title}`}
                        title={t('player.move_up', 'Move up')}
                      >
                        <i className="fas fa-arrow-up" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSongInQueue(song._id, 1)}
                        disabled={index === upcomingSongs.length - 1}
                        aria-label={`${t('player.move_down', 'Move down')} ${song.title}`}
                        title={t('player.move_down', 'Move down')}
                      >
                        <i className="fas fa-arrow-down" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSongFromQueue(song._id)}
                        aria-label={`${t('player.remove_from_queue', 'Remove from queue')} ${song.title}`}
                        title={t('player.remove_from_queue', 'Remove from queue')}
                      >
                        <i className="fas fa-trash" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="player-queue-empty">
                {t('player.no_upcoming_tracks', 'No upcoming tracks')}
              </p>
            )}
          </section>
        )}
      </div>

      {/* Mobile Expand Button */}
      <button
        type="button"
        className="mobile-expand-player-btn"
        onClick={() => openPlayer()}
        aria-label="Expand player"
      >
        <i className="fas fa-chevron-up" />
      </button>
    </div>
  );
};

/* ─── Layout Wrapper ─── */
interface LayoutProps {
  children: React.ReactNode;
  navItems: { label?: string; icon?: string; view?: string; section?: string }[];
  activeView: string;
  onNavClick: (view: string) => void;
  searchValue?: string;
  onSearchChange?: (v: string) => void;
  notifCount?: number;
  totalPlays?: number;
  totalLikes?: number;
  showQuickStats?: boolean;
  topbarTitle?: string;
  onSearchSubmit?: () => void;
  showSearch?: boolean;
  showPlayer?: boolean;
}

const Layout: React.FC<LayoutProps> = ({
  children,
  navItems,
  activeView,
  onNavClick,
  searchValue = '',
  onSearchChange = () => {},
  notifCount = 0,
  totalPlays = 0,
  totalLikes = 0,
  showQuickStats = false,
  topbarTitle,
  onSearchSubmit,
  showSearch = true,
  showPlayer = true,
}) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!sidebarOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSidebarOpen(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sidebarOpen]);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="app-shell">
      <Sidebar
        navItems={navItems}
        activeView={activeView}
        onNavClick={onNavClick}
        onLogout={handleLogout}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        totalPlays={totalPlays}
        totalLikes={totalLikes}
        notifCount={notifCount}
        showQuickStats={showQuickStats}
      />

      <div className="main-col">
        <TopBar
          onMenuToggle={() => setSidebarOpen((o) => !o)}
          menuExpanded={sidebarOpen}
          searchValue={searchValue}
          onSearchChange={onSearchChange}
          notifCount={notifCount}
          userName={user?.name}
          userAvatar={user?.avatar}
          onLogout={handleLogout}
          onNavClick={onNavClick}
          onSearchSubmit={onSearchSubmit}
          title={topbarTitle}
          showSearch={showSearch}
        />

        <div className="content-area">{children}</div>

        {showPlayer && <PlayerBar />}
        {showPlayer && <SongPlayerModal />}

        {/* Mobile Bottom Tab Bar */}
        <MobileBottomNav
          activeView={activeView}
          onNavClick={onNavClick}
          onMenuToggle={() => setSidebarOpen((o) => !o)}
          menuExpanded={sidebarOpen}
          notifCount={notifCount}
          totalLikes={totalLikes}
          navItems={navItems}
        />
      </div>
    </div>
  );
};

export default Layout;
