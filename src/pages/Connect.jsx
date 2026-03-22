import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useFriends } from '../context/FriendsContext';
import {
    GraduationCap, Plus, X, Clock, MessageCircle,
    UserPlus, UserCheck, ChevronLeft, Loader2, BookOpen,
    Briefcase, Lightbulb, Code, FlaskConical, Rocket,
    Star, HelpCircle, User
} from 'lucide-react';
import OptimizedImage from '../components/Common/OptimizedImage';
import './Connect.css';

const CATEGORIES = [
    { id: 'project', label: 'Project Collab', icon: Code },
    { id: 'mentorship', label: 'Mentorship', icon: GraduationCap },
    { id: 'career', label: 'Career / Resume', icon: Briefcase },
    { id: 'research', label: 'Research', icon: FlaskConical },
    { id: 'startup', label: 'Startup', icon: Rocket },
    { id: 'skill', label: 'Skill Learning', icon: Lightbulb },
    { id: 'internship', label: 'Internship Tips', icon: Star },
    { id: 'general', label: 'General Advice', icon: HelpCircle },
];

const AVAILABILITY_OPTIONS = [
    'Weekdays', 'Weekends', 'Evenings', 'Anytime', 'Online only',
];

const getCategoryLabel = (id) => CATEGORIES.find(c => c.id === id)?.label || id;
const getCategoryIcon = (id) => CATEGORIES.find(c => c.id === id)?.icon || HelpCircle;

const Connect = () => {
    const { user } = useAuth();
    const { getFriendshipStatus, sendFriendRequest } = useFriends();
    const navigate = useNavigate();

    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [view, setView] = useState('Browse'); // Browse | My Posts
    const [filterRole, setFilterRole] = useState(null); // null | 'senior' | 'junior'
    const [filterCategory, setFilterCategory] = useState(null);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    // Form state
    const [form, setForm] = useState({
        role: '',
        category: '',
        title: '',
        description: '',
        availability: '',
    });

    const fetchPosts = useCallback(async () => {
        setLoading(true);
        try {
            let query = supabase
                .from('connect_posts')
                .select('*')
                .eq('is_active', true)
                .order('created_at', { ascending: false });

            if (view === 'My Posts') {
                query = supabase
                    .from('connect_posts')
                    .select('*')
                    .eq('user_id', user.id)
                    .order('created_at', { ascending: false });
            } else {
                if (filterRole) query = query.eq('role', filterRole);
                if (filterCategory) query = query.eq('category', filterCategory);
            }

            const { data: postsData, error } = await query;
            if (error) throw error;
            if (!postsData?.length) { setPosts([]); setLoading(false); return; }

            // Fetch profiles
            const userIds = [...new Set(postsData.map(p => p.user_id))];
            const { data: profiles } = await supabase
                .from('profiles')
                .select('id, full_name, username, course, year, gender, avatar_url')
                .in('id', userIds);
            const profilesMap = {};
            profiles?.forEach(p => { profilesMap[p.id] = p; });

            setPosts(postsData.map(post => ({
                ...post,
                profile: profilesMap[post.user_id] || {},
            })));
        } catch (err) {
            console.error('Error fetching connect posts:', err);
        } finally {
            setLoading(false);
        }
    }, [view, filterRole, filterCategory, user]);

    useEffect(() => {
        fetchPosts();
    }, [fetchPosts]);

    const handleDeletePost = async (postId) => {
        try {
            await supabase.from('connect_posts').delete().eq('id', postId).eq('user_id', user.id);
            setPosts(prev => prev.filter(p => p.id !== postId));
        } catch (err) {
            console.error('Error deleting post:', err);
        }
    };

    const handleSubmit = async () => {
        if (!form.role || !form.category || !form.description.trim()) return;
        setSubmitting(true);
        try {
            const { error } = await supabase.from('connect_posts').insert({
                user_id: user.id,
                role: form.role,
                category: form.category,
                title: form.title.trim() || null,
                description: form.description.trim(),
                availability: form.availability || null,
                is_active: true,
            });
            if (error) throw error;
            setShowCreateModal(false);
            setForm({ role: '', category: '', title: '', description: '', availability: '' });
            // Refresh
            if (view === 'My Posts') fetchPosts();
            else { setView('My Posts'); }
        } catch (err) {
            console.error('Error creating post:', err);
            alert(err.message || 'Failed to post. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    const getRelativeTime = (dateStr) => {
        const diff = Date.now() - new Date(dateStr).getTime();
        const mins = Math.floor(diff / 60000);
        if (mins < 1) return 'just now';
        if (mins < 60) return `${mins}m ago`;
        const hrs = Math.floor(mins / 60);
        if (hrs < 24) return `${hrs}h ago`;
        return `${Math.floor(hrs / 24)}d ago`;
    };

    const isFormValid = form.role && form.category && form.description.trim().length >= 20;

    return (
        <div className="container connect-page">
            {/* Header */}
            <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
                <button
                    onClick={() => navigate(-1)}
                    style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '8px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    aria-label="Go back"
                >
                    <ChevronLeft size={24} />
                </button>
                <h1 className="title-display" style={{ margin: 0 }}>Connect</h1>
                <button
                    onClick={() => navigate('/search')}
                    style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '8px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    aria-label="Search"
                >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                </button>
            </header>

            {/* View Toggle */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                {['Browse', 'My Posts'].map(v => (
                    <button
                        key={v}
                        onClick={() => setView(v)}
                        style={{
                            padding: '8px 18px',
                            borderRadius: '20px',
                            border: 'none',
                            fontWeight: 600,
                            fontSize: '0.85rem',
                            cursor: 'pointer',
                            background: view === v ? 'var(--color-primary, #111)' : 'var(--bg-surface)',
                            color: view === v ? '#fff' : 'var(--text-secondary)',
                            transition: 'all 0.15s ease',
                        }}
                    >
                        {v}
                    </button>
                ))}
            </div>

            {/* Filters — only on Browse */}
            {view === 'Browse' && (
                <>
                    {/* Role filter */}
                    <div className="role-filter">
                        {[
                            { id: null, label: 'All' },
                            { id: 'senior', label: '🎓 Seniors' },
                            { id: 'junior', label: '🌱 Juniors' },
                        ].map(r => (
                            <button
                                key={String(r.id)}
                                className={`role-btn ${filterRole === r.id ? 'active' : ''}`}
                                onClick={() => setFilterRole(r.id)}
                            >
                                {r.label}
                            </button>
                        ))}
                    </div>

                    {/* Category filter */}
                    <div className="category-filter">
                        <button
                            className={`category-btn ${filterCategory === null ? 'active' : ''}`}
                            onClick={() => setFilterCategory(null)}
                        >
                            All
                        </button>
                        {CATEGORIES.map(c => {
                            const Icon = c.icon;
                            return (
                                <button
                                    key={c.id}
                                    className={`category-btn ${filterCategory === c.id ? 'active' : ''}`}
                                    onClick={() => setFilterCategory(c.id)}
                                >
                                    <Icon size={13} />
                                    {c.label}
                                </button>
                            );
                        })}
                    </div>
                </>
            )}

            {/* Posts List */}
            {loading ? (
                <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                    <Loader2 size={28} style={{ animation: 'spin 1s linear infinite' }} />
                    <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
                </div>
            ) : posts.length === 0 ? (
                <div className="connect-empty">
                    <GraduationCap size={52} strokeWidth={1.2} style={{ marginBottom: '16px', opacity: 0.4 }} />
                    <p style={{ fontSize: '0.95rem', marginBottom: '8px', fontWeight: 600 }}>
                        {view === 'My Posts' ? 'You haven\'t posted yet' : 'No posts found'}
                    </p>
                    <p style={{ fontSize: '0.83rem', opacity: 0.6 }}>
                        {view === 'My Posts'
                            ? 'Tap + to share what you\'re looking for or offering.'
                            : 'Try a different filter or check back later.'}
                    </p>
                </div>
            ) : (
                posts.map(post => (
                    <PostCard
                        key={post.id}
                        post={post}
                        currentUserId={user?.id}
                        isOwn={post.user_id === user?.id}
                        onDelete={() => handleDeletePost(post.id)}
                        onConnect={() => navigate(`/chat/${post.user_id}`)}
                        getFriendshipStatus={getFriendshipStatus}
                        sendFriendRequest={sendFriendRequest}
                        getRelativeTime={getRelativeTime}
                    />
                ))
            )}

            {/* FAB */}
            <button className="connect-fab" onClick={() => setShowCreateModal(true)} aria-label="Create post">
                <Plus size={26} />
            </button>

            {/* Create Modal */}
            {showCreateModal && (
                <div className="connect-modal-overlay" onClick={e => { if (e.target === e.currentTarget) setShowCreateModal(false); }}>
                    <div className="connect-modal">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
                            <h2 className="connect-modal-title" style={{ margin: 0 }}>Post to Connect</h2>
                            <button onClick={() => setShowCreateModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: '4px' }}>
                                <X size={22} />
                            </button>
                        </div>

                        {/* Role */}
                        <div className="connect-form-group">
                            <span className="connect-form-label">I am a</span>
                            <div className="connect-role-select">
                                <button
                                    className={`connect-role-option ${form.role === 'senior' ? 'selected senior' : ''}`}
                                    onClick={() => setForm(f => ({ ...f, role: 'senior' }))}
                                >
                                    🎓 Senior
                                    <div style={{ fontSize: '0.72rem', fontWeight: 400, marginTop: '2px', opacity: 0.7 }}>
                                        Offering guidance
                                    </div>
                                </button>
                                <button
                                    className={`connect-role-option ${form.role === 'junior' ? 'selected junior' : ''}`}
                                    onClick={() => setForm(f => ({ ...f, role: 'junior' }))}
                                >
                                    🌱 Junior
                                    <div style={{ fontSize: '0.72rem', fontWeight: 400, marginTop: '2px', opacity: 0.7 }}>
                                        Seeking guidance
                                    </div>
                                </button>
                            </div>
                        </div>

                        {/* Category */}
                        <div className="connect-form-group">
                            <span className="connect-form-label">Category</span>
                            <div className="connect-categories-grid">
                                {CATEGORIES.map(c => (
                                    <button
                                        key={c.id}
                                        className={`connect-category-option ${form.category === c.id ? 'selected' : ''}`}
                                        onClick={() => setForm(f => ({ ...f, category: c.id }))}
                                    >
                                        {c.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Title (optional) */}
                        <div className="connect-form-group">
                            <span className="connect-form-label">Title <span style={{ opacity: 0.5, fontWeight: 400, textTransform: 'none' }}>(optional)</span></span>
                            <input
                                className="connect-input"
                                placeholder="e.g. Looking for a co-founder for my app idea"
                                value={form.title}
                                onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                                maxLength={100}
                            />
                        </div>

                        {/* Description */}
                        <div className="connect-form-group">
                            <span className="connect-form-label">Tell us more <span style={{ opacity: 0.5 }}>({form.description.length}/500)</span></span>
                            <textarea
                                className="connect-textarea"
                                rows={4}
                                placeholder={
                                    form.role === 'senior'
                                        ? "What can you help with? Share your experience, skills, or the kind of projects you'd love to work on..."
                                        : "What are you looking for? Describe your goals, current skill level, or project idea..."
                                }
                                value={form.description}
                                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                                maxLength={500}
                            />
                            {form.description.length > 0 && form.description.trim().length < 20 && (
                                <p style={{ fontSize: '0.75rem', color: '#ef4444', marginTop: '4px' }}>
                                    Please write at least 20 characters.
                                </p>
                            )}
                        </div>

                        {/* Availability */}
                        <div className="connect-form-group">
                            <span className="connect-form-label">Availability <span style={{ opacity: 0.5, fontWeight: 400, textTransform: 'none' }}>(optional)</span></span>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                {AVAILABILITY_OPTIONS.map(a => (
                                    <button
                                        key={a}
                                        className={`connect-category-option ${form.availability === a ? 'selected' : ''}`}
                                        onClick={() => setForm(f => ({ ...f, availability: f.availability === a ? '' : a }))}
                                    >
                                        {a}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <button
                            className="connect-submit-btn"
                            onClick={handleSubmit}
                            disabled={!isFormValid || submitting}
                        >
                            {submitting ? 'Posting...' : 'Post'}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

/* ─── Post Card ─────────────────────────────────────────────── */
const PostCard = ({ post, isOwn, onDelete, onConnect, getFriendshipStatus, sendFriendRequest, getRelativeTime }) => {
    const [friendStatus, setFriendStatus] = useState('none');
    const [addingFriend, setAddingFriend] = useState(false);
    const CategoryIcon = getCategoryIcon(post.category);

    useEffect(() => {
        if (!isOwn && post.user_id) {
            setFriendStatus(getFriendshipStatus(post.user_id));
        }
    }, [post.user_id, isOwn, getFriendshipStatus]);

    const handleAddFriend = async (e) => {
        e.stopPropagation();
        if (addingFriend || friendStatus !== 'none') return;
        setAddingFriend(true);
        try {
            await sendFriendRequest(post.user_id);
            setFriendStatus('pending_sent');
        } catch (err) {
            console.error(err);
        } finally {
            setAddingFriend(false);
        }
    };

    const profile = post.profile || {};
    const displayName = profile.full_name || 'Anonymous';
    const meta = [profile.course, profile.year ? `Year ${profile.year}` : null].filter(Boolean).join(' · ');

    return (
        <div className="connect-card">
            <div className="connect-card-header">
                {/* Avatar */}
                <div className="connect-avatar">
                    {profile.avatar_url ? (
                        <OptimizedImage
                            src={profile.avatar_url}
                            alt={displayName}
                            style={{ width: '42px', height: '42px', borderRadius: '50%', objectFit: 'cover' }}
                        />
                    ) : (
                        <User size={20} color="var(--text-tertiary, #aaa)" />
                    )}
                </div>

                <div className="connect-user-info">
                    <div className="connect-user-name">{displayName}</div>
                    {meta && <div className="connect-user-meta">{meta}</div>}
                </div>

                <span className={`role-badge ${post.role}`}>
                    {post.role === 'senior' ? '🎓 Senior' : '🌱 Junior'}
                </span>
            </div>

            {/* Category tag */}
            <div>
                <span className="connect-category-tag">
                    <CategoryIcon size={12} />
                    {getCategoryLabel(post.category)}
                </span>
            </div>

            {/* Title */}
            {post.title && (
                <p style={{ fontSize: '0.92rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
                    {post.title}
                </p>
            )}

            {/* Description */}
            <p className="connect-description">{post.description}</p>

            {/* Footer */}
            <div className="connect-card-footer">
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    {post.availability && (
                        <span className="connect-availability">
                            <Clock size={12} />
                            {post.availability}
                        </span>
                    )}
                    <span className="connect-availability">
                        {getRelativeTime(post.created_at)}
                    </span>
                </div>

                <div className="connect-actions">
                    {isOwn ? (
                        <button
                            className="connect-action-btn secondary"
                            onClick={onDelete}
                            style={{ color: '#ef4444' }}
                        >
                            <X size={14} /> Remove
                        </button>
                    ) : (
                        <>
                            {friendStatus === 'none' && (
                                <button
                                    className="connect-action-btn secondary"
                                    onClick={handleAddFriend}
                                    disabled={addingFriend}
                                >
                                    <UserPlus size={14} />
                                    {addingFriend ? '...' : 'Add'}
                                </button>
                            )}
                            {friendStatus === 'pending_sent' && (
                                <button className="connect-action-btn secondary" disabled>
                                    <UserCheck size={14} /> Sent
                                </button>
                            )}
                            {friendStatus === 'friends' && (
                                <button className="connect-action-btn secondary" disabled>
                                    <UserCheck size={14} /> Friends
                                </button>
                            )}
                            <button className="connect-action-btn primary" onClick={onConnect}>
                                <MessageCircle size={14} /> Connect
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Connect;
