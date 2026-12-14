import React, { useEffect, useState } from 'react';
import { notificationsService, songsService, subscriptionsService } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import './RecommendationsPanel.css';

type Audience = 'fan' | 'artist' | 'admin';

interface RecommendationSong {
  _id?: string;
  title: string;
  artist?: string;
  artistId?: { name?: string } | string;
  plays?: number;
  createdAt?: string;
  status?: string;
  moderationStatus?: string;
}

interface AccountNotification {
  _id?: string;
  type?: string;
  title?: string;
  message?: string;
  isRead?: boolean;
  read?: boolean;
  createdAt?: string;
}

interface SubscriptionRecord {
  status?: string;
  endDate?: string;
}

interface ApiListResponse<T> {
  data?: {
    success?: boolean;
    data?: T[];
    message?: string;
  };
}

interface RecommendationsPanelProps {
  audience: Audience;
  latestSongs?: RecommendationSong[];
  trendingSongs?: RecommendationSong[];
  contentLoading?: boolean;
  artistTopSong?: RecommendationSong;
  periodLabel?: string;
}

const getRows = <T,>(response: ApiListResponse<T>, label: string): T[] => {
  if (!response.data?.success || !Array.isArray(response.data.data)) {
    throw new Error(response.data?.message || `Unable to load ${label}.`);
  }
  return response.data.data;
};

const RecommendationsPanel: React.FC<RecommendationsPanelProps> = ({
  audience,
  latestSongs,
  trendingSongs,
  contentLoading = false,
  artistTopSong,
  periodLabel = 'selected period',
}) => {
  const { t } = useLanguage();
  const [fetchedLatest, setFetchedLatest] = useState<RecommendationSong[]>([]);
  const [fetchedTrending, setFetchedTrending] = useState<RecommendationSong[]>([]);
  const [accountNotifications, setAccountNotifications] = useState<AccountNotification[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const fetchRecommendations = async () => {
      setLoading(true);
      setError('');

      const latestRequest = latestSongs
        ? Promise.resolve(latestSongs)
        : songsService.getSongs({ limit: 6, sort: 'date' }).then(response => getRows<RecommendationSong>(response, 'latest releases'));
      const trendingRequest = trendingSongs
        ? Promise.resolve(trendingSongs)
        : songsService.getSongs({ limit: 20, sort: 'plays' }).then(response => getRows<RecommendationSong>(response, 'popular songs'));
      const accountRequest = audience === 'admin'
        ? subscriptionsService.getSubscriptions().then(response => ({
          kind: 'subscriptions' as const,
          rows: getRows<SubscriptionRecord>(response, 'subscription status'),
        }))
        : notificationsService.getNotifications().then(response => ({
          kind: 'notifications' as const,
          rows: getRows<AccountNotification>(response, 'account notifications'),
        }));

      const [latestResult, trendingResult, accountResult] = await Promise.allSettled([
        latestRequest,
        trendingRequest,
        accountRequest,
      ]);

      if (!active) return;
      const failures: string[] = [];

      if (latestResult.status === 'fulfilled') setFetchedLatest(latestResult.value);
      else failures.push('latest releases');

      if (trendingResult.status === 'fulfilled') setFetchedTrending(trendingResult.value);
      else failures.push('popular songs');

      if (accountResult.status === 'fulfilled') {
        if (accountResult.value.kind === 'subscriptions') setSubscriptions(accountResult.value.rows);
        else setAccountNotifications(accountResult.value.rows);
      } else {
        failures.push(audience === 'admin' ? 'subscription status' : 'account notifications');
      }

      setError(failures.length ? `Some recommendations could not be loaded: ${failures.join(', ')}.` : '');
      setLoading(false);
    };

    void fetchRecommendations();
    return () => { active = false; };
  }, [audience, latestSongs, trendingSongs]);

  const latest = latestSongs ?? fetchedLatest;
  const popular = trendingSongs ?? fetchedTrending;
  const publicSongs = (items: RecommendationSong[]) => audience === 'admin'
    ? items.filter(song => song.status === 'active' && song.moderationStatus === 'approved')
    : items;
  const latestSong = publicSongs(latest)[0];
  const popularSong = publicSongs(popular)[0];
  const expiryNotification = audience === 'admin'
    ? null
    : accountNotifications.find(notification => {
      const message = `${notification.title || ''} ${notification.message || ''}`.toLowerCase();
      return (notification.type === 'subscription' || message.includes('subscription')) && message.includes('expir');
    });

  const now = Date.now();
  const soon = now + 7 * 24 * 60 * 60 * 1000;
  const expiredCount = subscriptions.filter(subscription => subscription.status?.toLowerCase() === 'expired').length;
  const expiringCount = subscriptions.filter(subscription => {
    if (subscription.status?.toLowerCase() !== 'active' || !subscription.endDate) return false;
    const endDate = new Date(subscription.endDate).getTime();
    return Number.isFinite(endDate) && endDate >= now && endDate <= soon;
  }).length;

  const artistName = (song: RecommendationSong) =>
    song.artist || (typeof song.artistId === 'object' ? song.artistId?.name : undefined) || 'CamSound artist';
  const formatPlays = (plays?: number) => `${Number(plays || 0).toLocaleString()} plays`;
  const latestDate = latestSong?.createdAt ? new Date(latestSong.createdAt) : null;
  const latestDateLabel = latestDate && Number.isFinite(latestDate.getTime())
    ? latestDate.toLocaleDateString()
    : '';

  const recommendationCount = Number(Boolean(latestSong))
    + Number(Boolean(popularSong))
    + Number(Boolean(artistTopSong))
    + Number(Boolean(expiryNotification))
    + Number(audience === 'admin');

  return (
    <section className="recommendations-panel" aria-labelledby="recommendations-title">
      <header className="recommendations-panel-header">
        <div>
          <span className="recommendations-eyebrow"><i className="fas fa-sparkles" aria-hidden="true" /> {t('recommendations.eyebrow', 'FOR YOU')}</span>
          <h2 id="recommendations-title">{t('recommendations.title', 'Recommendations')}</h2>
          <p>{t('recommendations.subtitle', 'Fresh releases, popular tracks, and important account updates.')}</p>
        </div>
        {loading || contentLoading ? (
          <span className="recommendations-loading" role="status">{t('common.loading', 'Updating…')}</span>
        ) : null}
      </header>

      {error && <p className="recommendations-error" role="status">{error}</p>}

      <div className="recommendations-highlights">
        <article className="recommendation-highlight latest">
          <span className="recommendation-icon"><i className="fas fa-compact-disc" aria-hidden="true" /></span>
          <div>
            <h3>{t('recommendations.latest_release', 'Latest Release')}</h3>
            {contentLoading || loading ? (
              <p>{t('common.loading', 'Updating…')}</p>
            ) : latestSong ? (
              <>
                <p className="recommendation-song-title">{latestSong.title}</p>
                <p className="recommendation-detail">{artistName(latestSong)}{latestDateLabel ? ` · ${latestDateLabel}` : ''}</p>
              </>
            ) : (
              <p>{t('recommendations.no_latest', 'No new releases are available yet.')}</p>
            )}
          </div>
        </article>

        <article className="recommendation-highlight popular">
          <span className="recommendation-icon"><i className="fas fa-fire" aria-hidden="true" /></span>
          <div>
            <h3>{t('recommendations.most_played', 'Most Played')}</h3>
            {contentLoading || loading ? (
              <p>{t('common.loading', 'Updating…')}</p>
            ) : popularSong ? (
              <>
                <p className="recommendation-song-title">{popularSong.title}</p>
                <p className="recommendation-detail">{artistName(popularSong)} · {formatPlays(popularSong.plays)}</p>
              </>
            ) : (
              <p>{t('recommendations.no_popular', 'Popular tracks will appear as listeners play music.')}</p>
            )}
          </div>
        </article>

        {artistTopSong && (
          <article className="recommendation-highlight artist">
            <span className="recommendation-icon"><i className="fas fa-trophy" aria-hidden="true" /></span>
            <div>
              <h3>{t('recommendations.artist_top_song', 'Your Top Song')}</h3>
              <p className="recommendation-song-title">{artistTopSong.title}</p>
              <p className="recommendation-detail">{formatPlays(artistTopSong.plays)} {t('recommendations.during', 'during')} {periodLabel}</p>
            </div>
          </article>
        )}

        {audience === 'admin' && (
          <article className="recommendation-highlight admin">
            <span className="recommendation-icon"><i className="fas fa-calendar-check" aria-hidden="true" /></span>
            <div>
              <h3>{t('recommendations.subscription_health', 'Subscription Health')}</h3>
              {loading ? (
                <p>{t('common.loading', 'Updating…')}</p>
              ) : (
                <>
                  <p className="recommendation-song-title">{expiredCount} expired</p>
                  <p className="recommendation-detail">{expiringCount} expiring in the next 7 days</p>
                </>
              )}
            </div>
          </article>
        )}
      </div>

      <div className="recommendations-list">
        <h3>{t('recommendations.next_steps', 'Recommended next steps')}</h3>
        <ul>
          {latestSong && <li><i className="fas fa-check" aria-hidden="true" />Discover the latest release, <strong>{latestSong.title}</strong> by {artistName(latestSong)}.</li>}
          {popularSong && <li><i className="fas fa-check" aria-hidden="true" />Explore <strong>{popularSong.title}</strong>, currently the most-played available track.</li>}
          {artistTopSong && <li><i className="fas fa-check" aria-hidden="true" />Share <strong>{artistTopSong.title}</strong> with your audience; it leads your plays for the {periodLabel}.</li>}
          {expiryNotification && <li className="recommendation-alert"><i className="fas fa-exclamation-circle" aria-hidden="true" /><span>{expiryNotification.message || expiryNotification.title}</span></li>}
          {audience === 'admin' && (
            <li className={expiredCount || expiringCount ? 'recommendation-alert' : ''}>
              <i className={`fas ${expiredCount || expiringCount ? 'fa-exclamation-circle' : 'fa-check'}`} aria-hidden="true" />
              {expiredCount || expiringCount
                ? `Review ${expiredCount} expired and ${expiringCount} soon-to-expire subscriptions.`
                : 'No expired or soon-to-expire subscriptions need review.'}
            </li>
          )}
          {audience === 'artist' && !artistTopSong && !contentLoading && !loading && (
            <li><i className="fas fa-lightbulb" aria-hidden="true" />Track performance suggestions will appear once your songs have plays in this period.</li>
          )}
          {!recommendationCount && !loading && !contentLoading && (
            <li><i className="fas fa-lightbulb" aria-hidden="true" />New recommendations will appear as music and activity become available.</li>
          )}
        </ul>
      </div>
    </section>
  );
};

export default RecommendationsPanel;
