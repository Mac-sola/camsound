import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import Layout from '../components/Layout';
import CommentsSection from '../components/CommentsSection';
import { statsService, songsService, artistsService, notificationsService, subscriptionsService, withdrawalsService, artistsExtendedService, commentsService, notificationSettingsService, authService } from '../services/api';
import { useSearchParams } from 'react-router-dom';
import { useAudio } from '../context/AudioContext';
import MoMoPaymentModal from '../components/MoMoPaymentModal';
import Modal from '../components/Modal';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import SubscriptionPlansGrid, { type SubscriptionPlan } from '../components/SubscriptionPlansGrid';
import RecommendationsPanel from '../components/RecommendationsPanel';

const ARTIST_NAV = [
  { label: 'Dashboard Overview', icon: 'fa-tachometer-alt', view: 'dashboard' },
  { label: 'Profile Management', icon: 'fa-user', view: 'profile' },
  { label: 'Music Uploads', icon: 'fa-music', view: 'music' },
  { label: 'Performance & Analytics', icon: 'fa-chart-line', view: 'analytics' },
  { label: 'Social Interaction', icon: 'fa-comments', view: 'social' },
  { label: 'Revenue & Royalties', icon: 'fa-dollar-sign', view: 'revenue' },
  { label: 'Subscription Plan', icon: 'fa-crown', view: 'subscription' },
  { label: 'Notifications', icon: 'fa-bell', view: 'notifications' },
];

interface BillingPayment {
  _id: string;
  amount: number;
  currency?: string;
  status?: string;
  createdAt?: string;
}

interface ActiveBillingSubscription {
  planName?: string;
  amount?: number;
  currency?: string;
  status?: string;
  endDate?: string;
  autoRenew?: boolean;
}

const maskMomoNumber = (phone: string) => {
  const digits = phone.replace(/\D/g, '').replace(/^237/, '');
  return digits.length >= 9 ? `${digits[0]}XX XXX XXX` : 'MTN MoMo account linked';
};

const formatBillingDate = (date?: string) => {
  if (!date) return '—';
  const parsedDate = new Date(date);
  return Number.isNaN(parsedDate.getTime())
    ? '—'
    : parsedDate.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

const ArtistDashboard: React.FC = () => {
  const { playSong, currentSong, isPlaying } = useAudio();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeView, setActiveView] = useState('dashboard');
  const [momoWithdrawModalOpen, setMomoWithdrawModalOpen] = useState(false);
  const [selectedSubPlan, setSelectedSubPlan] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [analyticsPeriod, setAnalyticsPeriod] = useState<7 | 30 | 90>(7);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [analyticsError, setAnalyticsError] = useState('');

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [profileError, setProfileError] = useState('');
  const [profileForm, setProfileForm] = useState({ name: '', genre: '', bio: '', location: '', website: '', instagramUrl: '', twitterUrl: '', facebookUrl: '', youtubeUrl: '' });
  // New state for inline field validation errors
  const [fieldErrors, setFieldErrors] = useState<{ title?: string; songFile?: string; coverArt?: string }>({});
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [plansError, setPlansError] = useState('');
  const [currentPlanName, setCurrentPlanName] = useState<string | null>(null);
  const [currentPlanTier, setCurrentPlanTier] = useState<string | null>(null);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [subscriptionMessage, setSubscriptionMessage] = useState('');
  const [withdrawalAmount, setWithdrawalAmount] = useState('');
  const [withdrawalMomoNumber, setWithdrawalMomoNumber] = useState('');
  const [withdrawalMessage, setWithdrawalMessage] = useState('');
  const [artistComments, setArtistComments] = useState<any[]>([]);
  const [commentSongFilter, setCommentSongFilter] = useState('all');
  const [selectedSocialSongId, setSelectedSocialSongId] = useState<string>('');
  const [socialTab, setSocialTab] = useState<'tracks' | 'activity'>('tracks');
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [notificationPrefs, setNotificationPrefs] = useState({ notif_new_followers: true, notif_comments: true, notif_stream_milestones: true, notif_revenue_updates: true, notif_marketing: false });
  const [notificationPrefsMessage, setNotificationPrefsMessage] = useState('');
  const [billingHistory, setBillingHistory] = useState<BillingPayment[]>([]);
  const [billingPhone, setBillingPhone] = useState('');
  const [savedMomoPhone, setSavedMomoPhone] = useState('');
  const [activeBillingSubscription, setActiveBillingSubscription] = useState<ActiveBillingSubscription | null>(null);
  const [showBilling, setShowBilling] = useState(false);
  const [billingLoading, setBillingLoading] = useState(false);
  const [billingError, setBillingError] = useState('');
  const [billingPhoneError, setBillingPhoneError] = useState('');
  const [billingPhoneMessage, setBillingPhoneMessage] = useState('');
  const [editingBillingPhone, setEditingBillingPhone] = useState(false);
  const [savingBillingPhone, setSavingBillingPhone] = useState(false);
  const [revenueBalance, setRevenueBalance] = useState(0);
  const [editingSong, setEditingSong] = useState<any>(null);
  const [deletingSong, setDeletingSong] = useState<any>(null);
  const [confirmDeleteSong, setConfirmDeleteSong] = useState<any>(null);
  const [confirmDeleteComment, setConfirmDeleteComment] = useState<{ songId: string; commentId: string } | null>(null);
  const [editForm, setEditForm] = useState({ title: '', genre: '' });

  // Upload form
  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState('');
  const [description, setDescription] = useState('');
  const [isPremiumSong, setIsPremiumSong] = useState(false);
  const [songFile, setSongFile] = useState<File | null>(null);
  const [coverArt, setCoverArt] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [isDraggingAudio, setIsDraggingAudio] = useState(false);
  const [isDraggingCover, setIsDraggingCover] = useState(false);
  const [uploading, setUploading] = useState(false);
  // State for toast notifications
  const [toastMessage, setToastMessage] = useState<string>('');
  const [showToast, setShowToast] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'loading' | 'success' | 'error' | 'info'>('idle');
  const [uploadMessage, setUploadMessage] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);
  const avatarRef = useRef<HTMLInputElement>(null);
  const uploadFormRef = useRef<HTMLDivElement>(null);
  const successResetTimer = useRef<number | null>(null);
  const analyticsRequestRef = useRef(0);

  const MAX_AUDIO_SIZE = 50 * 1024 * 1024;
  const MAX_COVER_SIZE = 5 * 1024 * 1024;
  const audioExtensions = /\.(mp3|wav|ogg|flac|m4a|aac)$/i;
  const imageExtensions = /\.(jpe?g|png|webp|gif)$/i;

  const resetUploadNotice = () => {
    if (uploadStatus !== 'idle' && uploadStatus !== 'info') {
      setUploadStatus('idle');
      setUploadMessage('');
      setUploadProgress(0);
    }
    // Clear field errors when user interacts again
    setFieldErrors({});
  };

  const validateAudioFile = (file: File) => {
    if (!file.type.startsWith('audio/') && !audioExtensions.test(file.name)) {
      return 'Please select a valid audio file (MP3, WAV, OGG, FLAC).';
    }
    if (file.size > MAX_AUDIO_SIZE) {
      return 'Audio file must be smaller than 50MB.';
    }
    return null;
  };

  const validateCoverArtFile = (file: File) => {
    if (!file.type.startsWith('image/') && !imageExtensions.test(file.name)) {
      return 'Cover art must be a PNG, JPG, WEBP, or GIF image.';
    }
    if (file.size > MAX_COVER_SIZE) {
      return 'Cover art must be smaller than 5MB.';
    }
    return null;
  };

  const validateAvatarFile = (file: File) => {
    if (!file.type.startsWith('image/') && !imageExtensions.test(file.name)) {
      return 'Profile photo must be a PNG, JPG, WEBP, or GIF image.';
    }
    if (file.size > MAX_COVER_SIZE) {
      return 'Profile photo must be smaller than 5MB.';
    }
    return null;
  };
  const handleSongFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    processAudioFile(file);
  };

  const processAudioFile = (file: File | null) => {
    if (!file) {
      setSongFile(null);
      resetUploadNotice();
      return;
    }

    const error = validateAudioFile(file);
    if (error) {
      setUploadStatus('error');
      setUploadMessage(error);
      setSongFile(null);
      if (fileRef.current) fileRef.current.value = '';
      return;
    }

    setSongFile(file);
    resetUploadNotice();
  };

  const handleCoverArtChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    processCoverFile(file);
  };

  const processCoverFile = (file: File | null) => {
    if (!file) {
      setCoverArt(null);
      setCoverPreview(null);
      resetUploadNotice();
      return;
    }

    const error = validateCoverArtFile(file);
    if (error) {
      setUploadStatus('error');
      setUploadMessage(error);
      setCoverArt(null);
      setCoverPreview(null);
      if (coverRef.current) coverRef.current.value = '';
      return;
    }

    setCoverArt(file);
    setCoverPreview(URL.createObjectURL(file));
    resetUploadNotice();
  };

  useEffect(() => {
    return () => {
      if (successResetTimer.current) {
        window.clearTimeout(successResetTimer.current);
      }
    };
  }, []);

  // Initialize activeView from URL query parameter
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam) {
      setActiveView(tabParam);
    }
  }, [searchParams]);
  const fetchProfile = async () => {
    setProfileError('');
    try {
      const res = await artistsService.getArtistMe();
      if (res.data.success) {
        setProfile(res.data.data);
        setProfileForm({
          name: res.data.data.name || '',
          genre: res.data.data.genre || '',
          bio: res.data.data.bio || '',
          location: res.data.data.location || '',
          website: res.data.data.website || '',
          instagramUrl: res.data.data.instagramUrl || '',
          twitterUrl: res.data.data.twitterUrl || '',
          facebookUrl: res.data.data.facebookUrl || '',
          youtubeUrl: res.data.data.youtubeUrl || '',
        });
      }
    } catch (error: any) {
      setProfileError(error.response?.data?.message || 'Unable to load your artist profile.');
    }
  };

  useEffect(() => {
    document.title = 'Artist Hub — CamSound';
    fetchProfile();
  }, []);

  useEffect(() => {
    return () => {
      analyticsRequestRef.current += 1;
    };
  }, []);

  const fetchStats = useCallback(async (days = analyticsPeriod) => {
    const requestId = ++analyticsRequestRef.current;
    setAnalyticsLoading(true);
    setAnalyticsError('');

    try {
      const res = await statsService.getArtistStats(days);
      if (requestId !== analyticsRequestRef.current) return;
      if (!res.data?.success) {
        setStats(null);
        setAnalyticsError(res.data?.message || 'Unable to load analytics.');
        return;
      }
      setStats(res.data.data);
    } catch (error: any) {
      if (requestId !== analyticsRequestRef.current) return;
      setStats(null);
      setAnalyticsError(error.response?.data?.message || 'Unable to load analytics.');
    } finally {
      if (requestId === analyticsRequestRef.current) {
        setAnalyticsLoading(false);
        setLoading(false);
      }
    }
  }, [analyticsPeriod]);

  useEffect(() => {
    void fetchStats(analyticsPeriod);
  }, [analyticsPeriod, fetchStats]);
  const fetchPlans = async () => {
    setPlansLoading(true);
    setPlansError('');
    try {
      const res = await subscriptionsService.getPlans();
      if (!res.data?.success) throw new Error(res.data?.message || 'Unable to load subscription plans.');
      setPlans(Array.isArray(res.data.data) ? res.data.data : []);
    } catch (error) {
      setPlans([]);
      setPlansError(error instanceof Error ? error.message : 'Unable to load subscription plans.');
    } finally {
      setPlansLoading(false);
    }
  };
  const fetchCurrentSubscriptionPlan = async () => {
    try {
      const res = await subscriptionsService.getMyActive();
      if (res.data?.success) {
        setCurrentPlanName(res.data.data?.subscription?.planName || null);
        setCurrentPlanTier(res.data.data?.tier || null);
      }
    } catch {
      setCurrentPlanName(null);
      setCurrentPlanTier(null);
    }
  };
  const fetchWithdrawals = async () => { try { const res = await withdrawalsService.getWithdrawals(); if (res.data.success) setWithdrawals(res.data.data); } catch {} };
  const fetchNotifications = async () => { try { const res = await notificationsService.getNotifications(); if (res.data.success) { setNotifications(res.data.data); } } catch {} };
  const fetchArtistComments = useCallback(async (overrideArtistId?: string) => {
    const artistId = overrideArtistId || profile?._id;
    if (!artistId) {
      setArtistComments([]);
      return;
    }
    try {
      const res = await commentsService.getRecentActivity(artistId);
      if (res.data.success) {
        const filtered = res.data.data.filter((comment: any) => {
          const songArtist = comment.songId?.artistId;
          const songArtistId = typeof songArtist === 'string' ? songArtist : songArtist?._id;
          return songArtistId === artistId;
        });
        setArtistComments(filtered);
      }
    } catch {}
  }, [profile?._id]);

  const fetchNotificationPrefs = async () => {
    try {
      const res = await notificationSettingsService.getSettings();
      if (res.data.success && res.data.data) setNotificationPrefs(prev => ({ ...prev, ...res.data.data }));
    } catch {}
  };

  const fetchBillingDetails = async () => {
    setBillingLoading(true);
    setBillingError('');
    try {
      const [profileRes, subscriptionRes, paymentsRes] = await Promise.all([
        authService.getProfile(),
        subscriptionsService.getMyActive(),
        subscriptionsService.getMyPayments(),
      ]);

      if (!profileRes.data?.success || !subscriptionRes.data?.success || !paymentsRes.data?.success) {
        throw new Error('Unable to load billing details. Please try again.');
      }

      const user = profileRes.data.user ?? profileRes.data.data;
      const subscriptionData = subscriptionRes.data.data;
      setSavedMomoPhone(typeof user?.phone === 'string' ? user.phone : '');
      setActiveBillingSubscription(subscriptionData?.subscription ?? null);
      setBillingHistory(Array.isArray(paymentsRes.data.data) ? paymentsRes.data.data : []);
    } catch (error: any) {
      setBillingError(error.response?.data?.message || error.message || 'Unable to load billing details. Please try again.');
    } finally {
      setBillingLoading(false);
    }
  };

  const openBilling = () => {
    setShowBilling(true);
    setEditingBillingPhone(false);
    setSavedMomoPhone('');
    setActiveBillingSubscription(null);
    setBillingHistory([]);
    setBillingPhoneError('');
    setBillingPhoneMessage('');
    void fetchBillingDetails();
  };

  const closeBilling = () => {
    setShowBilling(false);
    setEditingBillingPhone(false);
    setBillingPhoneError('');
    setBillingPhone(savedMomoPhone);
  };

  const closeMomoUpdate = () => {
    if (savingBillingPhone) return;
    setEditingBillingPhone(false);
    setBillingPhoneError('');
    setBillingPhone(savedMomoPhone);
  };

  const handleSaveBillingPhone = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const digits = billingPhone.replace(/\D/g, '');
    const localNumber = digits.startsWith('237') ? digits.slice(3) : digits;
    if (!/^6\d{8}$/.test(localNumber)) {
      setBillingPhoneError('Enter a valid 9-digit Cameroon MTN number starting with 6.');
      return;
    }

    setSavingBillingPhone(true);
    setBillingPhoneError('');
    setBillingPhoneMessage('');
    try {
      const response = await authService.updateProfile({ phone: localNumber });
      if (!response.data?.success) {
        throw new Error(response.data?.message || 'Unable to update your MoMo account.');
      }
      const updatedUser = response.data.user ?? response.data.data;
      setSavedMomoPhone(typeof updatedUser?.phone === 'string' ? updatedUser.phone : localNumber);
      setWithdrawalMomoNumber(localNumber);
      setBillingPhoneMessage('MTN MoMo account updated.');
      setEditingBillingPhone(false);
    } catch (error: any) {
      setBillingPhoneError(error.response?.data?.message || error.message || 'Unable to update your MoMo account.');
    } finally {
      setSavingBillingPhone(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!profile) return;
    setProfileSaving(true);
    setProfileMessage('');
    try {
      const res = await artistsService.updateArtist(profile._id, profileForm);
      if (res.data.success) {
        setProfile(res.data.data);
        setProfileMessage('Profile saved successfully.');
      }
    } catch (error: any) {
      setProfileMessage(error.response?.data?.message || 'Unable to save profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file || !profile) return;

    const error = validateAvatarFile(file);
    if (error) {
      setProfileMessage(error);
      if (avatarRef.current) avatarRef.current.value = '';
      return;
    }

    setAvatarUploading(true);
    setProfileMessage('');
    try {
      const fd = new FormData();
      fd.append('profile_image', file);
      const res = await authService.uploadAvatar(fd);
      if (!res.data.success) {
        throw new Error(res.data.message || 'Unable to upload profile photo.');
      }

      const imageUrl = res.data.data?.file_path;
      if (imageUrl) {
        setProfile((prev: any) => ({ ...prev, image: imageUrl }));
      }
      setProfileMessage('Profile photo updated successfully.');
      await fetchProfile();
    } catch (error: any) {
      setProfileMessage(error.response?.data?.message || error.message || 'Unable to upload profile photo.');
    } finally {
      setAvatarUploading(false);
      if (avatarRef.current) avatarRef.current.value = '';
    }
  };

  useEffect(() => {
    if (activeView === 'profile') fetchProfile();
    else if (activeView === 'subscription') { fetchPlans(); fetchCurrentSubscriptionPlan(); }
    else if (activeView === 'revenue') fetchWithdrawals();
    else if (activeView === 'notifications') { fetchNotifications(); fetchNotificationPrefs(); }
    else if (activeView === 'social' && profile?._id) fetchArtistComments();
  }, [activeView, profile?._id, fetchArtistComments]);

  const handleReply = async (comment: any) => {
    if (!replyText.trim() || !comment.songId?._id) return;
    try {
      await commentsService.postComment(comment.songId._id, replyText.trim(), comment._id);
      setReplyText('');
      setReplyingTo(null);
      await fetchArtistComments();
    } catch {}
  };

  const exportArtistStats = () => {
    const rows = [['Track', 'Genre', 'Plays', 'Likes', 'Estimated Royalties'], ...(stats?.topSongs || []).map((song: any) => [song.title, song.genre || '', song.plays || 0, song.likes || 0, ((song.plays || 0) * 1.5).toFixed(2)])];
    const csv = rows.map(row => row.map((value: string | number) => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\n');
    const link = document.createElement('a');
    link.href = `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`;
    link.download = 'artist-stats.csv';
    link.click();
  };

  const exportAnalyticsReport = () => {
    if (!stats) return;

    const periodPlays = (stats.playTrend || []).reduce((total: number, day: any) => total + day.count, 0);
    const rows: Array<Array<string | number>> = [
      ['CamSound Performance & Analytics'],
      ['Period', `Last ${analyticsPeriod} days`],
      ['Average plays per day', Math.round(periodPlays / analyticsPeriod)],
      ['Completion rate', 'Not tracked'],
      ['Skip rate', 'Not tracked'],
      ['Average listen time', 'Not tracked'],
      [],
      ['Song Performance'],
      ['Track', 'Plays', 'Genre'],
      ...(stats.periodTopSongs || []).map((song: any) => [song.title, song.plays, song.genre || '']),
      [],
      ['Audience by Country'],
      ['Country', 'Followers'],
      ...(stats.audienceByCountry || []).map((country: any) => [country.country, country.followers]),
      [],
      ['Top Supporters'],
      ['Follower', 'Followed At'],
      ...(stats.topSupporters || []).map((supporter: any) => [
        supporter.name,
        supporter.followedAt ? new Date(supporter.followedAt).toLocaleDateString() : '',
      ]),
    ];
    const csv = rows
      .map(row => row.map(value => `"${String(value ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `camsound-analytics-last-${analyticsPeriod}-days.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Calculate revenue balance from stats and withdrawals
  useEffect(() => {
    const royaltyRate = 1.5; // XAF per play
    const totalRoyalties = (stats?.totalPlays || 0) * royaltyRate;
    const withdrawnAmount = withdrawals
      .filter((w: any) => w.status === 'completed')
      .reduce((sum: number, w: any) => sum + (w.amount || 0), 0);
    setRevenueBalance(totalRoyalties - withdrawnAmount);
  }, [stats, withdrawals]);

  const handleEditSong = (song: any) => {
    setEditingSong(song);
    setEditForm({ title: song.title, genre: song.genre || 'Afrobeat' });
  };

  const handleSaveEdit = async () => {
    if (!editingSong) return;
    try {
      const res = await songsService.updateSong(editingSong._id, editForm);
      if (res.data.success) {
        setEditingSong(null);
        fetchStats();
      }
    } catch (error: any) {
      setUploadMessage(error.response?.data?.message || 'Failed to update song');
      setUploadStatus('error');
    }
  };

  const handleConfirmDeleteSong = async () => {
    if (!confirmDeleteSong) return;
    const target = confirmDeleteSong;
    setDeletingSong(target);
    try {
      const res = await songsService.deleteSong(target._id);
      if (res.data.success) {
        fetchStats();
        setConfirmDeleteSong(null);
      }
    } catch (error: any) {
      setUploadMessage(error.response?.data?.message || 'Failed to delete song');
      setUploadStatus('error');
    } finally {
      setDeletingSong(null);
    }
  };

  const handleConfirmDeleteComment = async () => {
    if (!confirmDeleteComment) return;
    try {
      await commentsService.deleteComment(confirmDeleteComment.songId, confirmDeleteComment.commentId);
      setConfirmDeleteComment(null);
      fetchArtistComments();
    } catch {}
  };

  const handleAudioDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingAudio(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processAudioFile(e.dataTransfer.files[0]);
    }
  };

  const handleCoverDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingCover(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processCoverFile(e.dataTransfer.files[0]);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    const titleTrimmed = title.trim();

    // Reset previous errors and status
    setFieldErrors({});
    setUploadStatus('idle');
    setUploadMessage('');
    setUploadProgress(0);

    const errors: { title?: string; songFile?: string; coverArt?: string } = {};

    if (!titleTrimmed) {
      errors.title = 'Please enter a track title.';
    }
    if (!songFile) {
      errors.songFile = 'Please select an audio file to upload.';
    } else {
      const audioError = validateAudioFile(songFile);
      if (audioError) errors.songFile = audioError;
    }
    if (coverArt) {
      const coverError = validateCoverArtFile(coverArt);
      if (coverError) errors.coverArt = coverError;
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setUploadStatus('error');
      setUploadMessage('Please fix the highlighted errors.');
      return;
    }

    // All validations passed – start upload
    setUploading(true);
    setUploadStatus('loading');
    setUploadMessage(`Uploading "${titleTrimmed}"...`);

    const fd = new FormData();
    fd.append('upload_type', 'song');
    fd.append('title', titleTrimmed);
    fd.append('genre', genre || 'Afrobeat');
    fd.append('isPremium', isPremiumSong ? 'true' : 'false');
    fd.append('premiumTier', isPremiumSong ? 'premium' : 'free');
    if (description.trim()) {
      fd.append('description', description.trim());
    }
    fd.append('song_file', songFile!);
    if (coverArt) {
      fd.append('cover_art', coverArt);
    }

    try {
      const res = await songsService.createSong(fd, {
        onUploadProgress: (event) => {
          const total = event.total ?? 0;
          const loaded = event.loaded ?? 0;
          if (total > 0) {
            const percent = Math.min(100, Math.round((loaded / total) * 100));
            setUploadProgress(percent);
            setUploadMessage(`Uploading "${titleTrimmed}"... ${percent}%`);
          }
        },
      });
      if (res.data.success) {
        // Success handling – show toast and reset form
        setToastMessage('✅ Track uploaded successfully and is pending moderation.');
        setShowToast(true);
        setTimeout(() => setShowToast(false), 4000);

        // Reset form fields
        setTitle('');
        setGenre('');
        setDescription('');
        setIsPremiumSong(false);
        setSongFile(null);
        setCoverArt(null);
        setCoverPreview(null);
        setUploadProgress(100);
        if (fileRef.current) fileRef.current.value = '';
        if (coverRef.current) coverRef.current.value = '';

        // Reload stats and track list
        fetchStats();

        // Reset upload UI after short delay
        successResetTimer.current = window.setTimeout(() => {
          setUploadStatus('idle');
          setUploadMessage('');
          setUploadProgress(0);
          successResetTimer.current = null;
        }, 5000);
      } else {
        setUploadStatus('error');
        setUploadMessage(res.data.message || 'Upload failed.');
      }
    } catch (err: any) {
      const errorMsg = err.response?.data?.message || err.message || 'Upload failed. Please try again.';
      console.error('Artist upload error:', err);
      setUploadStatus('error');
      setUploadMessage(errorMsg);
    } finally {
      setUploading(false);
    }
  };

  const DashOverview = () => (
    <div>
      {/* Artist Profile Header */}
      <div className="hero-welcome">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <div className="hero-avatar-ring">
              {profile?.image ? (
                <img src={profile.image} alt={profile.name} />
              ) : (
                <div className="avatar-placeholder" style={{ background: 'var(--accent-color)', color: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1.8rem' }}>
                  {profile?.name?.charAt(0) ?? 'A'}
                </div>
              )}
            </div>
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 12px', background: 'rgba(250, 204, 21, 0.15)', border: '1px solid rgba(250, 204, 21, 0.3)', borderRadius: 20, color: 'var(--accent-color)', fontSize: '0.78rem', fontWeight: 700, marginBottom: 8 }}>
                <i className={`fas ${profile?.verification === 'approved' || profile?.status === 'verified' ? 'fa-check-circle' : 'fa-music'}`} /> {profile?.verification === 'approved' || profile?.status === 'verified' ? 'VERIFIED ARTIST HUB' : profile?.verification === 'pending' ? 'VERIFICATION PENDING' : 'ARTIST HUB'}
              </div>
              <h2 style={{ margin: 0, fontSize: '1.8rem', fontWeight: 800, color: '#fff' }}>
                {profile?.name || 'Artist Portal'}
              </h2>
              <p style={{ margin: '6px 0 0 0', color: 'rgba(255, 255, 255, 0.75)', fontSize: '0.95rem' }}>
                Manage your music releases, track analytics, and connect with your fanbase
              </p>
            </div>
          </div>

          <button
            onClick={() => setActiveView('profile')}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 20px',
              background: 'var(--accent-color)', color: '#000', borderRadius: 20, fontWeight: 700,
              fontSize: '0.88rem', border: 'none', cursor: 'pointer', boxShadow: '0 4px 15px rgba(250, 204, 21, 0.35)'
            }}
          >
            <i className="fas fa-edit" /> Edit Profile
          </button>
          <button className="btn-camsound-outline" onClick={exportArtistStats} title="Export artist statistics">
            <i className="fas fa-download" /> Export
          </button>
        </div>
      </div>

      {/* Stats Cards Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20, marginBottom: 28 }}>
        {[
          { label: 'Total Plays', value: loading ? '...' : stats?.totalPlays?.toLocaleString() ?? 0, icon: 'fa-headphones', color: 'var(--accent-color)' },
          { label: 'Total Tracks', value: loading ? '...' : stats?.totalSongs ?? 0, icon: 'fa-compact-disc', color: '#10b981' },
          { label: 'Followers', value: loading ? '...' : stats?.followers ?? 0, icon: 'fa-users', color: '#c084fc' },
          { label: 'Pending Revenue', value: loading ? '...' : `XAF ${revenueBalance.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`, icon: 'fa-wallet', color: '#60a5fa' },
        ].map(s => (
          <div key={s.label} className="stat-card-premium">
            <div className="stat-card-icon" style={{ color: s.color, borderColor: `${s.color}35`, background: `${s.color}15` }}>
              <i className={`fas ${s.icon}`} />
            </div>
            <div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#fff' }}>{s.value}</div>
              <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.6)', fontWeight: 600 }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Top Tracks */}
      <div className="stat-card-premium" style={{ padding: 28, flexDirection: 'column', alignItems: 'stretch' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: 16 }}>
          <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#fff', display: 'flex', alignItems: 'center', gap: 10 }}>
            <i className="fas fa-chart-line" style={{ color: 'var(--accent-color)' }} /> Your Top Performing Tracks
          </h2>
          <button
            onClick={() => setActiveView('music')}
            style={{ background: 'none', border: 'none', color: 'var(--accent-color)', fontWeight: 700, cursor: 'pointer', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 6 }}
          >
            All Tracks <i className="fas fa-arrow-right" />
          </button>
        </div>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '32px 0', color: 'rgba(255,255,255,0.5)' }}>
            <i className="fas fa-spinner fa-spin" style={{ fontSize: '1.5rem', color: 'var(--accent-color)' }} />
          </div>
        ) : !stats?.topSongs?.length ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: 'rgba(255,255,255,0.5)' }}>
            <i className="fas fa-music" style={{ fontSize: '2.5rem', display: 'block', marginBottom: 12, opacity: 0.4, color: 'var(--accent-color)' }} />
            <p>You haven't uploaded any tracks yet.</p>
            <button
              onClick={() => setActiveView('music')}
              style={{ marginTop: 16, padding: '10px 24px', background: 'var(--accent-color)', color: '#000', border: 'none', borderRadius: 20, fontWeight: 700, cursor: 'pointer' }}
            >
              <i className="fas fa-upload" style={{ marginRight: 8 }} /> Upload Your First Track
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {stats.topSongs.map((song: any, idx: number) => (
              <div key={song._id} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '14px 18px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 14 }}>
                <span style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--accent-color)', width: 24, textAlign: 'center' }}>{idx + 1}</span>
                <div style={{ width: 48, height: 48, borderRadius: 10, background: '#121814', overflow: 'hidden', flexShrink: 0 }}>
                  {song.coverArt ? <img src={song.coverArt} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-color)' }}><i className="fas fa-music" /></div>}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#fff' }}>{song.title}</div>
                  <div style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.6)', marginTop: 2 }}>{song.plays?.toLocaleString()} plays</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  const renderUploadView = () => (
    <div>
      {/* Top Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.8rem', fontWeight: 800, color: '#fff' }}>Music Uploads</h1>
        </div>
        <button
          type="button"
          onClick={() => {
            uploadFormRef.current?.scrollIntoView({ behavior: 'smooth' });
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '12px 24px',
            background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
            color: '#fff',
            borderRadius: 10,
            fontWeight: 700,
            fontSize: '0.95rem',
            border: 'none',
            cursor: 'pointer',
            boxShadow: '0 4px 15px rgba(249, 115, 22, 0.35)',
            transition: 'all 0.2s ease',
          }}
        >
          <i className="fas fa-plus" /> Upload New Song
        </button>
      </div>

      {/* Upload New Song Card */}
      <div ref={uploadFormRef} className="artist-upload-card">
        <div className="artist-upload-card-header">
          Upload New Song
        </div>

        {/* Inline validation feedback */}
        {uploadStatus === 'error' && uploadMessage && (
          <div className="upload-message error" aria-live="polite">
            <i className="fas fa-exclamation-circle" /> <span>{uploadMessage}</span>
          </div>
        )}

        {/* Toast notification for success */}
        {showToast && (
          <div className="toast" role="alert" aria-live="polite">
            {toastMessage}
          </div>
        )}

        {(uploading || uploadStatus === 'loading') && (
          <div className="upload-progress" aria-hidden="true">
            <div className="upload-progress-track">
              <div className="upload-progress-bar" style={{ width: `${uploadProgress}%` }} />
            </div>
            <div className="upload-progress-meta">{uploadProgress ? `${uploadProgress}% uploaded` : 'Preparing upload...'}</div>
          </div>
        )}

        <form onSubmit={handleUpload} noValidate>
          {/* Row 1: Song Title & Genre */}
          <div className="upload-grid-2col">
            <div className="upload-form-group">
              <label className="upload-label" htmlFor="song-title">
                Song Title <span className="required-star">*</span>
              </label>
              <input
                id="song-title"
                name="songTitle"
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder="Enter song title"
                className="upload-input"
                value={title}
                onChange={e => {
                  setTitle(e.target.value);
                  resetUploadNotice();
                }}
                disabled={uploading}
                aria-invalid={!!fieldErrors.title}
              />
              {fieldErrors.title && (
                <div className="field-error" role="alert" style={{ color: '#ef4444', fontSize: '0.8rem', marginTop: 4 }}>
                  {fieldErrors.title}
                </div>
              )}
            </div>

            <div className="upload-form-group">
              <label className="upload-label" htmlFor="song-genre">
                Genre <span className="required-star">*</span>
              </label>
              <select
                id="song-genre"
                name="songGenre"
                className="upload-select"
                value={genre}
                onChange={e => setGenre(e.target.value)}
                disabled={uploading}
              >
                <option value="">Select genre</option>
                {['Afrobeat', 'Makossa', 'Bikutsi', 'Assiko', 'Amapiano', 'Hip Hop', 'R&B', 'Gospel', 'Ndombolo', 'Highlife', 'Afro-Pop', 'Reggae', 'World Music', 'Jazz'].map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 2: Description */}
          <div className="upload-form-group">
            <label className="upload-label" htmlFor="song-description">
              Description
            </label>
            <textarea
              id="song-description"
              name="songDescription"
              rows={3}
              placeholder="Tell listeners about this song..."
              className="upload-textarea"
              value={description}
              onChange={e => setDescription(e.target.value)}
              disabled={uploading}
            />
          </div>

          {/* Row 3: Audio File */}
          <div className="upload-form-group">
            <label className="upload-label">
              Audio File <span className="required-star">*</span>
            </label>
            <input
              ref={fileRef}
              id="audio-file"
              type="file"
              accept="audio/*,audio/mpeg,audio/wav,audio/ogg,audio/flac"
              style={{ display: 'none' }}
              onChange={handleSongFileChange}
              disabled={uploading}
            />
            <div
              className={`upload-dropzone ${isDraggingAudio ? 'dragging' : ''} ${songFile ? 'has-file' : ''}`}
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setIsDraggingAudio(true); }}
              onDragLeave={() => setIsDraggingAudio(false)}
              onDrop={handleAudioDrop}
            >
              <i className="fas fa-cloud-upload-alt upload-dropzone-icon" />
              <div className="upload-dropzone-text">
                {songFile ? songFile.name : 'Drop audio file here or click to upload'}
              </div>
              <div className="upload-dropzone-subtext">
                {songFile ? `${(songFile.size / (1024 * 1024)).toFixed(2)} MB • Click or drop new file to replace` : 'Supports MP3, WAV, OGG, FLAC (Max 50MB)'}
              </div>
              {songFile && (
                <div style={{ marginTop: 10, display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span className="file-selected-badge">
                    <i className="fas fa-check-circle" /> Audio file ready
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      processAudioFile(null);
                      if (fileRef.current) fileRef.current.value = '';
                    }}
                    style={{ background: 'rgba(239, 68, 68, 0.2)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.4)', borderRadius: 8, padding: '8px 12px', fontSize: '0.8rem', cursor: 'pointer' }}
                  >
                    <i className="fas fa-times" /> Remove
                  </button>
                </div>
              )}
            </div>
            {fieldErrors.songFile && (
              <div className="field-error" role="alert" style={{ color: '#ef4444', fontSize: '0.8rem', marginTop: 4 }}>
                {fieldErrors.songFile}
              </div>
            )}
          </div>

          {/* Row 4: Cover Art (beneath audio file) */}
          <div className="upload-form-group">
            <label className="upload-label">
              Cover Art <span style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.5)', fontWeight: 400 }}>(Optional)</span>
            </label>
            <input
              ref={coverRef}
              id="cover-file"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              style={{ display: 'none' }}
              onChange={handleCoverArtChange}
              disabled={uploading}
            />
            <div
              className={`upload-dropzone ${isDraggingCover ? 'dragging' : ''} ${coverArt ? 'has-file' : ''}`}
              onClick={() => coverRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setIsDraggingCover(true); }}
              onDragLeave={() => setIsDraggingCover(false)}
              onDrop={handleCoverDrop}
            >
              {coverPreview ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <img
                    src={coverPreview}
                    alt="Cover preview"
                    style={{ width: 68, height: 68, borderRadius: 10, objectFit: 'cover', border: '2px solid #f97316' }}
                  />
                  <div style={{ textAlign: 'left' }}>
                    <div className="upload-dropzone-text">{coverArt?.name}</div>
                    <div className="upload-dropzone-subtext">Click or drop new image to change</div>
                  </div>
                </div>
              ) : (
                <>
                  <i className="fas fa-image upload-dropzone-icon" />
                  <div className="upload-dropzone-text">Drop cover image here or click to upload</div>
                  <div className="upload-dropzone-subtext">Supports PNG, JPG, WEBP, GIF (Max 5MB)</div>
                </>
              )}
              {coverArt && (
                <div style={{ marginTop: 10 }}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      processCoverFile(null);
                      if (coverRef.current) coverRef.current.value = '';
                    }}
                    style={{ background: 'rgba(239, 68, 68, 0.2)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.4)', borderRadius: 8, padding: '6px 12px', fontSize: '0.8rem', cursor: 'pointer' }}
                  >
                    <i className="fas fa-times" /> Remove Cover Art
                  </button>
                </div>
              )}
            </div>
            {fieldErrors.coverArt && (
              <div className="field-error" role="alert" style={{ color: '#ef4444', fontSize: '0.8rem', marginTop: 4 }}>
                {fieldErrors.coverArt}
              </div>
            )}
          </div>

          {/* Premium Track Monetization Toggle */}
          <div style={{ marginBottom: 20, padding: '14px 18px', borderRadius: 12, background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.08), rgba(217, 119, 6, 0.08))', border: '1px solid rgba(245, 158, 11, 0.3)' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer', margin: 0 }}>
              <input
                type="checkbox"
                checked={isPremiumSong}
                onChange={(e) => setIsPremiumSong(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: '#f59e0b', cursor: 'pointer' }}
              />
              <div>
                <div style={{ color: '#f59e0b', fontWeight: 700, fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <i className="fas fa-crown" />
                  <span>Monetize as VIP / Premium Track</span>
                </div>
                <div style={{ color: 'rgba(255, 255, 255, 0.65)', fontSize: '0.82rem', marginTop: 2 }}>
                  Free fans get a 30-second preview. Only paid subscribers can stream the full song, earning you higher streaming royalties.
                </div>
              </div>
            </label>
          </div>

          {/* Submit Action */}
          <div style={{ display: 'flex', gap: 12, marginTop: 24, flexWrap: 'wrap' }}>
            <button
              type="submit"
              className="btn-upload-submit"
              disabled={uploading}
            >
              {uploading ? (
                <><i className="fas fa-spinner fa-spin" /> Uploading Track...</>
              ) : (
                <><i className="fas fa-cloud-upload-alt" /> Upload Song</>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setTitle('');
                setGenre('');
                setDescription('');
                setIsPremiumSong(false);
                processAudioFile(null);
                processCoverFile(null);
                if (fileRef.current) fileRef.current.value = '';
                if (coverRef.current) coverRef.current.value = '';
              }}
              style={{
                background: 'transparent',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: 10,
                color: 'rgba(255,255,255,0.7)',
                padding: '14px 20px',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: '0.92rem',
              }}
            >
              Clear Form
            </button>
          </div>
        </form>
      </div>

      {/* Uploaded tracks */}
      <div className="section-card">
        <div className="section-header">
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#fff', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <i className="fas fa-music" /> Your Uploaded Tracks
          </h2>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            {stats?.topSongs?.length || 0} tracks
          </span>
        </div>
        {loading ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading...</p>
        ) : !stats?.topSongs?.length ? (
          <div style={{ textAlign: 'center', padding: '32px 0', color: 'var(--text-muted)' }}>
            <i className="fas fa-music" style={{ fontSize: '2rem', opacity: 0.4, display: 'block', marginBottom: 12 }} />
            <p>No tracks uploaded yet. Use the form above to upload your first track!</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {stats.topSongs.map((song: any) => (
              <div key={song._id} className="artist-uploaded-track" style={{ display: 'flex', gap: 14, alignItems: 'center', padding: '12px 16px', background: 'var(--bg-tertiary)', borderRadius: 12, border: '1px solid rgba(255,255,255,0.05)' }}>
                <button
                  onClick={() => playSong(song)}
                  style={{ width: 44, height: 44, borderRadius: 8, background: 'rgba(249, 115, 22, 0.15)', border: '1px solid rgba(249, 115, 22, 0.3)', overflow: 'hidden', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: currentSong?._id === song._id ? '#f97316' : '#fff' }}
                  title="Play"
                >
                  {currentSong?._id === song._id && isPlaying ? <i className="fas fa-pause" /> : <i className="fas fa-play" />}
                </button>
                <div style={{ width: 44, height: 44, borderRadius: 8, overflow: 'hidden', background: '#242247', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {song.coverArt ? (
                    <img src={song.coverArt} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <i className="fas fa-compact-disc" style={{ color: '#f97316', fontSize: '1.2rem' }} />
                  )}
                </div>
                <div style={{ flex: 1, overflow: 'hidden' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: '#fff' }}>{song.title}</div>
                  <div style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.6)', marginTop: 2 }}>{song.genre || 'Afrobeat'} • {song.plays?.toLocaleString() ?? 0} plays</div>
                </div>
                <span className="artist-uploaded-track-status" style={{ fontSize: '0.75rem', background: 'rgba(34,197,94,0.12)', color: '#4ade80', border: '1px solid rgba(34,197,94,0.25)', padding: '4px 12px', borderRadius: 999, fontWeight: 600, textTransform: 'capitalize' }}>
                  {song.status || 'active'}
                </span>
                <div className="artist-uploaded-track-actions" style={{ display: 'flex', gap: 6 }}>
                  <button
                    onClick={() => handleEditSong(song)}
                    style={{ padding: '8px 12px', background: 'rgba(59, 130, 246, 0.15)', border: '1px solid rgba(59, 130, 246, 0.3)', borderRadius: 8, color: '#60a5fa', cursor: 'pointer', fontSize: '0.8rem' }}
                    title="Edit"
                  >
                    <i className="fas fa-edit" />
                  </button>
                  <button
                    onClick={() => setConfirmDeleteSong(song)}
                    disabled={deletingSong?._id === song._id}
                    style={{ padding: '8px 12px', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: 8, color: '#ef4444', cursor: 'pointer', fontSize: '0.8rem', opacity: deletingSong?._id === song._id ? 0.5 : 1 }}
                    title="Delete"
                  >
                    <i className="fas fa-trash" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );



  const periodPlayTotal = (stats?.playTrend || []).reduce((total: number, day: any) => total + day.count, 0);
  const averagePlaysPerDay = Math.round(periodPlayTotal / analyticsPeriod);
  const periodTopSongs = stats?.periodTopSongs || [];
  const audienceByCountry = stats?.audienceByCountry || [];
  const topSupporters = stats?.topSupporters || [];

  return (
    <Layout
      navItems={ARTIST_NAV}
      activeView={activeView}
      onNavClick={(view) => {
        setActiveView(view);
        setSearchParams({ tab: view });
      }}
      showSearch={false}
    >
      <div key={activeView} className="view-fade-in">
        {activeView === 'dashboard' && <DashOverview />}
        {activeView === 'music' && renderUploadView()}
      {/* Profile Management */}
      {activeView === 'profile' && !profile && (
        <div className="section-card">
          <div className="section-header"><h2>Profile Management</h2></div>
          <p style={{ color: 'var(--text-muted)' }}>{profileError || 'Loading artist profile...'}</p>
          {profileError && <button className="btn-camsound-outline" onClick={fetchProfile}>Try Again</button>}
        </div>
      )}
      {activeView === 'profile' && profile && (
        <div className="section-card">
          <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2>Profile Management</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {(profile.verification === 'approved' || profile.status === 'verified') ? (
                <span style={{ background: 'rgba(34,197,94,0.15)', color: '#4ade80', padding: '6px 14px', borderRadius: 999, fontSize: '0.85rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <i className="fas fa-check-circle" /> Verified Artist
                </span>
              ) : profile.verification === 'pending' ? (
                <span style={{ background: 'rgba(250,204,21,0.15)', color: 'var(--accent-color)', padding: '6px 14px', borderRadius: 999, fontSize: '0.85rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <i className="fas fa-clock" /> Verification Pending Review
                </span>
              ) : (
                <button
                  className="btn-camsound-outline"
                  style={{ fontSize: '0.85rem', padding: '6px 14px' }}
                  onClick={async () => {
                    setProfileMessage('');
                    try {
                      const res = await artistsExtendedService.requestVerification();
                      if (res.data.success) {
                        setProfileMessage('✅ ' + res.data.message);
                        fetchProfile();
                      }
                    } catch (err: any) {
                      setProfileMessage('❌ ' + (err.response?.data?.message || 'Verification request failed.'));
                    }
                  }}
                >
                  <i className="fas fa-shield-alt" style={{ marginRight: 6 }} /> Request Artist Verification
                </button>
              )}
            </div>
          </div>
          <div className="artist-profile-layout" style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 32, marginTop: 16 }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ width: 160, height: 160, borderRadius: '50%', background: 'var(--bg-tertiary)', margin: '0 auto 16px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '4rem', color: 'var(--text-muted)', position: 'relative', overflow: 'hidden' }}>
                {(profile.image || profile.userId?.avatar) ? (
                  <img src={profile.image || profile.userId?.avatar} alt={profile.name || 'Artist profile'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  profile.name?.charAt(0) || 'A'
                )}
                {(profile.verification === 'approved' || profile.status === 'verified') && (
                  <i className="fas fa-check-circle" style={{ position: 'absolute', bottom: 8, right: 8, fontSize: '1.6rem', color: '#4ade80', background: 'var(--bg-primary)', borderRadius: '50%' }} />
                )}
              </div>
              <input ref={avatarRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" style={{ display: 'none' }} onChange={handleAvatarChange} />
              <button className="btn-camsound-outline" style={{ width: '100%' }} onClick={() => avatarRef.current?.click()} disabled={avatarUploading}>
                {avatarUploading ? 'Uploading...' : 'Change Avatar'}
              </button>
            </div>
            <div>
              {profileMessage && (
                <div style={{ marginBottom: 16, padding: '10px 14px', borderRadius: 8, background: profileMessage.startsWith('✅') ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)', color: profileMessage.startsWith('✅') ? '#4ade80' : '#f87171', fontSize: '0.9rem' }}>
                  {profileMessage}
                </div>
              )}
              <div className="form-field">
                <label>Artist Name</label>
                <input
                  type="text"
                  value={profileForm.name}
                  onChange={e => setProfileForm(prev => ({ ...prev, name: e.target.value }))}
                  className="search-input-db"
                />
              </div>
              <div className="form-field">
                <label>Genre</label>
                <input
                  type="text"
                  value={profileForm.genre}
                  onChange={e => setProfileForm(prev => ({ ...prev, genre: e.target.value }))}
                  className="search-input-db"
                />
              </div>
              <div className="form-field">
                <label>Bio</label>
                <textarea
                  rows={3}
                  value={profileForm.bio}
                  onChange={e => setProfileForm(prev => ({ ...prev, bio: e.target.value }))}
                  className="search-input-db"
                />
              </div>
              <div className="artist-profile-contact-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label>Location</label>
                  <input type="text" placeholder="Douala, Cameroon" value={profileForm.location} onChange={e => setProfileForm(p => ({ ...p, location: e.target.value }))} className="search-input-db" />
                </div>
                <div className="form-field">
                  <label>Website</label>
                  <input type="url" placeholder="https://yourwebsite.com" value={profileForm.website} onChange={e => setProfileForm(p => ({ ...p, website: e.target.value }))} className="search-input-db" />
                </div>
              </div>
              <h4 style={{ marginTop: 16, marginBottom: 12, color: 'var(--text-white)' }}>Social Media Handles</h4>
              <div className="artist-profile-social-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label><i className="fab fa-instagram" style={{ marginRight: 6, color: '#e1306c' }} />Instagram URL</label>
                  <input type="url" placeholder="https://instagram.com/artist" value={profileForm.instagramUrl} onChange={e => setProfileForm(p => ({ ...p, instagramUrl: e.target.value }))} className="search-input-db" />
                </div>
                <div className="form-field">
                  <label><i className="fab fa-twitter" style={{ marginRight: 6, color: '#1da1f2' }} />Twitter / X URL</label>
                  <input type="url" placeholder="https://x.com/artist" value={profileForm.twitterUrl} onChange={e => setProfileForm(p => ({ ...p, twitterUrl: e.target.value }))} className="search-input-db" />
                </div>
                <div className="form-field">
                  <label><i className="fab fa-facebook" style={{ marginRight: 6, color: '#4267b2' }} />Facebook URL</label>
                  <input type="url" placeholder="https://facebook.com/artist" value={profileForm.facebookUrl} onChange={e => setProfileForm(p => ({ ...p, facebookUrl: e.target.value }))} className="search-input-db" />
                </div>
                <div className="form-field">
                  <label><i className="fab fa-youtube" style={{ marginRight: 6, color: '#ff0000' }} />YouTube URL</label>
                  <input type="url" placeholder="https://youtube.com/@artist" value={profileForm.youtubeUrl} onChange={e => setProfileForm(p => ({ ...p, youtubeUrl: e.target.value }))} className="search-input-db" />
                </div>
              </div>
              <button className="btn-camsound-yellow" style={{ marginTop: 16 }} onClick={handleSaveProfile} disabled={profileSaving}>
                {profileSaving ? 'Saving...' : 'Save Profile & Links'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Performance & Analytics */}
      {activeView === 'analytics' && (
        <div className="artist-analytics-page">
          <header className="artist-analytics-header">
            <div>
              <h2>Performance &amp; Analytics</h2>
              <p>Understand how fans discover and listen to your music.</p>
            </div>
            <div className="artist-analytics-controls">
              <label className="artist-analytics-period-label">
                Reporting period
                <select
                  className="artist-analytics-period"
                  value={analyticsPeriod}
                  onChange={event => {
                    const days = Number(event.target.value);
                    if (days === 7 || days === 30 || days === 90) setAnalyticsPeriod(days);
                  }}
                >
                  <option value={7}>Last 7 Days</option>
                  <option value={30}>Last 30 Days</option>
                  <option value={90}>Last 90 Days</option>
                </select>
              </label>
              <button
                type="button"
                className="artist-analytics-export"
                onClick={exportAnalyticsReport}
                disabled={analyticsLoading || !stats}
              >
                <i className="fas fa-download" aria-hidden="true" />
                Export Report
              </button>
            </div>
          </header>

          {analyticsError && <p className="artist-analytics-error" role="alert">{analyticsError}</p>}

          <div className="artist-analytics-summary-grid">
            <article className="artist-analytics-metric">
              <span className="artist-analytics-metric-icon"><i className="fas fa-headphones" aria-hidden="true" /></span>
              <span className="artist-analytics-metric-label">Avg. Plays/Day</span>
              <strong>{analyticsLoading ? '…' : averagePlaysPerDay.toLocaleString()}</strong>
              <span className="artist-analytics-metric-note">Last {analyticsPeriod} days</span>
            </article>
            <article className="artist-analytics-metric">
              <span className="artist-analytics-metric-icon"><i className="fas fa-check-circle" aria-hidden="true" /></span>
              <span className="artist-analytics-metric-label">Completion Rate</span>
              <strong>{analyticsLoading ? '…' : '—'}</strong>
              <span className="artist-analytics-metric-note">Not tracked yet</span>
            </article>
            <article className="artist-analytics-metric">
              <span className="artist-analytics-metric-icon"><i className="fas fa-forward" aria-hidden="true" /></span>
              <span className="artist-analytics-metric-label">Skip Rate</span>
              <strong>{analyticsLoading ? '…' : '—'}</strong>
              <span className="artist-analytics-metric-note">Not tracked yet</span>
            </article>
            <article className="artist-analytics-metric">
              <span className="artist-analytics-metric-icon"><i className="fas fa-clock" aria-hidden="true" /></span>
              <span className="artist-analytics-metric-label">Avg. Listen Time</span>
              <strong>{analyticsLoading ? '…' : '—'}</strong>
              <span className="artist-analytics-metric-note">Not tracked yet</span>
            </article>
          </div>

          <div className="artist-analytics-panels">
            <section className="artist-analytics-panel artist-analytics-song-panel">
              <div className="artist-analytics-panel-header">
                <div>
                  <h3>Song Performance</h3>
                  <p>Recorded plays during the selected period</p>
                </div>
              </div>
              {analyticsLoading ? (
                <div className="artist-analytics-empty" role="status">Loading song performance...</div>
              ) : periodTopSongs.length > 0 ? (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={periodTopSongs} layout="vertical" margin={{ top: 8, right: 12, bottom: 0, left: 8 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fill: '#929baa', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="title" width={130} tick={{ fill: '#d4dae3', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                      contentStyle={{ background: '#111827', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 8, color: '#fff' }}
                      formatter={(value) => [`${Number(value).toLocaleString()} plays`, 'Plays']}
                    />
                    <Bar dataKey="plays" name="Plays" fill="#facc15" radius={[0, 7, 7, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="artist-analytics-empty">No recorded plays during this period.</div>
              )}
            </section>

            <section className="artist-analytics-panel artist-analytics-audience-panel">
              <div className="artist-analytics-panel-header">
                <div>
                  <h3>Audience</h3>
                  <p>Followers by location</p>
                </div>
              </div>
              {analyticsLoading ? (
                <div className="artist-analytics-empty" role="status">Loading audience data...</div>
              ) : audienceByCountry.length > 0 ? (
                <>
                  <ResponsiveContainer width="100%" height={190}>
                    <PieChart>
                      <Pie data={audienceByCountry} dataKey="followers" nameKey="country" innerRadius={48} outerRadius={76} paddingAngle={3}>
                        {audienceByCountry.map((entry: any, index: number) => (
                          <Cell key={entry.country} fill={['#facc15', '#16a34a', '#60a5fa', '#c084fc', '#fb7185', '#22d3ee'][index % 6]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ background: '#111827', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 8, color: '#fff' }}
                        formatter={(value, name) => [`${value} followers`, name]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <ul className="artist-analytics-country-list">
                    {audienceByCountry.slice(0, 4).map((entry: any) => (
                      <li key={entry.country}><span>{entry.country}</span><strong>{entry.followers.toLocaleString()}</strong></li>
                    ))}
                  </ul>
                </>
              ) : (
                <div className="artist-analytics-empty">No listener location data for this period yet.</div>
              )}
            </section>

            <section className="artist-analytics-panel artist-analytics-supporters-panel">
              <div className="artist-analytics-panel-header">
                <div>
                  <h3>Top Supporters</h3>
                  <p>Your latest followers</p>
                </div>
              </div>
              {analyticsLoading ? (
                <div className="artist-analytics-empty" role="status">Loading supporters...</div>
              ) : topSupporters.length > 0 ? (
                <ul className="artist-analytics-supporter-list">
                  {topSupporters.map((supporter: any) => (
                    <li key={supporter.userId}>
                      {supporter.avatar
                        ? <img src={supporter.avatar} alt="" />
                        : <span className="artist-analytics-supporter-avatar" aria-hidden="true">{supporter.name?.charAt(0)?.toUpperCase() || 'F'}</span>}
                      <span className="artist-analytics-supporter-name">{supporter.name}</span>
                      <strong>Fan</strong>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="artist-analytics-empty">No supporters yet.</div>
              )}
            </section>
          </div>

          <section className="artist-analytics-panel artist-analytics-alltime">
            <div className="artist-analytics-panel-header">
              <div>
                <h3>All-time Track Performance</h3>
                <p>Lifetime plays, likes, and estimated royalties by track</p>
              </div>
            </div>
            {!stats?.topSongs?.length ? (
              <div className="artist-analytics-empty">Upload your tracks to see individual performance.</div>
            ) : (
              <div className="artist-analytics-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Track</th>
                      <th>Genre</th>
                      <th>Total Plays</th>
                      <th>Likes</th>
                      <th>Estimated Royalties</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.topSongs.map((song: any) => (
                      <tr key={song._id}>
                        <td>{song.title}</td>
                        <td>{song.genre || 'Afrobeat'}</td>
                        <td>{(song.plays || 0).toLocaleString()}</td>
                        <td>{(song.likes || 0).toLocaleString()}</td>
                        <td>XAF {((song.plays || 0) * 1.5).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <RecommendationsPanel
            audience="artist"
            artistTopSong={periodTopSongs[0]}
            periodLabel={`last ${analyticsPeriod} days`}
            contentLoading={analyticsLoading}
          />
        </div>
      )}

      {/* Social Interaction */}
      {activeView === 'social' && (
        <div>
          <div className="section-card" style={{ marginBottom: 20 }}>
            <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <h2>💬 Community & Fan Interaction</h2>
                <p style={{ color: 'var(--text-muted)', margin: '4px 0 0', fontSize: '0.88rem' }}>
                  Connect with your listeners across Cameroon and worldwide. Reply with your verified artist badge, pin meaningful feedback, and react to comments.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 8, background: 'var(--bg-tertiary)', padding: 4, borderRadius: 10 }}>
                <button
                  className={`btn-tab ${socialTab === 'tracks' ? 'btn-tab--active' : ''}`}
                  style={{
                    padding: '8px 16px',
                    borderRadius: 8,
                    background: socialTab === 'tracks' ? 'var(--accent-color)' : 'transparent',
                    color: socialTab === 'tracks' ? '#000' : 'var(--text-white)',
                    fontWeight: 700,
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '0.85rem'
                  }}
                  onClick={() => setSocialTab('tracks')}
                >
                  <i className="fas fa-compact-disc" style={{ marginRight: 6 }} /> Track Discussions
                </button>
                <button
                  className={`btn-tab ${socialTab === 'activity' ? 'btn-tab--active' : ''}`}
                  style={{
                    padding: '8px 16px',
                    borderRadius: 8,
                    background: socialTab === 'activity' ? 'var(--accent-color)' : 'transparent',
                    color: socialTab === 'activity' ? '#000' : 'var(--text-white)',
                    fontWeight: 700,
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '0.85rem'
                  }}
                  onClick={() => { setSocialTab('activity'); fetchArtistComments(); }}
                >
                  <i className="fas fa-stream" style={{ marginRight: 6 }} /> Activity Feed
                </button>
              </div>
            </div>
          </div>

          {socialTab === 'tracks' ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', gap: 24, alignItems: 'start' }}>
              {/* Track Selector List (50% Equal Grid) */}
              <div className="section-card" style={{ padding: 20 }}>
                <h3 style={{ fontSize: '1.05rem', marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: '#fff' }}>
                  <span><i className="fas fa-list-music" style={{ marginRight: 8, color: 'var(--accent-color)' }} />Select Track</span>
                  <span style={{ fontSize: '0.8rem', background: 'rgba(250,204,21,0.12)', color: 'var(--accent-color)', padding: '2px 10px', borderRadius: 12, fontWeight: 700 }}>
                    {stats?.topSongs?.length || 0} tracks
                  </span>
                </h3>
                {!stats?.topSongs?.length ? (
                  <div style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                    <i className="fas fa-music" style={{ fontSize: '2rem', opacity: 0.3, marginBottom: 12, display: 'block' }} />
                    Upload tracks to see discussions.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: '680px', overflowY: 'auto', paddingRight: 4 }}>
                    {stats.topSongs.map((song: any) => {
                      const isSelected = (selectedSocialSongId || stats.topSongs[0]?._id) === song._id;
                      return (
                        <div
                          key={song._id}
                          onClick={() => setSelectedSocialSongId(song._id)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 14,
                            padding: '12px 14px',
                            borderRadius: 12,
                            background: isSelected ? 'rgba(250,204,21,0.14)' : 'var(--bg-tertiary)',
                            border: `1.5px solid ${isSelected ? 'var(--accent-color)' : 'rgba(255,255,255,0.06)'}`,
                            boxShadow: isSelected ? '0 4px 18px rgba(250,204,21,0.15)' : 'none',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                          }}
                        >
                          <div style={{ width: 48, height: 48, borderRadius: 10, overflow: 'hidden', background: '#242247', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {song.coverArt ? (
                              <img src={song.coverArt} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                              <i className="fas fa-music" style={{ color: 'var(--accent-color)', fontSize: '1.1rem' }} />
                            )}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 700, fontSize: '0.95rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: isSelected ? 'var(--accent-color)' : '#fff' }}>
                              {song.title}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
                              <span style={{ background: 'rgba(255,255,255,0.06)', padding: '1px 6px', borderRadius: 4 }}>{song.genre || 'Afrobeat'}</span>
                              <span>•</span>
                              <span><i className="fas fa-play" style={{ fontSize: '0.65rem', marginRight: 3, opacity: 0.7 }} />{song.plays || 0} plays</span>
                            </div>
                          </div>
                          {isSelected && (
                            <i className="fas fa-chevron-right" style={{ color: 'var(--accent-color)', fontSize: '0.9rem', marginLeft: 4 }} />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Dedicated Discussion Area (50% Equal Grid) */}
              <div className="section-card" style={{ padding: 20 }}>
                {(() => {
                  const currentSongId = selectedSocialSongId || stats?.topSongs?.[0]?._id;
                  const currentSong = stats?.topSongs?.find((s: any) => s._id === currentSongId);

                  if (!currentSongId) {
                    return (
                      <div style={{ textAlign: 'center', padding: '48px 0', color: 'var(--text-muted)' }}>
                        <i className="fas fa-comments" style={{ fontSize: '2.5rem', opacity: 0.3, display: 'block', marginBottom: 12 }} />
                        <p>No track selected. Upload music to start receiving fan comments.</p>
                      </div>
                    );
                  }

                  return (
                    <div>
                      {currentSong && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 14, paddingBottom: 16, marginBottom: 16, borderBottom: '1px solid var(--border-color)' }}>
                          <div style={{ width: 48, height: 48, borderRadius: 10, overflow: 'hidden', background: '#242247', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {currentSong.coverArt ? (
                              <img src={currentSong.coverArt} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                              <i className="fas fa-compact-disc" style={{ color: 'var(--accent-color)', fontSize: '1.4rem' }} />
                            )}
                          </div>
                          <div>
                            <h3 style={{ margin: 0, fontSize: '1.1rem', color: '#fff' }}>{currentSong.title}</h3>
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                              Discussion thread • Replying as <strong style={{ color: 'var(--accent-color)' }}>{profile?.name || 'Verified Artist'}</strong>
                            </span>
                          </div>
                        </div>
                      )}
                      <CommentsSection
                        songId={currentSongId}
                        artistUserId={profile?.userId?._id || profile?.userId || profile?._id}
                        canModerate={true}
                      />
                    </div>
                  );
                })()}
              </div>
            </div>
          ) : (
            /* Activity Feed across all tracks */
            <div className="section-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
                <h3 style={{ margin: 0, color: 'var(--text-white)' }}>Recent Activity Across All Songs</h3>
                <select
                  className="search-input-db"
                  value={commentSongFilter}
                  onChange={e => setCommentSongFilter(e.target.value)}
                  style={{ width: 'auto', minWidth: 180 }}
                >
                  <option value="all">All tracks</option>
                  {[...new Map(artistComments.filter(c => c.songId?._id).map(c => [c.songId._id, c.songId])).values()].map((song: any) => (
                    <option key={song._id} value={song._id}>{song.title}</option>
                  ))}
                </select>
              </div>

              {artistComments.length === 0 ? (
                <div style={{ padding: 48, textAlign: 'center', background: 'var(--bg-tertiary)', borderRadius: 12 }}>
                  <i className="fas fa-comments" style={{ fontSize: '2.5rem', color: 'var(--text-muted)', opacity: 0.4, marginBottom: 12, display: 'block' }} />
                  <p style={{ color: 'var(--text-muted)', margin: 0 }}>No comments on your songs yet.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {artistComments
                    .filter((c: any) => commentSongFilter === 'all' || c.songId?._id === commentSongFilter)
                    .map((c: any) => (
                      <div key={c._id} style={{ padding: 16, background: 'var(--bg-tertiary)', borderRadius: 12, border: '1px solid rgba(255,255,255,0.05)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--accent-color)', color: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.8rem' }}>
                              {c.userId?.name?.charAt(0)?.toUpperCase() || 'F'}
                            </div>
                            <div>
                              <span style={{ fontWeight: 700, color: 'var(--text-white)', fontSize: '0.9rem' }}>{c.userId?.name || 'Anonymous Fan'}</span>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                On track: <strong style={{ color: 'var(--accent-color)' }}>{c.songId?.title || 'Unknown'}</strong> • {new Date(c.createdAt).toLocaleDateString()}
                              </div>
                            </div>
                          </div>
                          {c.isPinned && (
                            <span style={{ fontSize: '0.72rem', background: 'rgba(250,204,21,0.15)', color: 'var(--accent-color)', padding: '2px 8px', borderRadius: 6, fontWeight: 700 }}>
                              <i className="fas fa-thumbtack" style={{ marginRight: 4 }} /> Pinned
                            </span>
                          )}
                        </div>

                        <div style={{ fontSize: '0.9rem', color: 'rgba(255,255,255,0.9)', margin: '8px 0 12px', paddingLeft: 40, lineHeight: 1.5 }}>
                          {c.content}
                        </div>

                        <div style={{ display: 'flex', gap: 8, paddingLeft: 40, flexWrap: 'wrap', alignItems: 'center' }}>
                          <button
                            className="btn-camsound-outline"
                            style={{ padding: '4px 12px', fontSize: '0.75rem', borderRadius: 20 }}
                            onClick={() => {
                              setSelectedSocialSongId(c.songId?._id);
                              setSocialTab('tracks');
                            }}
                          >
                            <i className="fas fa-comments" style={{ marginRight: 4 }} /> Open Full Thread
                          </button>
                          <button
                            className="btn-camsound-outline"
                            style={{ padding: '4px 12px', fontSize: '0.75rem', borderRadius: 20 }}
                            onClick={async () => {
                              if (c.songId?._id) {
                                await commentsService.pinComment(c.songId._id, c._id, !c.isPinned);
                                fetchArtistComments();
                              }
                            }}
                          >
                            <i className="fas fa-thumbtack" style={{ marginRight: 4 }} /> {c.isPinned ? 'Unpin' : 'Pin'}
                          </button>
                          <button
                            className="btn-camsound-outline"
                            style={{ padding: '4px 12px', fontSize: '0.75rem', borderRadius: 20 }}
                            onClick={() => setReplyingTo(replyingTo === c._id ? null : c._id)}
                          >
                            <i className="fas fa-reply" style={{ marginRight: 4 }} /> Reply
                          </button>
                          <button
                            className="btn-camsound-outline"
                            style={{ padding: '4px 10px', fontSize: '0.75rem', borderRadius: 20, color: '#f87171' }}
                            onClick={() => {
                              if (c.songId?._id) setConfirmDeleteComment({ songId: c.songId._id, commentId: c._id });
                            }}
                          >
                            <i className="fas fa-trash" />
                          </button>
                        </div>

                        {replyingTo === c._id && (
                          <form
                            onSubmit={e => { e.preventDefault(); void handleReply(c); }}
                            style={{ display: 'flex', gap: 8, marginTop: 12, paddingLeft: 40 }}
                          >
                            <input
                              className="search-input-db"
                              value={replyText}
                              onChange={e => setReplyText(e.target.value)}
                              placeholder={`Reply as ${profile?.name || 'Artist'}...`}
                              autoFocus
                            />
                            <button className="btn-camsound-yellow" type="submit" disabled={!replyText.trim()}>
                              Send
                            </button>
                          </form>
                        )}
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Revenue & Royalties */}
      {activeView === 'revenue' && (
        <div className="artist-revenue-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
          <div className="section-card">
            <div className="section-header"><h2>Available Balance</h2></div>
            <h1 style={{ color: 'var(--accent-color)', fontSize: '2.5rem', margin: '0 0 8px' }}>XAF {revenueBalance.toLocaleString()}</h1>
            <p style={{ color: 'var(--text-muted)', margin: '0 0 20px' }}>Available for withdrawal</p>
            <div style={{ padding: 12, borderRadius: 10, background: 'rgba(250,204,21,0.08)', color: 'var(--text-muted)', fontSize: '0.82rem', marginBottom: 20 }}>Min: 5,000 FCFA • Max: 10,000 FCFA/day • Processed on 15th</div>
            <div className="form-field">
              <label>Withdrawal Amount (FCFA)</label>
              <input
                type="number"
                placeholder="e.g. 5000"
                className="search-input-db"
                value={withdrawalAmount}
                onChange={e => setWithdrawalAmount(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label>MTN Mobile Money Number (+237)</label>
              <input
                type="text"
                placeholder="e.g. 670 00 00 00"
                className="search-input-db"
                value={withdrawalMomoNumber}
                onChange={e => setWithdrawalMomoNumber(e.target.value)}
              />
            </div>
            <button
              className="btn-camsound-yellow"
              style={{ width: '100%', justifyContent: 'center' }}
              onClick={() => {
                if (!withdrawalAmount || Number(withdrawalAmount) < 5000) {
                  setWithdrawalMessage('Minimum withdrawal amount is 5,000 FCFA.');
                  return;
                }
                setWithdrawalMessage('');
                setMomoWithdrawModalOpen(true);
              }}
            >
              <i className="fas fa-mobile-alt" style={{ marginRight: 6 }} /> ⚡ Withdraw via MTN MoMo
            </button>
            {withdrawalMessage && (
              <p style={{ marginTop: 12, color: withdrawalMessage.includes('successfully') ? '#27ae60' : '#f87171' }}>
                {withdrawalMessage}
              </p>
            )}
          </div>
          <div className="section-card">
            <div className="section-header"><h2>Withdrawal History</h2></div>

            {withdrawals.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No withdrawals yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {withdrawals.map(w => (
                  <div key={w._id} style={{ display: 'flex', justifyContent: 'space-between', padding: 12, background: 'var(--bg-tertiary)', borderRadius: 8 }}>
                    <div>
                      <div style={{ fontWeight: 600 }}>XAF {w.amount}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{new Date(w.createdAt).toLocaleDateString()}</div>
                    </div>
                    <span style={{ fontSize: '0.8rem', color: w.status === 'completed' ? '#51cf66' : 'var(--text-muted)' }}>{w.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Royalties Breakdown Table — full width */}
          {stats?.topSongs?.length > 0 && (
            <div className="section-card" style={{ gridColumn: '1 / -1' }}>
              <div className="section-header"><h2>Royalties Breakdown by Track</h2></div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-muted)' }}>
                      <th style={{ padding: '10px 12px' }}>Track</th>
                      <th style={{ padding: '10px 12px' }}>Plays</th>
                      <th style={{ padding: '10px 12px' }}>Rate (XAF/play)</th>
                      <th style={{ padding: '10px 12px' }}>Estimated Royalty</th>
                      <th style={{ padding: '10px 12px' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.topSongs.map((song: any) => (
                      <tr key={song._id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        <td style={{ padding: '12px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 10 }}>
                          <i className="fas fa-music" style={{ color: 'var(--accent-color)' }} />
                          {song.title}
                        </td>
                        <td style={{ padding: '12px' }}>{(song.plays || 0).toLocaleString()}</td>
                        <td style={{ padding: '12px', color: 'var(--text-muted)' }}>1.50</td>
                        <td style={{ padding: '12px', color: 'var(--accent-color)', fontWeight: 700 }}>
                          XAF {((song.plays || 0) * 1.5).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td style={{ padding: '12px' }}>
                          <span style={{ fontSize: '0.78rem', background: 'rgba(250,204,21,0.1)', color: 'var(--accent-color)', padding: '3px 10px', borderRadius: 999, fontWeight: 600 }}>
                            {song.status || 'active'}
                          </span>
                        </td>
                      </tr>
                    ))}
                    <tr style={{ borderTop: '2px solid rgba(255,255,255,0.1)', background: 'rgba(250,204,21,0.04)' }}>
                      <td style={{ padding: '12px', fontWeight: 800, color: '#fff' }} colSpan={3}>Total Estimated Royalties</td>
                      <td style={{ padding: '12px', color: 'var(--accent-color)', fontWeight: 800, fontSize: '1rem' }}>
                        XAF {((stats?.totalPlays || 0) * 1.5).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td />
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Subscription Plan */}
      {activeView === 'subscription' && (
        <div className="section-card">
          <div className="section-header"><h2>Artist Subscription Plans</h2><button className="btn-camsound-outline" onClick={openBilling}><i className="fas fa-receipt" /> Manage Billing &amp; Payments</button></div>
          <SubscriptionPlansGrid
            plans={plans}
            currentPlanName={currentPlanName}
            currentPlanTier={currentPlanTier}
            loading={plansLoading}
            error={plansError}
            onSelect={(plan) => setSelectedSubPlan(plan)}
          />

          {subscriptionMessage && (
            <div style={{ marginTop: 20, padding: 16, borderRadius: 12, background: 'rgba(39, 174, 96, 0.08)', color: '#27ae60' }}>
              {subscriptionMessage}
            </div>
          )}
        </div>
      )}

      {/* Notifications */}
      {activeView === 'notifications' && (
        <div className="section-card">
          <div className="section-header">
            <h2>Notifications</h2>
            {notifications.length > 0 && (
              <button className="btn-camsound-outline" style={{ padding: '6px 14px', fontSize: '0.82rem' }} onClick={async () => { await notificationsService.markAllRead(); fetchNotifications(); }}>
                Mark all as read
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
              <i className="fas fa-bell-slash" style={{ fontSize: '2.5rem', opacity: 0.4, display: 'block', marginBottom: 12 }} />
              <p>No notifications yet.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {notifications.map(n => (
                <div key={n._id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px', background: n.isRead ? 'var(--bg-tertiary)' : 'rgba(250,204,21,0.06)', border: '1px solid', borderColor: n.isRead ? 'var(--border-color)' : 'rgba(250,204,21,0.2)', borderRadius: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <i className="fas fa-info-circle" style={{ color: n.isRead ? 'var(--text-muted)' : 'var(--accent-color)' }} />
                    <span style={{ fontSize: '0.9rem', color: n.isRead ? 'var(--text-light)' : 'var(--text-white)', fontWeight: n.isRead ? 400 : 600 }}>{n.message}</span>
                  </div>
                  {!n.isRead && <button className="view-all-btn" onClick={async () => { await notificationsService.markRead(n._id); fetchNotifications(); }}>Mark read</button>}
                </div>
              ))}
            </div>
          )}
          <div style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid var(--border-color)' }}>
            <h3 style={{ margin: '0 0 14px' }}>Notification Preferences</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
              {[
                ['notif_new_followers', 'New Followers'], ['notif_comments', 'Comments'], ['notif_stream_milestones', 'Stream Milestones'], ['notif_revenue_updates', 'Revenue Updates'], ['notif_marketing', 'Marketing']
              ].map(([key, label]) => <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 10, background: 'var(--bg-tertiary)', borderRadius: 8 }}><input type="checkbox" checked={!!(notificationPrefs as any)[key]} onChange={e => setNotificationPrefs(p => ({ ...p, [key]: e.target.checked }))} />{label}</label>)}
            </div>
            <button className="btn-camsound-outline" style={{ marginTop: 14 }} onClick={async () => { try { await notificationSettingsService.updateSettings(notificationPrefs); setNotificationPrefsMessage('Preferences saved.'); } catch { setNotificationPrefsMessage('Unable to save preferences.'); } setTimeout(() => setNotificationPrefsMessage(''), 3000); }}>Save Notification Settings</button>
            {notificationPrefsMessage && <span style={{ marginLeft: 12, color: 'var(--accent-color)', fontSize: '0.85rem' }}>{notificationPrefsMessage}</span>}
          </div>
        </div>
      )}

      {showBilling && createPortal(
        <Modal
          isOpen={showBilling}
          title="Manage Billing"
          onClose={closeBilling}
          size="lg"
          className="artist-billing-modal"
        >
          <div className="artist-billing-content">
            {billingError && <p className="artist-billing-error" role="alert">{billingError}</p>}

            <div className="artist-billing-columns">
              <section className="artist-billing-section" aria-labelledby="billing-payment-method-title">
                <h4 id="billing-payment-method-title">Current Payment Method</h4>
                <div className="artist-billing-method-card">
                  <span className="artist-billing-method-icon" aria-hidden="true">
                    <i className="fas fa-mobile-alt" />
                  </span>
                  <div className="artist-billing-method-details">
                    <strong>
                      {billingLoading
                        ? 'Loading payment method...'
                        : billingError
                          ? 'Payment method unavailable'
                        : savedMomoPhone
                          ? `MTN MoMo: ${maskMomoNumber(savedMomoPhone)}`
                          : 'MTN MoMo account not linked'}
                    </strong>
                    <span className={activeBillingSubscription?.status === 'active' ? 'artist-billing-active' : 'artist-billing-inactive'}>
                      {billingLoading
                        ? 'Checking subscription...'
                        : billingError
                          ? 'Subscription status unavailable'
                        : activeBillingSubscription?.status === 'active'
                        ? `Active Subscription${activeBillingSubscription.planName ? ` · ${activeBillingSubscription.planName}` : ''}`
                        : 'No active subscription'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  className="artist-billing-update-button"
                  onClick={() => {
                    setBillingPhone(savedMomoPhone.replace(/\D/g, '').replace(/^237/, ''));
                    setBillingPhoneError('');
                    setBillingPhoneMessage('');
                    setEditingBillingPhone(true);
                  }}
                  disabled={billingLoading}
                >
                  <i className="fas fa-pen-to-square" aria-hidden="true" />
                  {savedMomoPhone ? 'Update MoMo Account' : 'Add MoMo Account'}
                </button>
                {billingPhoneMessage && <p className="artist-billing-success" role="status">{billingPhoneMessage}</p>}
              </section>

              <section className="artist-billing-section" aria-labelledby="billing-history-title">
                <h4 id="billing-history-title">Billing History</h4>
                <div className="artist-billing-history">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Date</th>
                        <th scope="col">Amount</th>
                        <th scope="col">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {billingLoading ? (
                        <tr><td colSpan={3} className="artist-billing-empty">Loading billing history...</td></tr>
                      ) : billingError ? (
                        <tr><td colSpan={3} className="artist-billing-empty">Unable to load billing history.</td></tr>
                      ) : billingHistory.length === 0 ? (
                        <tr><td colSpan={3} className="artist-billing-empty">No billing records yet.</td></tr>
                      ) : billingHistory.map((payment) => {
                        const status = (payment.status || 'pending').toLowerCase();
                        const statusLabel = status.charAt(0).toUpperCase() + status.slice(1);
                        const currency = payment.currency === 'XAF' || !payment.currency ? 'FCFA' : payment.currency;
                        return (
                          <tr key={payment._id}>
                            <td>{formatBillingDate(payment.createdAt)}</td>
                            <td>{Number(payment.amount || 0).toLocaleString()} {currency}</td>
                            <td><span className={`artist-billing-status artist-billing-status--${status}`}>{statusLabel}</span></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>

            <div className="artist-billing-renewal" role="status">
              <i className="fas fa-triangle-exclamation" aria-hidden="true" />
              <p>
                {billingLoading
                  ? 'Loading subscription details...'
                  : billingError
                    ? 'Subscription details are unavailable right now. Please try again.'
                  : activeBillingSubscription?.status === 'active'
                  ? activeBillingSubscription.endDate
                    ? `${activeBillingSubscription.autoRenew ? 'Your subscription will renew' : 'Your subscription ends'} on ${formatBillingDate(activeBillingSubscription.endDate)}.`
                    : 'Your subscription is active. Review your plan details before making changes.'
                  : 'You do not have an active subscription. Choose a plan to get started.'}
              </p>
            </div>

            <div className="artist-billing-footer">
              <button type="button" className="artist-billing-secondary-button" onClick={closeBilling}>
                Close
              </button>
              <button type="button" className="artist-billing-change-button" onClick={closeBilling}>
                <i className="fas fa-credit-card" aria-hidden="true" />
                Change Subscription Plan
              </button>
            </div>
          </div>
        </Modal>,
        document.body,
      )}

      {showBilling && editingBillingPhone && createPortal(
        <div className="artist-momo-update-overlay" onClick={closeMomoUpdate}>
          <section
            className="artist-momo-update-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="artist-momo-update-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="artist-momo-update-hero">
              <span className="artist-momo-update-brand">MTN MoMo</span>
              <span className="artist-momo-update-icon" aria-hidden="true">
                <i className="fas fa-money-bill-wave" />
              </span>
              <h2 id="artist-momo-update-title">Update MoMo Account</h2>
              <p>Change your payment number</p>
            </header>
            <form className="artist-momo-update-form" onSubmit={handleSaveBillingPhone}>
              <label htmlFor="billing-momo-phone">NEW MOMO NUMBER</label>
              <div className="artist-momo-update-input">
                <span>CM&nbsp; +237</span>
                <input
                  id="billing-momo-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  placeholder="6XX XXX XXX"
                  value={billingPhone}
                  onChange={(event) => {
                    setBillingPhone(event.target.value);
                    setBillingPhoneError('');
                  }}
                  aria-invalid={Boolean(billingPhoneError)}
                  aria-describedby={billingPhoneError ? 'billing-momo-error' : 'billing-momo-help'}
                  autoFocus
                />
              </div>
              {billingPhoneError && <p id="billing-momo-error" className="artist-momo-update-error" role="alert">{billingPhoneError}</p>}
              <p id="billing-momo-help" className="artist-momo-update-help">
                <i className="fas fa-circle-info" aria-hidden="true" />
                Your future subscription payments and earnings withdrawals will be processed using this number.
              </p>
              <button type="submit" className="artist-momo-update-submit" disabled={savingBillingPhone}>
                <i className="fas fa-floppy-disk" aria-hidden="true" />
                {savingBillingPhone ? 'Updating...' : 'Update Account'}
              </button>
              <button type="button" className="artist-momo-update-cancel" onClick={closeMomoUpdate} disabled={savingBillingPhone}>
                Cancel
              </button>
            </form>
          </section>
        </div>,
        document.body,
      )}

      {/* Edit Song Modal */}
      {editingSong && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
          <div style={{ background: 'var(--bg-secondary)', padding: 24, borderRadius: 16, width: '100%', maxWidth: 400, border: '1px solid var(--border-color)' }}>
            <h3 style={{ margin: '0 0 20px', color: '#fff' }}>Edit Track</h3>
            <div className="form-field" style={{ marginBottom: 16 }}>
              <label>Track Title</label>
              <input
                type="text"
                value={editForm.title}
                onChange={e => setEditForm(prev => ({ ...prev, title: e.target.value }))}
                className="search-input-db"
              />
            </div>
            <div className="form-field" style={{ marginBottom: 20 }}>
              <label>Genre</label>
              <select
                value={editForm.genre}
                onChange={e => setEditForm(prev => ({ ...prev, genre: e.target.value }))}
                className="search-input-db"
              >
                {['Afrobeat','Makossa','Bikutsi','Assiko','Hip Hop','R&B','Ndombolo','Highlife'].map(g => <option key={g}>{g}</option>)}
              </select>
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <button
                onClick={() => setEditingSong(null)}
                style={{ flex: 1, padding: '10px', background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: 8, color: '#fff', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                onClick={handleSaveEdit}
                style={{ flex: 1, padding: '10px', background: 'var(--accent-color)', border: 'none', borderRadius: 8, color: '#000', fontWeight: 700, cursor: 'pointer' }}
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MoMo Withdrawal Simulation Modal */}
      {momoWithdrawModalOpen && (
        <MoMoPaymentModal
          isOpen={momoWithdrawModalOpen}
          onClose={() => setMomoWithdrawModalOpen(false)}
          mode="withdrawal"
          amount={Number(withdrawalAmount) || 5000}
          initialPhone={withdrawalMomoNumber || savedMomoPhone}
          onSuccess={async () => {
            setWithdrawalMessage(`Withdrawal of ${Number(withdrawalAmount).toLocaleString()} FCFA successfully processed via MTN MoMo.`);
            setWithdrawalAmount('');
            setWithdrawalMomoNumber('');
            await fetchWithdrawals();
          }}
        />
      )}

      {/* MoMo Subscription Modal */}
      {selectedSubPlan && (
        <MoMoPaymentModal
          isOpen={Boolean(selectedSubPlan)}
          onClose={() => setSelectedSubPlan(null)}
          mode="subscription"
          amount={Number(selectedSubPlan.price) || 0}
          planName={selectedSubPlan.name}
          planPeriod={selectedSubPlan.period || '/month'}
          initialPhone={savedMomoPhone}
          onSuccess={() => {
            setSubscriptionMessage(`Subscribed to ${selectedSubPlan.name} plan via MTN MoMo 🎉`);
            setCurrentPlanName(selectedSubPlan.name);
            setCurrentPlanTier(/vip|premium|pro|annual/i.test(selectedSubPlan.name) ? 'premium' : null);
          }}
        />
      )}
      {/* Styled Song Delete Confirmation Modal */}
      {confirmDeleteSong && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: 20 }}>
          <div style={{ background: '#121614', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 16, padding: '28px 32px', maxWidth: 440, width: '100%', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <div style={{ width: 42, height: 42, borderRadius: 12, background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem' }}>
                <i className="fas fa-exclamation-triangle" />
              </div>
              <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#fff' }}>Delete Track</h3>
            </div>
            <p style={{ color: '#94a3b8', fontSize: '0.9rem', lineHeight: 1.6, margin: '0 0 24px' }}>
              Are you sure you want to delete <strong style={{ color: '#fff' }}>&ldquo;{confirmDeleteSong.title}&rdquo;</strong>? This action cannot be undone.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <button
                onClick={() => setConfirmDeleteSong(null)}
                style={{ padding: '10px 18px', background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#e2e8f0', cursor: 'pointer', fontWeight: 600, fontSize: '0.88rem' }}
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDeleteSong}
                disabled={deletingSong?._id === confirmDeleteSong._id}
                style={{ padding: '10px 20px', background: '#ef4444', border: 'none', borderRadius: 8, color: '#fff', cursor: 'pointer', fontWeight: 600, fontSize: '0.88rem' }}
              >
                {deletingSong?._id === confirmDeleteSong._id ? 'Deleting...' : 'Delete Track'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Styled Comment Delete Confirmation Modal */}
      {confirmDeleteComment && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: 20 }}>
          <div style={{ background: '#121614', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 16, padding: '28px 32px', maxWidth: 440, width: '100%', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <div style={{ width: 42, height: 42, borderRadius: 12, background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem' }}>
                <i className="fas fa-trash" />
              </div>
              <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#fff' }}>Delete Comment</h3>
            </div>
            <p style={{ color: '#94a3b8', fontSize: '0.9rem', lineHeight: 1.6, margin: '0 0 24px' }}>
              Are you sure you want to delete this comment? This action cannot be undone.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <button
                onClick={() => setConfirmDeleteComment(null)}
                style={{ padding: '10px 18px', background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#e2e8f0', cursor: 'pointer', fontWeight: 600, fontSize: '0.88rem' }}
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDeleteComment}
                style={{ padding: '10px 20px', background: '#ef4444', border: 'none', borderRadius: 8, color: '#fff', cursor: 'pointer', fontWeight: 600, fontSize: '0.88rem' }}
              >
                Delete Comment
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </Layout>
  );
};

export default ArtistDashboard;
