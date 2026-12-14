import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import CommentsSection from '../components/CommentsSection';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { useAudio, type Song } from '../context/AudioContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { favoritesService, songsService } from '../services/api';
import { getMusicImage } from '../utils/musicImages';

interface SongDetails extends Song {
  artist?: string;
  artistId?: Song['artistId'] & { image?: string; userId?: string };
}

const SONG_NAV = [
  { section: 'DISCOVER' },
  { label: 'Home', icon: 'fa-home', view: 'home' },
  { label: 'Browse', icon: 'fa-search', view: 'browse' },
  { label: 'Genres', icon: 'fa-music', view: 'genres' },
  { label: 'Community', icon: 'fa-users', view: 'community' },
  { section: 'MY MUSIC' },
  { label: 'Favorites', icon: 'fa-heart', view: 'favorites' },
  { label: 'Playlists', icon: 'fa-list', view: 'playlists' },
  { label: 'History', icon: 'fa-history', view: 'history' },
  { section: 'FOLLOWING' },
  { label: 'Following', icon: 'fa-user-friends', view: 'following' },
  { label: 'Notifications', icon: 'fa-bell', view: 'notifications' },
];

const SongDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { playSong, currentSong, isPlaying } = useAudio();
  const { t } = useLanguage();
  const { success: showSuccess, error: showError, info: showInfo } = useToast();
  const [song, setSong] = useState<SongDetails | null>(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [favoriteBusy, setFavoriteBusy] = useState(false);
  const [searchValue, setSearchValue] = useState('');

  const playlist = useMemo(() => {
    const statePlaylist = (location.state as { playlist?: Song[] } | null)?.playlist;
    return Array.isArray(statePlaylist) ? statePlaylist : undefined;
  }, [location.state]);

  useEffect(() => {
    if (!id) {
      setLoadError('Unable to load this song.');
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setLoadError('');

    songsService.getSong(id)
      .then((response) => {
        if (!active) return;
        if (!response.data?.success || !response.data?.data) {
          throw new Error(response.data?.message || 'Unable to load this song.');
        }
        setSong(response.data.data);
      })
      .catch((error: unknown) => {
        if (!active) return;
        const message = error instanceof Error ? error.message : 'Unable to load this song.';
        setLoadError(message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (!user || !song?._id) {
      setIsFavorite(false);
      return;
    }

    let active = true;
    favoritesService.getFavorites()
      .then((response) => {
        if (!active) return;
        const favorites: any[] = response.data?.data ?? response.data ?? [];
        setIsFavorite(favorites.some((favorite) =>
          (favorite._id || favorite.id || favorite.songId?._id) === song._id
        ));
      })
      .catch((error: unknown) => {
        if (active) {
          const message = error instanceof Error ? error.message : 'Unable to load favorite status.';
          showError(message);
        }
      });

    return () => {
      active = false;
    };
  }, [song?._id, showError, user]);

  useEffect(() => {
    document.title = song ? `${song.title} — CamSound` : 'Song Details — CamSound';
  }, [song]);

  const handleNavClick = (view: string) => {
    if (view === 'home') {
      navigate(user?.type === 'fan' ? '/fan?view=home' : '/');
      return;
    }
    if (view === 'browse') {
      navigate('/browse');
      return;
    }
    if (view === 'subscription') {
      navigate('/subscription');
      return;
    }
    if (user?.type === 'fan') {
      navigate(`/fan?view=${encodeURIComponent(view)}`);
      return;
    }
    navigate('/login');
  };

  const handlePlay = () => {
    if (!song) return;
    const queue = playlist?.some((item) => item._id === song._id)
      ? playlist
      : playlist?.length ? [song, ...playlist] : [song];
    playSong(song, queue);
  };

  const handleFavorite = async () => {
    if (!song) return;
    if (!user) {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }

    setFavoriteBusy(true);
    try {
      if (isFavorite) {
        await favoritesService.unlikeSong(song._id);
        setIsFavorite(false);
        showInfo(t('song_detail.favorite_removed', 'Removed from favorites.'));
      } else {
        await favoritesService.likeSong(song._id);
        setIsFavorite(true);
        showSuccess(t('song_detail.favorite_added', 'Added to favorites.'));
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : t('song_detail.favorite_error', 'Unable to update favorites.');
      showError(message);
    } finally {
      setFavoriteBusy(false);
    }
  };

  const artistName = song?.artistId?.name || song?.artist || t('player.unknown_artist', 'Unknown Artist');
  const coverArt = song?.coverArt || getMusicImage(song?._id || song?.title);
  const isCurrentSongPlaying = currentSong?._id === song?._id && isPlaying;

  return (
    <Layout
      navItems={SONG_NAV}
      activeView="browse"
      onNavClick={handleNavClick}
      searchValue={searchValue}
      onSearchChange={setSearchValue}
      onSearchSubmit={() => {
        if (searchValue.trim()) navigate(`/browse?search=${encodeURIComponent(searchValue.trim())}`);
      }}
      showQuickStats={user?.type === 'fan'}
    >
      <main className="song-detail-page">
        <Link className="song-detail-back" to={user?.type === 'fan' ? '/fan?view=browse' : '/browse'}>
          <i className="fas fa-arrow-left" />
          {t('song_detail.back', 'Back to Discover')}
        </Link>

        {loading ? (
          <div className="song-detail-state" role="status">
            <i className="fas fa-spinner fa-spin" />
            {t('song_detail.loading', 'Loading song details...')}
          </div>
        ) : loadError || !song ? (
          <div className="song-detail-state song-detail-state--error" role="alert">
            <i className="fas fa-circle-exclamation" />
            <span>{loadError || t('song_detail.not_found', 'Song not found.')}</span>
            <button type="button" className="btn-camsound-outline" onClick={() => navigate('/browse')}>
              {t('browse.nav_browse', 'Browse songs')}
            </button>
          </div>
        ) : (
          <div className="song-detail-grid">
            <section className="song-detail-artwork-panel" aria-label={t('song_detail.track_actions', 'Track artwork and actions')}>
              <div className="song-detail-artwork">
                <img src={coverArt} alt={`${song.title} cover art`} />
              </div>
              <button type="button" className="song-detail-play" onClick={handlePlay}>
                <i className={`fas ${isCurrentSongPlaying ? 'fa-pause' : 'fa-play'}`} />
                {isCurrentSongPlaying ? t('player.pause', 'Pause') : t('song_detail.play_now', 'Play Now')}
              </button>
              <button
                type="button"
                className={`song-detail-favorite${isFavorite ? ' is-favorite' : ''}`}
                onClick={handleFavorite}
                disabled={favoriteBusy}
              >
                <i className={`${isFavorite ? 'fas' : 'far'} fa-heart`} />
                {isFavorite ? t('song_detail.favorited', 'Favorited') : t('song_detail.favorite', 'Favorite')}
              </button>
            </section>

            <section className="song-detail-content">
              <header className="song-detail-heading">
                <h1>{song.title}</h1>
                <p className="song-detail-artist">
                  {song.artistId?._id ? (
                    <Link to={`/artists/${song.artistId._id}`}>{artistName}</Link>
                  ) : artistName}
                </p>
                <dl className="song-detail-metadata">
                  <div>
                    <dt>{t('song_detail.genre', 'Genre')}</dt>
                    <dd>{song.genre || t('common.not_available', '—')}</dd>
                  </div>
                  <div>
                    <dt>{t('song_detail.plays', 'Plays')}</dt>
                    <dd>{(song.plays || 0).toLocaleString()}</dd>
                  </div>
                  <div>
                    <dt>{t('song_detail.duration', 'Duration')}</dt>
                    <dd>{song.duration || '0:00'}</dd>
                  </div>
                </dl>
              </header>

              <section className="song-detail-discussion" aria-label={t('song_detail.discussion', 'Discussion')}>
                <CommentsSection
                  songId={song._id}
                  artistUserId={song.artistId?.userId}
                  canModerate={user?.type === 'admin'}
                  title={t('song_detail.discussion', 'Discussion')}
                />
              </section>
            </section>
          </div>
        )}
      </main>
    </Layout>
  );
};

export default SongDetailsPage;
