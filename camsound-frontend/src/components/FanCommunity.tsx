import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { commentsService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

interface CommentUser {
  _id?: string;
  name?: string;
  avatar?: string;
}

interface Reply {
  _id: string;
  content: string;
  userId?: CommentUser;
  createdAt?: string;
}

interface Post {
  _id: string;
  content: string;
  userId?: CommentUser;
  createdAt?: string;
  songId?: { _id?: string; title?: string };
  likes?: string[];
  replies?: Reply[];
}

function isSongPost(value: unknown): value is Post {
  if (typeof value !== 'object' || value === null || !('_id' in value) || typeof value._id !== 'string' ||
      !('content' in value) || typeof value.content !== 'string' || !('songId' in value)) {
    return false;
  }
  const song = value.songId;
  return typeof song === 'object' && song !== null && '_id' in song && typeof song._id === 'string';
}

function songPostsFrom(data: unknown): Post[] {
  return Array.isArray(data) ? data.filter(isSongPost) : [];
}

const TRENDING_TOPICS = [
  { label: 'New Makossa Drop', count: 134 },
  { label: 'Top Camer Artists 2026', count: 98 },
  { label: 'Afrobeat Summer Playlist', count: 82 },
  { label: 'Best Bikutsi Beats', count: 71 },
  { label: 'Yaoundé Underground', count: 55 },
];

const QUICK_REACTIONS = ['🔥', '❤️', '🎵', '👏'];

const FanCommunity: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(false);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [likingPostIds, setLikingPostIds] = useState<Set<string>>(new Set());
  const [likedPosts, setLikedPosts] = useState<Record<string, boolean>>({});
  const [postLikeCounts, setPostLikeCounts] = useState<Record<string, number>>({});
  const [postReactions, setPostReactions] = useState<Record<string, Record<string, number>>>({});
  const [myReactions, setMyReactions] = useState<Record<string, string>>({});

  // Load recent community activity
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await commentsService.getRecentActivity();
        setPosts(songPostsFrom(res.data?.data ?? res.data));
      } catch {
        setPosts([]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const formatTime = (iso?: string) => {
    if (!iso) return '';
    const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
    if (diff < 60) return `${diff}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return new Date(iso).toLocaleDateString();
  };

  const getSongId = (post: Post) => post.songId?._id;

  const handleLike = async (post: Post) => {
    const songId = getSongId(post);
    if (!songId) return;
    setLikingPostIds(current => new Set(current).add(post._id));
    try {
      const response = await commentsService.likeComment(songId, post._id);
      setLikedPosts(current => ({ ...current, [post._id]: Boolean(response.data?.liked) }));
      setPostLikeCounts(current => ({
        ...current,
        [post._id]: response.data?.likesCount ?? post.likes?.length ?? 0,
      }));
    } catch {
      toast.error('Unable to update comment like');
    } finally {
      setLikingPostIds(current => {
        const next = new Set(current);
        next.delete(post._id);
        return next;
      });
    }
  };

  const handleReply = async (post: Post) => {
    const songId = getSongId(post);
    if (!songId || !replyContent.trim()) return;
    setReplySubmitting(true);
    try {
      await commentsService.postComment(songId, replyContent.trim(), post._id);
      setReplyContent('');
      setReplyingTo(null);
      toast.success('Reply submitted to conversation!');
      const res = await commentsService.getRecentActivity();
      setPosts(songPostsFrom(res.data?.data ?? res.data));
    } catch {
      toast.error('Unable to post reply. Please try again.');
    } finally {
      setReplySubmitting(false);
    }
  };

  const handleReact = (postId: string, emoji: string) => {
    setPostReactions(prev => {
      const current = { ...(prev[postId] || {}) };
      const currentEmoji = myReactions[postId];
      
      if (currentEmoji === emoji) {
        // Toggle off
        current[emoji] = Math.max(0, (current[emoji] || 1) - 1);
        setMyReactions(r => {
          const next = { ...r };
          delete next[postId];
          return next;
        });
      } else {
        // Remove previous if any
        if (currentEmoji && current[currentEmoji]) {
          current[currentEmoji] = Math.max(0, current[currentEmoji] - 1);
        }
        current[emoji] = (current[emoji] || 0) + 1;
        setMyReactions(r => ({ ...r, [postId]: emoji }));
        toast.success(`Reacted with ${emoji}!`);
      }
      return { ...prev, [postId]: current };
    });
  };

  const handleSharePost = (post: Post) => {
    const text = `CamSound Fan Lounge: "${post.content.slice(0, 80)}..."`;
    navigator.clipboard?.writeText?.(text);
    toast.success('Post link copied to clipboard!');
  };

  return (
    <div className="fan-community-container">
      <div style={{ marginBottom: 28 }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 12px', background: 'rgba(34, 197, 94, 0.15)', border: '1px solid rgba(34, 197, 94, 0.3)', borderRadius: 20, color: '#4ade80', fontSize: '0.78rem', fontWeight: 700, marginBottom: 8 }}>
          <i className="fas fa-users" /> FAN LOUNGE
        </div>
        <h2 style={{ fontSize: '1.8rem', fontWeight: 800, color: '#fff', margin: 0 }}>
          Community Hub
        </h2>
        <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.95rem', margin: '4px 0 0 0' }}>
          Connect with fans, discuss track drops, and explore what's trending
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 24, alignItems: 'start' }}>
        {/* Main Feed */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="fan-community-guidance">
            <i className="fas fa-music" aria-hidden="true" />
            <span>Comments belong to a song. Open a track to start a conversation.</span>
            <Link to="/browse">Browse music</Link>
          </div>

          {/* Posts Feed */}
          {loading ? (
            <div className="fan-loading"><i className="fas fa-spinner fa-spin" /><span>Loading activity...</span></div>
          ) : (
            <section className="fan-community-feed" aria-label="Song discussion feed">
              {posts.map(post => (
                <div key={post._id} className="stat-card-premium" style={{ padding: 20, flexDirection: 'column', alignItems: 'stretch' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
                    <div style={{ width: 38, height: 38, borderRadius: '50%', background: '#facc15', color: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800 }}>
                      {post.userId?.name?.charAt(0) ?? 'U'}
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, color: '#fff', fontSize: '0.92rem' }}>{post.userId?.name ?? 'Anonymous Fan'}</div>
                      {post.createdAt && (
                        <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.45)' }}>{formatTime(post.createdAt)}</div>
                      )}
                    </div>
                  </div>
                  {getSongId(post) && (
                    <Link className="fan-community-song-link" to={`/songs/${getSongId(post)}`}>
                      <i className="fas fa-music" aria-hidden="true" />
                      <span>On track: <strong>{post.songId?.title || 'this song'}</strong></span>
                    </Link>
                  )}
                  <div style={{ fontSize: '0.92rem', color: 'rgba(255,255,255,0.85)', lineHeight: 1.5, marginBottom: 12 }}>{post.content}</div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 10, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                      <button
                        onClick={() => handleLike(post)}
                        disabled={!getSongId(post) || !user || likingPostIds.has(post._id)}
                        aria-pressed={likedPosts[post._id] ?? Boolean(user?._id && post.likes?.includes(user._id))}
                        aria-label={`Like comment by ${post.userId?.name ?? 'Anonymous Fan'}`}
                        style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.7)', cursor: 'pointer', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 6 }}
                      >
                        <i className={likedPosts[post._id] ?? Boolean(user?._id && post.likes?.includes(user._id)) ? 'fas fa-heart' : 'far fa-heart'} style={{ color: likedPosts[post._id] ?? Boolean(user?._id && post.likes?.includes(user._id)) ? '#ef4444' : 'inherit' }} />
                        {(postLikeCounts[post._id] ?? post.likes?.length ?? 0) > 0
                          ? `Like ${postLikeCounts[post._id] ?? post.likes?.length}`
                          : 'Like'}
                      </button>
                      <button
                        onClick={() => {
                          setReplyingTo(replyingTo === post._id ? null : post._id);
                          setReplyContent('');
                        }}
                        disabled={!getSongId(post) || !user}
                        style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.7)', cursor: 'pointer', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 6 }}
                      >
                        <i className="far fa-comment" /> Reply{(post.replies?.length ?? 0) > 0 ? ` ${post.replies?.length}` : ''}
                      </button>

                      {/* Quick Emoji Reactions */}
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'rgba(255,255,255,0.04)', borderRadius: 16, padding: '2px 6px' }}>
                        {QUICK_REACTIONS.map(emoji => {
                          const count = postReactions[post._id]?.[emoji] || 0;
                          const isMine = myReactions[post._id] === emoji;
                          return (
                            <button
                              key={emoji}
                              onClick={() => handleReact(post._id, emoji)}
                              style={{
                                background: isMine ? 'rgba(250, 204, 21, 0.25)' : 'none',
                                border: isMine ? '1px solid rgba(250, 204, 21, 0.4)' : '1px solid transparent',
                                borderRadius: 12, padding: '2px 6px', fontSize: '0.8rem', cursor: 'pointer',
                                display: 'inline-flex', alignItems: 'center', gap: 3, transition: 'transform 0.15s ease',
                                transform: isMine ? 'scale(1.08)' : 'scale(1)'
                              }}
                              title={`React ${emoji}`}
                            >
                              <span>{emoji}</span>
                              {count > 0 && <span style={{ fontSize: '0.72rem', color: '#fff', fontWeight: 700 }}>{count}</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      onClick={() => handleSharePost(post)}
                      style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 6 }}
                      title="Share post"
                    >
                      <i className="fas fa-share-nodes" /> Share
                    </button>
                  </div>
                  {(post.replies ?? []).length > 0 && (
                    <div className="fan-community-replies" role="group" aria-label={`Replies to ${post.userId?.name ?? 'this comment'}`}>
                      {post.replies?.map(reply => (
                        <div key={reply._id} className="fan-community-reply">
                          <div className="fan-community-reply-header">
                            <span className="fan-community-reply-avatar">
                              {reply.userId?.name?.charAt(0) ?? 'U'}
                            </span>
                            <strong>{reply.userId?.name ?? 'Anonymous Fan'}</strong>
                            {reply.createdAt && <time>{formatTime(reply.createdAt)}</time>}
                          </div>
                          <div className="fan-community-reply-context">
                            Replying to {post.userId?.name ?? 'the original comment'}
                          </div>
                          <p>{reply.content}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {replyingTo === post._id && (
                    <form
                      onSubmit={event => { event.preventDefault(); void handleReply(post); }}
                      className="fan-community-reply-form"
                    >
                      <input
                        value={replyContent}
                        onChange={event => setReplyContent(event.target.value)}
                        placeholder="Write a reply..."
                        aria-label="Reply content"
                        required
                        style={{ flex: 1, padding: '8px 12px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#fff', fontSize: '0.85rem' }}
                      />
                      <button type="submit" disabled={!replyContent.trim() || replySubmitting} style={{ padding: '8px 16px', background: 'var(--accent-color)', color: '#000', border: 'none', borderRadius: 8, fontWeight: 700, cursor: 'pointer' }}>
                        {replySubmitting ? 'Sending...' : 'Send reply'}
                      </button>
                    </form>
                  )}
                </div>
              ))}
              {posts.length === 0 && (
                <div className="fan-empty-state" style={{ background: 'rgba(18, 26, 22, 0.6)', borderRadius: 20, border: '1px solid rgba(255,255,255,0.06)' }}>
                  <i className="fas fa-comments" style={{ color: 'var(--accent-color)', opacity: 0.4 }} />
                  <h4 style={{ color: '#fff' }}>No song discussions yet</h4>
                  <p>Open a song to leave the first comment and start a discussion.</p>
                  <Link to="/browse">Browse music</Link>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Sidebar — Trending Topics */}
        <div className="stat-card-premium" style={{ padding: 24, flexDirection: 'column', alignItems: 'stretch' }}>
          <h4 style={{ margin: '0 0 16px 0', fontSize: '1.05rem', fontWeight: 800, color: '#fff', display: 'flex', alignItems: 'center', gap: 8 }}>
            <i className="fas fa-fire" style={{ color: '#f97316' }} /> Trending Topics
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {TRENDING_TOPICS.map((t, i) => (
              <div key={t.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontWeight: 800, color: 'var(--accent-color)', fontSize: '0.85rem' }}>#{i + 1}</span>
                  <span style={{ color: '#fff', fontSize: '0.88rem', fontWeight: 600 }}>{t.label}</span>
                </div>
                <span className="glass-badge" style={{ fontSize: '0.72rem' }}>{t.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default FanCommunity;
