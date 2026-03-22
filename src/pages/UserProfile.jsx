import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
    User, Settings, Share2, UserPlus, UserCheck, MessageCircle,
    ChevronLeft, Loader2, X, Copy, Check
} from 'lucide-react';
import OptimizedImage from '../components/Common/OptimizedImage';
import ProfileQRCode from '../components/Profile/ProfileQRCode';

const UserProfile = () => {
    const { username } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [profileData, setProfileData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({ posts: 0, friends: 0 });
    const [friendshipStatus, setFriendshipStatus] = useState('none'); // none, pending_sent, pending_received, friends
    const [actionLoading, setActionLoading] = useState(false);
    const [showShareModal, setShowShareModal] = useState(false);
    const [copied, setCopied] = useState(false);

    const isOwnProfile = !username || (user && profileData?.id === user.id);

    useEffect(() => {
        fetchProfile();
    }, [username, user]);

    const fetchProfile = async () => {
        setLoading(true);
        try {
            let profile;

            if (!username && user) {
                // Own profile
                profile = user;
            } else if (username) {
                // Fetch by username
                const { data, error } = await supabase
                    .from('profiles')
                    .select('*')
                    .ilike('username', username)
                    .maybeSingle();

                if (error) throw error;
                if (!data) {
                    setProfileData(null);
                    setLoading(false);
                    return;
                }
                profile = data;
            } else {
                setLoading(false);
                return;
            }

            setProfileData(profile);

            // Fetch stats
            const [postsRes, friendsRes] = await Promise.all([
                supabase
                    .from('confessions')
                    .select('*', { count: 'exact', head: true })
                    .eq('user_id', profile.id),
                supabase
                    .from('friendships')
                    .select('*', { count: 'exact', head: true })
                    .or(`user_id_1.eq.${profile.id},user_id_2.eq.${profile.id}`)
            ]);

            setStats({
                posts: postsRes.count || 0,
                friends: friendsRes.count || 0
            });

            // Check friendship status if viewing another profile
            if (user && profile.id !== user.id) {
                await checkFriendshipStatus(profile.id);
            }
        } catch (error) {
            console.error('Error fetching profile:', error);
        } finally {
            setLoading(false);
        }
    };

    const checkFriendshipStatus = async (profileId) => {
        // Order UUIDs for consistent comparison (friendships table uses LEAST/GREATEST)
        const userId1 = user.id < profileId ? user.id : profileId;
        const userId2 = user.id < profileId ? profileId : user.id;

        // Check if already friends
        const { data: friendship } = await supabase
            .from('friendships')
            .select('id')
            .eq('user_id_1', userId1)
            .eq('user_id_2', userId2)
            .maybeSingle();

        if (friendship) {
            setFriendshipStatus('friends');
            return;
        }

        // Check for pending requests
        const { data: sentReq } = await supabase
            .from('friend_requests')
            .select('id')
            .eq('from_user_id', user.id)
            .eq('to_user_id', profileId)
            .eq('status', 'pending')
            .maybeSingle();

        if (sentReq) {
            setFriendshipStatus('pending_sent');
            return;
        }

        const { data: receivedReq } = await supabase
            .from('friend_requests')
            .select('id')
            .eq('from_user_id', profileId)
            .eq('to_user_id', user.id)
            .eq('status', 'pending')
            .maybeSingle();

        if (receivedReq) {
            setFriendshipStatus('pending_received');
            return;
        }

        setFriendshipStatus('none');
    };

    const handleFriendAction = async () => {
        if (!user || !profileData) return;
        setActionLoading(true);

        try {
            if (friendshipStatus === 'friends') {
                // Unfriend - delete the friendship
                const userId1 = user.id < profileData.id ? user.id : profileData.id;
                const userId2 = user.id < profileData.id ? profileData.id : user.id;

                if (!window.confirm(`Remove ${profileData.full_name} from friends?`)) {
                    setActionLoading(false);
                    return;
                }

                await supabase
                    .from('friendships')
                    .delete()
                    .eq('user_id_1', userId1)
                    .eq('user_id_2', userId2);
                setFriendshipStatus('none');
                setStats(prev => ({ ...prev, friends: Math.max(0, prev.friends - 1) }));
            } else if (friendshipStatus === 'none') {
                // Send friend request
                await supabase.from('friend_requests').insert({
                    from_user_id: user.id,
                    to_user_id: profileData.id
                });
                setFriendshipStatus('pending_sent');
            } else if (friendshipStatus === 'pending_received') {
                // Accept friend request
                const { data: req } = await supabase
                    .from('friend_requests')
                    .select('id')
                    .eq('from_user_id', profileData.id)
                    .eq('to_user_id', user.id)
                    .eq('status', 'pending')
                    .single();

                if (req) {
                    await supabase.rpc('accept_friend_request', { request_id: req.id });
                    setFriendshipStatus('friends');
                    setStats(prev => ({ ...prev, friends: prev.friends + 1 }));
                }
            } else if (friendshipStatus === 'pending_sent') {
                // Cancel request
                await supabase
                    .from('friend_requests')
                    .delete()
                    .eq('from_user_id', user.id)
                    .eq('to_user_id', profileData.id);
                setFriendshipStatus('none');
            }
        } catch (error) {
            console.error('Friend action error:', error);
        } finally {
            setActionLoading(false);
        }
    };

    const handleShare = () => {
        setShowShareModal(true);
    };

    const copyProfileLink = () => {
        const link = `${window.location.origin}/profile/${profileData?.username}`;
        navigator.clipboard.writeText(link);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const shareNative = async () => {
        if (navigator.share) {
            try {
                await navigator.share({
                    title: `${profileData?.full_name} on Commons`,
                    text: `Check out @${profileData?.username} on Commons!`,
                    url: `${window.location.origin}/profile/${profileData?.username}`
                });
            } catch {
                // User cancelled
            }
        }
    };

    // Styles
    const glassCard = {
        background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.9)',
        backdropFilter: 'blur(20px)',
        border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.08)',
        borderRadius: '20px',
    };

    if (loading) {
        return (
            <div className="container" style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Loader2 size={32} className="animate-spin" style={{ color: 'var(--text-tertiary)' }} />
            </div>
        );
    }

    if (!profileData) {
        return (
            <div className="container" style={{ minHeight: '60vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '16px' }}>
                <User size={48} style={{ color: 'var(--text-tertiary)' }} />
                <h2 style={{ color: 'var(--text-secondary)' }}>User not found</h2>
                <button onClick={() => navigate(-1)} className="btn-secondary">Go Back</button>
            </div>
        );
    }

    return (
        <div className="container" style={{ paddingBottom: '100px' }}>
            {/* Header */}
            <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <button
                    onClick={() => navigate(-1)}
                    style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: '8px' }}
                >
                    <ChevronLeft size={24} />
                </button>
                <span style={{ fontWeight: 600, fontSize: '1.1rem' }}>
                    {isOwnProfile ? 'Profile' : `@${profileData.username}`}
                </span>
                {isOwnProfile ? (
                    <button
                        onClick={() => navigate('/settings')}
                        style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: '8px' }}
                    >
                        <Settings size={22} />
                    </button>
                ) : (
                    <button
                        onClick={handleShare}
                        style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: '8px' }}
                    >
                        <Share2 size={22} />
                    </button>
                )}
            </header>

            {/* Profile Card */}
            <div style={{ ...glassCard, padding: '32px 24px', textAlign: 'center', marginBottom: '20px' }}>
                {/* Avatar */}
                <div style={{
                    width: '100px',
                    height: '100px',
                    borderRadius: '50%',
                    margin: '0 auto 16px',
                    overflow: 'hidden',
                    border: '3px solid var(--color-primary)',
                    background: 'var(--bg-surface-hover)'
                }}>
                    {profileData.avatar_url ? (
                        <OptimizedImage
                            src={profileData.avatar_url}
                            alt={profileData.full_name}
                            width="100%"
                            height="100%"
                        />
                    ) : (
                        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <User size={40} color="var(--text-tertiary)" />
                        </div>
                    )}
                </div>

                {/* Username */}
                <p style={{
                    color: 'var(--color-primary)',
                    fontSize: '0.9rem',
                    fontWeight: 600,
                    marginBottom: '4px'
                }}>
                    @{profileData.username || 'username'}
                </p>

                {/* Full Name */}
                <h2 style={{ fontSize: '1.4rem', fontWeight: 700, marginBottom: '8px', color: 'var(--text-primary)' }}>
                    {profileData.full_name}
                </h2>

                {/* Course & Year */}
                <p style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem', marginBottom: '20px' }}>
                    {profileData.course} • {profileData.year}
                </p>

                {/* Stats Row */}
                <div style={{
                    display: 'flex',
                    justifyContent: 'center',
                    gap: '40px',
                    marginBottom: '24px',
                    paddingTop: '16px',
                    borderTop: '1px solid var(--border-subtle)'
                }}>
                    <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--text-primary)' }}>{stats.posts}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Posts</div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--text-primary)' }}>{stats.friends}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Friends</div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--color-primary)' }}>{profileData.xp || 0}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>XP</div>
                    </div>
                </div>

                {/* Action Buttons */}
                {isOwnProfile ? (
                    <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                        <button
                            onClick={() => navigate('/settings')}
                            className="btn-secondary"
                            style={{ flex: 1, maxWidth: '160px' }}
                        >
                            Edit Profile
                        </button>
                        <button
                            onClick={handleShare}
                            className="btn-ghost"
                            style={{ padding: '12px' }}
                        >
                            <Share2 size={18} />
                        </button>
                    </div>
                ) : (
                    <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                        <button
                            onClick={handleFriendAction}
                            disabled={actionLoading}
                            className={friendshipStatus === 'friends' ? 'btn-secondary' : 'btn-primary'}
                            style={{ flex: 1, maxWidth: '160px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                        >
                            {actionLoading ? (
                                <Loader2 size={18} className="animate-spin" />
                            ) : friendshipStatus === 'friends' ? (
                                <><UserCheck size={18} /> Friends</>
                            ) : friendshipStatus === 'pending_sent' ? (
                                <>Requested</>
                            ) : friendshipStatus === 'pending_received' ? (
                                <><UserPlus size={18} /> Accept</>
                            ) : (
                                <><UserPlus size={18} /> Add Friend</>
                            )}
                        </button>
                        {friendshipStatus === 'friends' && (
                            <button
                                onClick={() => navigate('/chats')}
                                className="btn-primary"
                                style={{ padding: '12px 20px', display: 'flex', alignItems: 'center', gap: '8px' }}
                            >
                                <MessageCircle size={18} /> Message
                            </button>
                        )}
                    </div>
                )}
            </div>

            {/* Share Modal */}
            {showShareModal && (
                <div
                    style={{
                        position: 'fixed',
                        top: 0, left: 0, right: 0, bottom: 0,
                        background: 'rgba(0,0,0,0.7)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 1000,
                        padding: '20px'
                    }}
                    onClick={() => setShowShareModal(false)}
                >
                    <div
                        style={{ ...glassCard, padding: '24px', maxWidth: '320px', width: '100%' }}
                        onClick={e => e.stopPropagation()}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                            <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Share Profile</h3>
                            <button onClick={() => setShowShareModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                                <X size={20} />
                            </button>
                        </div>

                        {/* QR Code */}
                        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '20px' }}>
                            <ProfileQRCode
                                url={`${window.location.origin}/profile/${profileData?.username}`}
                                username={profileData?.username}
                                size={160}
                            />
                        </div>

                        {/* Copy Link */}
                        <button
                            onClick={copyProfileLink}
                            style={{
                                width: '100%',
                                padding: '14px',
                                borderRadius: '12px',
                                border: '1px solid var(--border-subtle)',
                                background: 'var(--bg-surface)',
                                color: 'var(--text-primary)',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px',
                                marginBottom: '10px',
                                fontWeight: 500
                            }}
                        >
                            {copied ? <><Check size={18} color="var(--color-success, #22c55e)" /> Copied!</> : <><Copy size={18} /> Copy Link</>}
                        </button>

                        {/* Native Share */}
                        {navigator.share && (
                            <button
                                onClick={shareNative}
                                className="btn-primary"
                                style={{ width: '100%' }}
                            >
                                <Share2 size={18} style={{ marginRight: '8px' }} />
                                Share
                            </button>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default UserProfile;
