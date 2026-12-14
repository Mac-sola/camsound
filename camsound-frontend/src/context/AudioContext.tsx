import React, { createContext, useContext, useState, useRef, useEffect } from 'react';
import { songsService } from '../services/api';
import { useAuth } from './AuthContext';

export interface Song {
  _id: string;
  title: string;
  artist?: string;
  filePath?: string;
  fileUrl?: string;
  coverArt?: string;
  artistId?: { name?: string; _id?: string };
  genre?: string;
  plays?: number;
  duration?: string;
  isPremium?: boolean;
  premiumTier?: 'free' | 'premium' | 'vip';
}

interface AudioContextType {
  currentSong: Song | null;
  isPlaying: boolean;
  progress: number;
  duration: number;
  audioError: string | null;
  isPreviewMode: boolean;
  previewEnded: boolean;
  resetPreviewModal: () => void;
  songQueue: Song[];
  playSong: (song: Song, queue?: Song[]) => void;
  playSongInline: (song: Song, queue?: Song[]) => void;
  selectSong: (song: Song, queue?: Song[]) => void;
  playQueuedSong: (songId: string) => void;
  removeSongFromQueue: (songId: string) => void;
  moveSongInQueue: (songId: string, direction: -1 | 1) => void;
  togglePlay: () => void;
  seek: (percentage: number) => void;
  skipForward: () => void;
  skipBackward: () => void;
  nextSong: () => void;
  previousSong: () => void;
  isPlayerOpen: boolean;
  openPlayer: () => void;
  closePlayer: () => void;
  volume: number;
  setVolume: (v: number) => void;
  isMuted: boolean;
  toggleMute: () => void;
}

const AudioContext = createContext<AudioContextType | undefined>(undefined);

export const AudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [songQueue, setSongQueue] = useState<Song[]>([]);
  const [isPlayerOpen, setIsPlayerOpen] = useState(false);
  const [previewEnded, setPreviewEnded] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const songQueueRef = useRef<Song[]>(songQueue);
  const nextSongRef = useRef<() => boolean>(() => false);

  // Check if current user has premium access
  const isPremiumUser = user?.subscriptionStatus === 'premium' || user?.subscriptionStatus === 'vip' || user?.type === 'artist' || user?.type === 'admin';
  const currentSongRef = useRef<Song | null>(currentSong);
  const isPremiumUserRef = useRef(isPremiumUser);
  currentSongRef.current = currentSong;
  isPremiumUserRef.current = isPremiumUser;
  songQueueRef.current = songQueue;
  const isPreviewMode = Boolean(currentSong?.isPremium && !isPremiumUser);

  const commitSongQueue = (queue: Song[]) => {
    songQueueRef.current = queue;
    setSongQueue(queue);
  };

  const queueWithSong = (song: Song, queue?: Song[]) => {
    const nextQueue = queue?.length ? queue : [song];
    return nextQueue.some((item) => item._id === song._id) ? nextQueue : [song, ...nextQueue];
  };

  const resetPreviewModal = () => {
    setPreviewEnded(false);
  };

  useEffect(() => {
    audioRef.current = new Audio();

    const handleTimeUpdate = () => {
      if (audioRef.current) {
        const time = audioRef.current.currentTime;
        setProgress(time);

        // Enforce 30-second preview limit for free users on premium songs
        if (currentSongRef.current?.isPremium && !isPremiumUserRef.current && time >= 30) {
          audioRef.current.pause();
          setIsPlaying(false);
          setPreviewEnded(true);
        }
      }
    };

    const handleLoadedMetadata = () => {
      if (audioRef.current) setDuration(audioRef.current.duration);
    };

    const handleEnded = () => {
      if (nextSongRef.current()) return;
      setIsPlaying(false);
      setProgress(0);
    };

    const handleError = () => {
      setIsPlaying(false);
      setAudioError('Unable to load or play audio track. Check network connection or media format.');
    };

    const audio = audioRef.current;
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      audio.pause();
      audioRef.current = null;
    };
  }, []);

  const getAudioSource = (url: string) => {
    return url || '';
  };

  const startSongPlayback = async (song: Song, queue: Song[] | undefined, openPlayerModal: boolean) => {
    if (audioRef.current) {
      setAudioError(null);
      setIsPlayerOpen(openPlayerModal);
      commitSongQueue(queueWithSong(song, queue));
      if (currentSong?._id === song._id) {
        togglePlay();
        return;
      }

      setCurrentSong(song);
      setProgress(0);
      setDuration(0);
      setPreviewEnded(false);
      const source = getAudioSource(song.filePath || song.fileUrl || '');
      audioRef.current.src = source;
      audioRef.current.volume = isMuted ? 0 : volume;
      
      try {
        await audioRef.current.play();
        setIsPlaying(true);
      } catch (err: any) {
        console.error('Audio playback error:', err);
        setIsPlaying(false);
        setAudioError('Audio playback failed or was blocked by browser.');
      }

      try {
        await songsService.trackPlay(song._id);
      } catch {}

    }
  };

  const playSong = (song: Song, queue?: Song[]) => startSongPlayback(song, queue, true);
  const playSongInline = (song: Song, queue?: Song[]) => startSongPlayback(song, queue, false);

  const selectSong = (song: Song, queue?: Song[]) => {
    if (audioRef.current) {
      setAudioError(null);
      setIsPlayerOpen(true);
      commitSongQueue(queueWithSong(song, queue));

      if (currentSong?._id === song._id) return;

      audioRef.current.pause();
      setIsPlaying(false);
      setProgress(0);
      setDuration(0);
      setPreviewEnded(false);
      setCurrentSong(song);

      const source = getAudioSource(song.filePath || song.fileUrl || '');
      audioRef.current.src = source;
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  };

  const togglePlay = async () => {
    if (audioRef.current && currentSong) {
      setAudioError(null);
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        try {
          await audioRef.current.play();
          setIsPlaying(true);
        } catch (err) {
          console.error('Playback toggle error:', err);
          setIsPlaying(false);
          setAudioError('Unable to resume playback.');
        }
      }
    }
  };

  const togglePlayRef = useRef(togglePlay);
  togglePlayRef.current = togglePlay;

  const seek = (percentage: number) => {
    if (audioRef.current && duration) {
      const time = (percentage / 100) * duration;
      audioRef.current.currentTime = time;
      setProgress(time);
    }
  };

  const skipForward = () => {
    if (audioRef.current && duration) {
      audioRef.current.currentTime = Math.min(duration, audioRef.current.currentTime + 15);
    }
  };

  const skipBackward = () => {
    if (audioRef.current) {
      audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 15);
    }
  };

  const playNextSong = () => {
    const playingSong = currentSongRef.current;
    const queue = songQueueRef.current;
    if (!playingSong || !queue.length) return false;
    const currentIndex = queue.findIndex((song) => song._id === playingSong._id);
    const next = queue[currentIndex + 1];
    if (!next) return false;
    void startSongPlayback(next, queue, isPlayerOpen);
    return true;
  };

  nextSongRef.current = playNextSong;

  const nextSong = () => {
    playNextSong();
  };

  const previousSong = () => {
    const playingSong = currentSongRef.current;
    const queue = songQueueRef.current;
    if (!playingSong || !queue.length) return;
    const currentIndex = queue.findIndex((song) => song._id === playingSong._id);
    const previous = queue[currentIndex - 1];
    if (previous) void startSongPlayback(previous, queue, isPlayerOpen);
  };

  const playQueuedSong = (songId: string) => {
    const queue = songQueueRef.current;
    const queuedSong = queue.find((song) => song._id === songId);
    if (queuedSong) void startSongPlayback(queuedSong, queue, isPlayerOpen);
  };

  const removeSongFromQueue = (songId: string) => {
    if (songId === currentSongRef.current?._id) return;
    commitSongQueue(songQueueRef.current.filter((song) => song._id !== songId));
  };

  const moveSongInQueue = (songId: string, direction: -1 | 1) => {
    const queue = songQueueRef.current;
    const currentIndex = queue.findIndex((song) => song._id === currentSongRef.current?._id);
    const songIndex = queue.findIndex((song) => song._id === songId);
    const targetIndex = songIndex + direction;
    if (songIndex <= currentIndex || targetIndex <= currentIndex || targetIndex >= queue.length) return;

    const reorderedQueue = [...queue];
    [reorderedQueue[songIndex], reorderedQueue[targetIndex]] = [reorderedQueue[targetIndex], reorderedQueue[songIndex]];
    commitSongQueue(reorderedQueue);
  };

  const openPlayer = () => setIsPlayerOpen(true);
  const closePlayer = () => setIsPlayerOpen(false);

  const setVolume = (v: number) => {
    setVolumeState(v);
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : v;
    }
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
    if (audioRef.current) {
      audioRef.current.volume = !isMuted ? 0 : volume;
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
      
      if (e.code === 'Space' && !isInput) {
        if (target.closest('.player-queue-control')) return;
        e.preventDefault(); // prevent scrolling and default button triggers
        if (target.tagName === 'BUTTON') {
          target.blur(); // remove focus from buttons so space doesn't click them
        }
        togglePlayRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <AudioContext.Provider value={{ currentSong, isPlaying, progress, duration, audioError, isPreviewMode, previewEnded, resetPreviewModal, songQueue, playSong, playSongInline, selectSong, playQueuedSong, removeSongFromQueue, moveSongInQueue, togglePlay, seek, skipForward, skipBackward, nextSong, previousSong, isPlayerOpen, openPlayer, closePlayer, volume, setVolume, isMuted, toggleMute }}>
      {children}
    </AudioContext.Provider>
  );
};

export const useAudio = () => {
  const context = useContext(AudioContext);
  if (context === undefined) {
    throw new Error('useAudio must be used within an AudioProvider');
  }
  return context;
};
