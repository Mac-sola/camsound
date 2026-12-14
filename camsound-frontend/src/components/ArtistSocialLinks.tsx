import React from 'react';

interface ArtistSocialLinksProps {
  artist: {
    instagramUrl?: string;
    twitterUrl?: string;
    facebookUrl?: string;
    youtubeUrl?: string;
  };
  emptyMessage?: string;
}

const SOCIAL_LINKS = [
  { field: 'instagramUrl', label: 'Instagram', platform: 'instagram', icon: 'fa-instagram', baseUrl: 'https://instagram.com/', normalizeHandle: true },
  { field: 'twitterUrl', label: 'Twitter / X', platform: 'twitter', icon: 'fa-twitter', baseUrl: 'https://twitter.com/', normalizeHandle: true },
  { field: 'facebookUrl', label: 'Facebook', platform: 'facebook', icon: 'fa-facebook', baseUrl: 'https://facebook.com/', normalizeHandle: false },
  { field: 'youtubeUrl', label: 'YouTube', platform: 'youtube', icon: 'fa-youtube', baseUrl: 'https://youtube.com/', normalizeHandle: false },
] as const;

const normalizeSocialUrl = (value: string, baseUrl: string, normalizeHandle: boolean) => {
  const trimmedValue = value.trim();
  if (!trimmedValue || /^(?:#|@|n\/?a|none|null|undefined)$/i.test(trimmedValue)) return null;

  if (/^https?:\/\//i.test(trimmedValue)) {
    try {
      const url = new URL(trimmedValue);
      return url.pathname === '/' ? null : trimmedValue;
    } catch {
      return null;
    }
  }

  const handle = normalizeHandle ? trimmedValue.replace(/^@/, '').trim() : trimmedValue;
  if (!handle || handle === '#') return null;
  return `${baseUrl}${handle}`;
};

const ArtistSocialLinks: React.FC<ArtistSocialLinksProps> = ({ artist, emptyMessage }) => {
  const links = SOCIAL_LINKS.flatMap(link => {
    const value = artist[link.field];
    if (!value) return [];
    const url = normalizeSocialUrl(value, link.baseUrl, link.normalizeHandle);
    if (!url) return [];

    return [{
      ...link,
      url,
    }];
  });

  if (links.length === 0) return emptyMessage ? <span>{emptyMessage}</span> : null;

  return (
    <div className="artist-social-links" aria-label="Artist social links">
      {links.map(link => (
        <a
          key={link.label}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`social-icon ${link.platform}`}
          aria-label={`Visit ${link.label}`}
          title={`Visit ${link.label}`}
          onClick={event => event.stopPropagation()}
        >
          <i className={`fab ${link.icon}`} aria-hidden="true" />
        </a>
      ))}
    </div>
  );
};

export default ArtistSocialLinks;
