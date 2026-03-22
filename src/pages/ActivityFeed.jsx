import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
    Bell, Heart, MessageCircle, Users, UserPlus, User, Package,
    ChevronLeft, Check, CheckCheck, Loader2, RefreshCw
} from 'lucide-react';
import OptimizedImage from '../components/Common/OptimizedImage';

const ActivityFeed = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    // State
    const [activities, setActivities] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const [filter, setFilter] = useState('all'); // all, friends, confessions, groups
    const [unreadCount, setUnreadCount] = useState(0);
    const observerRef = useRef(null);
    const loadMoreRef = useRef(null);

    const PAGE_SIZE = 20;

    // Fetch activities
    const fetchActivities = useCallback(async (offset = 0, append = false) => {
        if (!user) return;

        try {
            if (offset === 0) setLoading(true);
            else setLoadingMore(true);

            let query = supabase
                .from('activity_feed')
                .select(`
                    *,
                    actor:actor_id(id, full_name, username, avatar_url)
                `)
                .eq('user_id', user.id)
                .order('created_at', { ascending: false })
                .range(offset, offset + PAGE_SIZE - 1);

            // Apply filter
            if (filter === 'friends') {
                query = query.in('activity_type', ['friend_request', 'friend_joined']);
            } else if (filter === 'confessions') {
                query = query.in('activity_type', ['new_confession', 'confession_reaction']);
            } else if (filter === 'groups') {
                query = query.in('activity_type', ['group_invite', 'group_message']);
            }

            const { data, error } = await query;

            if (error) throw error;

            if (append) {
                setActivities(prev => [...prev, ...(data || [])]);
            } else {
                setActivities(data || []);
            }

            setHasMore((data || []).length === PAGE_SIZE);

            // Count unread
            const unread = (append ? [...activities, ...(data || [])] : data || [])
                .filter(a => !a.is_read).length;
            setUnreadCount(unread);

        } catch (err) {
            console.error('Error fetching activities:', err);
        } finally {
            setLoading(false);
            setLoadingMore(false);
        }
    }, [user, filter, activities]);

    // Initial fetch
    useEffect(() => {
        fetchActivities(0, false);
    }, [user, filter]);

    // Infinite scroll observer
    useEffect(() => {
        if (loading || loadingMore || !hasMore) return;

        observerRef.current = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting && hasMore && !loadingMore) {
                    fetchActivities(activities.length, true);
                }
            },
            { threshold: 0.1 }
        );

        if (loadMoreRef.current) {
            observerRef.current.observe(loadMoreRef.current);
        }

        return () => {
            if (observerRef.current) {
                observerRef.current.disconnect();
            }
        };
    }, [loading, loadingMore, hasMore, activities.length, fetchActivities]);

    // Real-time subscription
    useEffect(() => {
        if (!user) return;

        const channel = supabase
            .channel('activity-feed-updates')
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'activity_feed',
                filter: `user_id=eq.${user.id}`
            }, (payload) => {
                // Prepend new activity
                setActivities(prev => [payload.new, ...prev]);
                setUnreadCount(prev => prev + 1);
            })
            .subscribe();

        return () => supabase.removeChannel(channel);
    }, [user]);

    // Mark single activity as read
    const markAsRead = async (activityId) => {
        try {
            await supabase
                .from('activity_feed')
                .update({ is_read: true })
                .eq('id', activityId);

            setActivities(prev => prev.map(a =>
                a.id === activityId ? { ...a, is_read: true } : a
            ));
            setUnreadCount(prev => Math.max(0, prev - 1));
        } catch (err) {
            console.error('Error marking as read:', err);
        }
    };

    // Mark all as read
    const markAllAsRead = async () => {
        try {
            await supabase
                .from('activity_feed')
                .update({ is_read: true })
                .eq('user_id', user.id)
                .eq('is_read', false);

            setActivities(prev => prev.map(a => ({ ...a, is_read: true })));
            setUnreadCount(0);
        } catch (err) {
            console.error('Error marking all as read:', err);
        }
    };

    // Handle activity click - navigate to relevant page
    const handleActivityClick = (activity) => {
        markAsRead(activity.id);

        switch (activity.activity_type) {
            case 'friend_request':
            case 'friend_joined':
                if (activity.actor?.username) {
                    navigate(`/profile/${activity.actor.username}`);
                }
                break;
            case 'new_confession':
            case 'confession_reaction':
                navigate('/confessions');
                break;
            case 'group_invite':
            case 'group_message':
                if (activity.target_id) {
                    navigate(`/group/${activity.target_id}`);
                }
                break;
            case 'partner_request':
                navigate('/partner-finder');
                break;
            case 'delivery_request':
                navigate('/delivery');
                break;
            default:
                break;
        }
    };

    // Get activity icon
    const getActivityIcon = (type) => {
        switch (type) {
            case 'friend_request':
            case 'friend_joined':
                return <UserPlus size={18} />;
            case 'new_confession':
                return <MessageCircle size={18} />;
            case 'confession_reaction':
                return <Heart size={18} />;
            case 'group_invite':
            case 'group_message':
                return <Users size={18} />;
            case 'partner_request':
                return <User size={18} />;
            case 'delivery_request':
                return <Package size={18} />;
            default:
                return <Bell size={18} />;
        }
    };

    // Get activity color
    const getActivityColor = (type) => {
        switch (type) {
            case 'friend_request':
            case 'friend_joined':
                return 'var(--color-primary)';
            case 'new_confession':
                return '#8b5cf6'; // Purple
            case 'confession_reaction':
                return '#ef4444'; // Red
            case 'group_invite':
            case 'group_message':
                return '#10b981'; // Green
            case 'partner_request':
                return '#f59e0b'; // Amber
            case 'delivery_request':
                return '#3b82f6'; // Blue
            default:
                return 'var(--text-tertiary)';
        }
    };

    // Get activity message
    const getActivityMessage = (activity) => {
        const name = activity.actor?.full_name || 'Someone';

        switch (activity.activity_type) {
            case 'friend_request':
                return `${name} sent you a friend request`;
            case 'friend_joined':
                return `You and ${name} are now friends`;
            case 'new_confession':
                return `${name} posted a confession`;
            case 'confession_reaction': {
                const reaction = activity.metadata?.reaction_type === 'like' ? 'liked' : 'disliked';
                return `${name} ${reaction} your confession`;
            }
            case 'group_invite': {
                const groupName = activity.metadata?.group_name || 'a group';
                return `${name} invited you to ${groupName}`;
            }
            case 'group_message':
                return `New message in ${activity.metadata?.group_name || 'group'}`;
            case 'partner_request':
                return `New partner request near you`;
            case 'delivery_request':
                return `New delivery request nearby`;
            default:
                return 'New activity';
        }
    };

    // Format time
    const formatTime = (timestamp) => {
        const date = new Date(timestamp);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24) return `${diffHours}h ago`;
        if (diffDays < 7) return `${diffDays}d ago`;
        return date.toLocaleDateString();
    };

    // Liquid glass style
    const liquidGlass = {
        background: isDark
            ? 'linear-gradient(135deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.02) 100%)'
            : 'linear-gradient(135deg, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.85) 100%)',
        border: isDark ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(0,0,0,0.08)',
        boxShadow: isDark
            ? '0 8px 32px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.1)'
            : '0 8px 32px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.9)'
    };

    const filterOptions = [
        { value: 'all', label: 'All' },
        { value: 'friends', label: 'Friends' },
        { value: 'confessions', label: 'Confessions' },
        { value: 'groups', label: 'Groups' }
    ];

    return (
        <div className="container" style={{ paddingBottom: '100px' }}>
            {/* Header */}
            <header style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '20px'
            }}>
                <button
                    onClick={() => navigate(-1)}
                    style={{
                        background: 'none', border: 'none', color: 'var(--text-secondary)',
                        cursor: 'pointer', padding: '8px', borderRadius: '50%',
                        display: 'flex', alignItems: 'center', justifyContent: 'center'
                    }}
                >
                    <ChevronLeft size={24} />
                </button>
                <h1 className="title-display" style={{ margin: 0 }}>Activity</h1>
                {unreadCount > 0 && (
                    <button
                        onClick={markAllAsRead}
                        style={{
                            background: 'none', border: 'none', color: 'var(--color-primary)',
                            cursor: 'pointer', padding: '8px', fontSize: '0.85rem',
                            fontWeight: 500, display: 'flex', alignItems: 'center', gap: '4px'
                        }}
                    >
                        <CheckCheck size={16} /> Read all
                    </button>
                )}
                {unreadCount === 0 && (
                    <button
                        onClick={() => fetchActivities(0, false)}
                        style={{
                            background: 'none', border: 'none', color: 'var(--text-tertiary)',
                            cursor: 'pointer', padding: '8px'
                        }}
                    >
                        <RefreshCw size={20} />
                    </button>
                )}
            </header>

            {/* Filter Pills */}
            <div style={{
                display: 'flex', gap: '8px', marginBottom: '20px',
                overflowX: 'auto', paddingBottom: '4px'
            }}>
                {filterOptions.map(opt => (
                    <button
                        key={opt.value}
                        onClick={() => setFilter(opt.value)}
                        style={{
                            padding: '8px 16px',
                            borderRadius: '20px',
                            border: 'none',
                            background: filter === opt.value
                                ? 'var(--color-primary)'
                                : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)'),
                            color: filter === opt.value
                                ? 'white'
                                : 'var(--text-secondary)',
                            cursor: 'pointer',
                            fontSize: '0.85rem',
                            fontWeight: 500,
                            whiteSpace: 'nowrap',
                            transition: 'all 0.2s ease'
                        }}
                    >
                        {opt.label}
                    </button>
                ))}
            </div>

            {/* Loading State */}
            {loading && (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
                    <Loader2 size={32} className="animate-spin" style={{ color: 'var(--text-tertiary)' }} />
                </div>
            )}

            {/* Empty State */}
            {!loading && activities.length === 0 && (
                <div style={{
                    textAlign: 'center', padding: '60px 20px',
                    color: 'var(--text-tertiary)'
                }}>
                    <Bell size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
                    <h3 style={{ margin: '0 0 8px', color: 'var(--text-secondary)' }}>
                        No activity yet
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.9rem' }}>
                        Your activity feed will show updates from friends, confessions, and groups.
                    </p>
                </div>
            )}

            {/* Activity List */}
            {!loading && activities.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {activities.map((activity) => (
                        <div
                            key={activity.id}
                            onClick={() => handleActivityClick(activity)}
                            style={{
                                ...liquidGlass,
                                borderRadius: '16px',
                                padding: '16px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: '12px',
                                position: 'relative',
                                opacity: activity.is_read ? 0.7 : 1,
                                transition: 'all 0.2s ease'
                            }}
                        >
                            {/* Unread Indicator */}
                            {!activity.is_read && (
                                <div style={{
                                    position: 'absolute', top: '8px', right: '8px',
                                    width: '8px', height: '8px', borderRadius: '50%',
                                    background: 'var(--color-primary)'
                                }} />
                            )}

                            {/* Actor Avatar */}
                            <div style={{ position: 'relative' }}>
                                <div style={{
                                    width: '48px', height: '48px', borderRadius: '50%',
                                    overflow: 'hidden', background: 'var(--bg-surface-hover)'
                                }}>
                                    {activity.actor?.avatar_url ? (
                                        <OptimizedImage
                                            src={activity.actor.avatar_url}
                                            width="100%"
                                            height="100%"
                                        />
                                    ) : (
                                        <div style={{
                                            width: '100%', height: '100%',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center'
                                        }}>
                                            <User size={20} color="var(--text-tertiary)" />
                                        </div>
                                    )}
                                </div>
                                {/* Activity Type Icon Badge */}
                                <div style={{
                                    position: 'absolute', bottom: '-4px', right: '-4px',
                                    width: '24px', height: '24px', borderRadius: '50%',
                                    background: getActivityColor(activity.activity_type),
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    color: 'white', border: '2px solid var(--bg-body)'
                                }}>
                                    {getActivityIcon(activity.activity_type)}
                                </div>
                            </div>

                            {/* Content */}
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <p style={{
                                    margin: 0, color: 'var(--text-primary)',
                                    fontSize: '0.95rem', lineHeight: 1.4
                                }}>
                                    {getActivityMessage(activity)}
                                </p>
                                <span style={{
                                    fontSize: '0.75rem', color: 'var(--text-tertiary)'
                                }}>
                                    {formatTime(activity.created_at)}
                                </span>
                            </div>

                            {/* Read indicator */}
                            {activity.is_read && (
                                <Check size={16} color="var(--text-tertiary)" style={{ flexShrink: 0 }} />
                            )}
                        </div>
                    ))}

                    {/* Load More Trigger */}
                    {hasMore && (
                        <div ref={loadMoreRef} style={{ padding: '20px', textAlign: 'center' }}>
                            {loadingMore && (
                                <Loader2 size={24} className="animate-spin" style={{ color: 'var(--text-tertiary)' }} />
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default ActivityFeed;
