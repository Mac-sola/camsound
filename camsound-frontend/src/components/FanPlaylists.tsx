import React, { useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import Modal from './Modal';
import { playlistsService } from '../services/api';
import { useAudio } from '../context/AudioContext';
import { useToast } from '../context/ToastContext';
import PlaylistCard, { type PlaylistItem } from './PlaylistCard';
import ScrollReveal from './ScrollReveal';

const PLAYLIST_COVER_COLORS = [
  '#ff6530',
  '#2d8a5a',
  '#4361ee',
  '#99510f',
  '#a020b0',
  '#2196e8',
  '#ff9f1c',
  '#4caf50',
];

const DEFAULT_PLAYLIST_COVER_COLOR = PLAYLIST_COVER_COLORS[0];

export const FanPlaylists: React.FC = () => {
  const { playSong } = useAudio();
  const toast = useToast();
  const [playlists, setPlaylists] = useState<PlaylistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedPlaylist, setSelectedPlaylist] = useState<PlaylistItem | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [coverColor, setCoverColor] = useState(DEFAULT_PLAYLIST_COVER_COLOR);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [createError, setCreateError] = useState('');

  const fetchPlaylists = useCallback(async () => {
    setLoading(true);
    try {
      const res = await playlistsService.getPlaylists();
      setPlaylists(res.data?.data ?? res.data ?? []);
    } catch {
      setMessage('Unable to load playlists.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPlaylists();
  }, [fetchPlaylists]);

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setCreateError('');
    try {
      const res = await playlistsService.createPlaylist({
        name: name.trim(),
        description: description.trim(),
        isPublic,
        coverColor,
      });
      const created = res.data?.data ?? res.data;
      setPlaylists((current) => [created, ...current]);
      toast.success(`Playlist "${name.trim()}" created successfully!`);
      setName('');
      setDescription('');
      setIsPublic(true);
      setCoverColor(DEFAULT_PLAYLIST_COVER_COLOR);
      setIsCreateOpen(false);
    } catch {
      setCreateError('Unable to create playlist. Please try again.');
      toast.error('Unable to create playlist. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const closeCreateModal = () => {
    if (saving) return;
    setIsCreateOpen(false);
    setName('');
    setDescription('');
    setIsPublic(true);
    setCoverColor(DEFAULT_PLAYLIST_COVER_COLOR);
    setCreateError('');
  };

  const handlePlayPlaylist = (playlist: PlaylistItem) => {
    if (playlist.songs && playlist.songs.length > 0) {
      playSong(playlist.songs[0], playlist.songs);
      toast.music(`Playing playlist "${playlist.name}"`);
    } else {
      toast.info(`Playlist "${playlist.name}" is currently empty`);
    }
  };

  const handleDeletePlaylist = async (playlistId: string) => {
    try {
      await playlistsService.deletePlaylist(playlistId);
      setPlaylists(prev => prev.filter(p => p._id !== playlistId));
      setSelectedPlaylist(null);
      toast.info('Playlist deleted');
    } catch {
      toast.error('Unable to delete playlist');
    }
  };

  const handleRemoveSong = async (playlistId: string, songId: string) => {
    try {
      await playlistsService.removeSong(playlistId, songId);
      setPlaylists(prev => prev.map(p => {
        if (p._id === playlistId && p.songs) {
          const updatedSongs = p.songs.filter(s => (s._id || s.id) !== songId);
          return { ...p, songs: updatedSongs, trackCount: updatedSongs.length };
        }
        return p;
      }));
      setSelectedPlaylist(prev => {
        if (prev && prev._id === playlistId && prev.songs) {
          const updatedSongs = prev.songs.filter(s => (s._id || s.id) !== songId);
          return { ...prev, songs: updatedSongs, trackCount: updatedSongs.length };
        }
        return prev;
      });
      toast.info('Song removed from playlist');
    } catch {
      toast.error('Unable to remove song');
    }
  };

  return (
    <div className="fan-playlists-container view-enter">
      <ScrollReveal direction="up" delay={50}>
        <div style={{ marginBottom: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 12px', background: 'rgba(250, 204, 21, 0.15)', border: '1px solid rgba(250, 204, 21, 0.3)', borderRadius: 20, color: 'var(--accent-color)', fontSize: '0.78rem', fontWeight: 700, marginBottom: 8 }}>
              <i className="fas fa-list" /> PERSONAL COLLECTIONS
            </div>
            <h2 style={{ fontSize: '1.8rem', fontWeight: 800, color: '#fff', margin: 0 }}>
              Playlists
            </h2>
            <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.95rem', margin: '4px 0 0 0' }}>
              Group your favorite Cameroonian tracks into custom playlists
            </p>
          </div>
          <button
            onClick={() => {
              setCreateError('');
              setIsCreateOpen(true);
            }}
            className="btn-camsound-yellow"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
          >
            <i className="fas fa-plus" /> Create Playlist
          </button>
        </div>
      </ScrollReveal>

      {message && (
        <div className="fan-submit-msg" role="alert" style={{ marginBottom: 20 }}>
          {message}
        </div>
      )}

      {loading ? (
        <div className="fan-loading" style={{ padding: 40 }}>
          <i className="fas fa-spinner fa-spin" />
          <span>Loading playlists...</span>
        </div>
      ) : playlists.length === 0 ? (
        <div className="fan-empty-state" style={{ background: 'rgba(18, 26, 22, 0.6)', borderRadius: 20, border: '1px solid rgba(255,255,255,0.06)' }}>
          <i className="fas fa-compact-disc" style={{ color: 'var(--accent-color)', opacity: 0.4 }} />
          <h4 style={{ color: '#fff' }}>No playlists yet</h4>
          <p>Create your first custom playlist to group your favorite songs together.</p>
        </div>
      ) : (
        <ScrollReveal direction="up" delay={120}>
          <div className="cards-grid">
            {playlists.map((playlist) => (
              <PlaylistCard
                key={playlist._id}
                playlist={playlist}
                onPlayPlaylist={handlePlayPlaylist}
                onClick={(pl) => setSelectedPlaylist(pl)}
              />
            ))}
          </div>
        </ScrollReveal>
      )}

      {isCreateOpen && createPortal(
        <Modal
          isOpen={isCreateOpen}
          title="Create Playlist"
          onClose={closeCreateModal}
          size="md"
          className="playlist-create-modal"
        >
          <form onSubmit={handleCreate} className="playlist-create-form">
            <div className="playlist-create-field">
              <label htmlFor="playlist-name">Playlist Name</label>
              <input
                id="playlist-name"
                type="text"
                placeholder="My Awesome Playlist"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="playlist-create-input"
                required
                autoFocus
              />
            </div>

            <div className="playlist-create-field">
              <label htmlFor="playlist-description">Description</label>
              <textarea
                id="playlist-description"
                rows={3}
                placeholder="Describe your playlist..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="playlist-create-input"
              />
            </div>

            <fieldset className="playlist-create-privacy">
              <legend>Privacy</legend>
              <label>
                <input
                  type="radio"
                  name="playlist-privacy"
                  checked={isPublic}
                  onChange={() => setIsPublic(true)}
                />
                <span><i className="fas fa-globe" aria-hidden="true" /> Public</span>
              </label>
              <label>
                <input
                  type="radio"
                  name="playlist-privacy"
                  checked={!isPublic}
                  onChange={() => setIsPublic(false)}
                />
                <span><i className="fas fa-lock" aria-hidden="true" /> Private</span>
              </label>
            </fieldset>

            <fieldset className="playlist-create-cover">
              <legend>Cover Color</legend>
              <div className="playlist-create-colors" role="radiogroup" aria-label="Playlist cover color">
                {PLAYLIST_COVER_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={`playlist-create-color${coverColor === color ? ' is-selected' : ''}`}
                    style={{ backgroundColor: color }}
                    role="radio"
                    aria-checked={coverColor === color}
                    aria-label={`Select cover color ${color}`}
                    onClick={() => setCoverColor(color)}
                  />
                ))}
              </div>
              <div
                className="playlist-create-preview"
                style={{ backgroundColor: coverColor }}
                role="img"
                aria-label={`Playlist cover preview in ${coverColor}`}
              />
            </fieldset>

            {createError && <p className="playlist-create-error" role="alert">{createError}</p>}

            <button type="submit" className="playlist-create-submit" disabled={saving || !name.trim()}>
              {saving ? 'Creating...' : 'Create Playlist'}
            </button>
          </form>
        </Modal>,
        document.body,
      )}

      {/* Playlist Details & Song Management Modal */}
      {selectedPlaylist && (
        <Modal
          isOpen={Boolean(selectedPlaylist)}
          title={selectedPlaylist.name}
          onClose={() => setSelectedPlaylist(null)}
          size="md"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {selectedPlaylist.description && (
              <p style={{ margin: 0, color: 'rgba(255, 255, 255, 0.7)', fontSize: '0.9rem' }}>
                {selectedPlaylist.description}
              </p>
            )}

            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <button
                className="btn-camsound-yellow"
                onClick={() => handlePlayPlaylist(selectedPlaylist)}
                style={{ padding: '8px 16px', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <i className="fas fa-play" /> Play All ({selectedPlaylist.songs?.length || 0})
              </button>
              <button
                className="btn-camsound-outline"
                onClick={() => handleDeletePlaylist(selectedPlaylist._id)}
                style={{ padding: '8px 16px', fontSize: '0.85rem', color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.4)', marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <i className="fas fa-trash-alt" /> Delete Playlist
              </button>
            </div>

            <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: 14 }}>
              <h4 style={{ margin: '0 0 10px 0', fontSize: '0.95rem', color: '#fff' }}>Tracks</h4>
              {(!selectedPlaylist.songs || selectedPlaylist.songs.length === 0) ? (
                <div style={{ textAlign: 'center', padding: '24px 0', color: 'rgba(255, 255, 255, 0.4)', fontSize: '0.85rem' }}>
                  No songs in this playlist yet. Add songs from Browse or Home!
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 300, overflowY: 'auto' }}>
                  {selectedPlaylist.songs.map((song: any, idx: number) => {
                    const songId = song._id || song.id;
                    const artist = song.artist || song.artistId?.name || 'Artist';
                    return (
                      <div
                        key={songId || idx}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '8px 12px',
                          background: 'rgba(255, 255, 255, 0.03)',
                          borderRadius: 8,
                          gap: 12,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, overflow: 'hidden', flex: 1 }}>
                          <button
                            type="button"
                            onClick={() => playSong(song, selectedPlaylist.songs || [song])}
                            style={{
                              background: 'var(--accent-color)',
                              border: 'none',
                              color: '#000',
                              width: 28,
                              height: 28,
                              borderRadius: '50%',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              flexShrink: 0,
                            }}
                            title="Play track"
                          >
                            <i className="fas fa-play" style={{ fontSize: '0.7rem' }} />
                          </button>
                          <div style={{ overflow: 'hidden' }}>
                            <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {song.title}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'rgba(255, 255, 255, 0.5)' }}>
                              {artist}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveSong(selectedPlaylist._id, songId)}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: 'rgba(255, 255, 255, 0.4)',
                            cursor: 'pointer',
                            padding: 6,
                          }}
                          title="Remove from playlist"
                        >
                          <i className="fas fa-times" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default FanPlaylists;

