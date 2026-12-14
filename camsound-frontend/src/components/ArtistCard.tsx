import React from 'react';
import ArtistSocialLinks from './ArtistSocialLinks';

export interface ArtistItem {
  _id: string;
  name: string;
  genre?: string;
  followers?: number;
  image?: string;
  bio?: string;
  instagramUrl?: string;
  twitterUrl?: string;
  facebookUrl?: string;
  youtubeUrl?: string;
}

interface ArtistCardProps {
  artist: ArtistItem;
  isFollowing?: boolean;
  onFollowToggle?: (artist: ArtistItem) => void;
  onArtistClick?: (artist: ArtistItem) => void;
}

export const ArtistCard: React.FC<ArtistCardProps> = ({
  artist,
  isFollowing = false,
  onFollowToggle,
  onArtistClick,
}) => {
  return (
    <div
      className="artist-card"
      onClick={() => onArtistClick?.(artist)}
      role="button"
      tabIndex={0}
    >
      <div className="artist-avatar">
        {artist.image ? (
          <img src={artist.image} alt={artist.name} loading="lazy" />
        ) : (
          artist.name?.charAt(0)?.toUpperCase() || 'A'
        )}
      </div>

      <h4 title={artist.name}>{artist.name}</h4>
      <p>{(artist.followers || 0).toLocaleString()} followers</p>

      {onFollowToggle && (
        <button
          type="button"
          className={`follow-btn ${isFollowing ? 'following' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            onFollowToggle(artist);
          }}
        >
          {isFollowing ? 'Following' : 'Follow'}
        </button>
      )}

      <ArtistSocialLinks artist={artist} />
    </div>
  );
};

export default ArtistCard;
