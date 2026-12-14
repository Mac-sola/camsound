import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { artistsService, followsService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ArtistSocialLinks from './ArtistSocialLinks';
import Modal from './Modal';
import MoMoPaymentModal from './MoMoPaymentModal';

interface ArtistDetailsModalProps {
  artist: { _id: string; name: string; genre?: string; followers?: number; image?: string } | null;
  onClose: () => void;
}

interface ArtistStats {
  totalPlays?: number;
  totalLikes?: number;
  totalDownloads?: number;
}

const formatArtistStat = (value: number | undefined, loading: boolean) => {
  if (loading) return '...';
  return typeof value === 'number' ? value.toLocaleString() : '—';
};

const ArtistDetailsModal: React.FC<ArtistDetailsModalProps> = ({ artist, onClose }) => {
  const toast = useToast();
  const { user } = useAuth();
  const [details, setDetails] = useState<any>(artist);
  const [stats, setStats] = useState<ArtistStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState('');
  const [detailsError, setDetailsError] = useState('');
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [isTipModalOpen, setIsTipModalOpen] = useState(false);
  const [tipSuccessMsg, setTipSuccessMsg] = useState('');

  useEffect(() => {
    setDetails(artist);
    setStats(null);
    setStatsError('');
    setDetailsError('');
    setIsFollowing(false);
    setIsTipModalOpen(false);
    setTipSuccessMsg('');
    if (!artist) {
      setLoading(false);
      setStatsLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    if (user) followsService.getFollowing().then(response => {
      if (cancelled) return;
      const list = response.data?.data ?? response.data ?? [];
      setIsFollowing(list.some((follow: any) => (follow.artistId?._id || follow.artistId || follow._id) === artist._id));
    }).catch(() => { if (!cancelled) setIsFollowing(false); });
    artistsService.getArtist(artist._id)
      .then(response => {
        if (!cancelled && response.data?.success) setDetails(response.data.data);
      })
      .catch(error => {
        if (!cancelled) setDetailsError(error.response?.data?.message || 'Unable to load artist details.');
      })
      .finally(() => { if (!cancelled) setLoading(false); });

    if (user) {
      setStatsLoading(true);
      artistsService.getArtistStats(artist._id)
        .then(response => {
          if (cancelled) return;
          if (response.data?.success) setStats(response.data.data);
          else setStatsError(response.data?.message || 'Artist statistics are unavailable.');
        })
        .catch(error => {
          if (!cancelled) setStatsError(error.response?.data?.message || 'Artist statistics are unavailable.');
        })
        .finally(() => {
          if (!cancelled) setStatsLoading(false);
        });
    } else {
      setStatsLoading(false);
      setStatsError('Sign in to view artist statistics.');
    }

    return () => { cancelled = true; };
  }, [artist, user]);

  const handleFollow = async () => {
    if (!details?._id) return;
    setFollowLoading(true);
    try {
      if (isFollowing) {
        await followsService.unfollowArtist(details._id);
        toast.info(`Unfollowed ${details.name}`);
      } else {
        await followsService.followArtist(details._id);
        toast.success(`You are now following ${details.name}!`);
      }
      setIsFollowing(value => !value);
    } catch {
      toast.error(`Unable to update follow for ${details.name}`);
    } finally {
      setFollowLoading(false);
    }
  };

  if (!artist) return null;

  const followers = Number(details?.followers || 0);

  return createPortal(
    <>
      <Modal
        isOpen={Boolean(artist)}
        title="Artist Profile"
        size="lg"
        className="artist-profile-popup-modal"
        onClose={onClose}
      >
        {details && (
          <div className="artist-profile-popup-content">
            <div className="artist-profile-popup-main">
              <div className="artist-profile-popup-avatar">
                {details.image
                  ? <img src={details.image} alt={details.name} />
                  : <span aria-hidden="true">{details.name?.charAt(0)?.toUpperCase() || 'A'}</span>}
              </div>

              <div className="artist-profile-popup-details">
                <h2>{details.name}</h2>
                <p className="artist-profile-popup-meta">
                  {details.genre || 'Artist'} <span aria-hidden="true">•</span> {followers.toLocaleString()} {followers === 1 ? 'follower' : 'followers'}
                </p>

                <div className="artist-profile-popup-social">
                  <ArtistSocialLinks artist={details} emptyMessage="No social links provided" />
                </div>

                <div className="artist-profile-popup-actions-row">
                  <div className="artist-profile-popup-actions">
                    <button
                      type="button"
                      className={`artist-profile-popup-follow${isFollowing ? ' is-following' : ''}`}
                      onClick={handleFollow}
                      disabled={followLoading}
                    >
                      {followLoading
                        ? 'Updating...'
                        : isFollowing
                          ? <><i className="fas fa-check" aria-hidden="true" /> Following</>
                          : 'Follow'}
                    </button>
                    <button type="button" className="artist-profile-popup-tip" onClick={() => setIsTipModalOpen(true)}>
                      <i className="fas fa-coins" aria-hidden="true" />
                      Tip with MoMo
                    </button>
                  </div>

                  <div className="artist-profile-popup-stats" aria-label="Artist statistics">
                    {[
                      { label: 'Plays', value: stats?.totalPlays },
                      { label: 'Likes', value: stats?.totalLikes },
                      { label: 'Downloads', value: stats?.totalDownloads },
                    ].map((stat) => (
                      <div className="artist-profile-popup-stat" key={stat.label}>
                        <strong>{formatArtistStat(stat.value, statsLoading)}</strong>
                        <span>{stat.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {statsError && <p className="artist-profile-popup-error" role="status">{statsError}</p>}
                {detailsError && <p className="artist-profile-popup-error" role="alert">{detailsError}</p>}
                {loading && <p className="artist-profile-popup-loading" role="status">Loading artist details...</p>}
              </div>
            </div>

            {tipSuccessMsg && <p className="artist-profile-popup-tip-success" role="status">{tipSuccessMsg}</p>}

            <section className="artist-profile-popup-bio" aria-labelledby="artist-profile-popup-bio-title">
              <h3 id="artist-profile-popup-bio-title">About the Artist</h3>
              <p>{details.bio?.trim() || 'No biography available'}</p>
            </section>
          </div>
        )}
      </Modal>

      {isTipModalOpen && details && (
        <MoMoPaymentModal
          isOpen={isTipModalOpen}
          onClose={() => setIsTipModalOpen(false)}
          mode="tip"
          amount={1000}
          artistName={details.name}
          artistId={details._id}
          onSuccess={(data) => {
            setTipSuccessMsg(`Successfully sent ${data.amount.toLocaleString()} FCFA tip to ${details.name} via MTN MoMo! 🎉`);
          }}
        />
      )}
    </>,
    document.body,
  );
};

export default ArtistDetailsModal;

