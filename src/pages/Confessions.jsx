import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import {
    ThumbsUp, ThumbsDown, Plus, X, MessageSquare, Filter,
    Calendar as CalendarIcon, Trash2, ChevronDown, MessageCircle, Send, User, UserMinus
} from 'lucide-react';
import AdCard from '../components/Ad/AdCard';
import CapsuleToggle from '../components/CapsuleToggle';
import { useAuth } from '../context/AuthContext';
import './Confessions.css';

const CATEGORIES = ['Academics', 'Hostel', 'Food', 'Crush', 'Rant', 'Life', 'Random'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const YEARS = Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - i);
const MAX_COMMENT_LENGTH = 500;
const MAX_COMMENTS = 100;

const ACTIVITY_LABELS = {
    badminton: 'Badminton', basketball: 'Basketball', gym: 'Gym', coffee: 'Coffee Date',
    study: 'Study Mate', roaming: 'Roaming', food: 'Food Date', mess: 'Mess Food',
    running: 'Running', swimming: 'Swimming', boxing: 'Boxing', padel: 'Padel',
    tennis: 'Tennis', pickleball: 'Pickleball'
};

const Confessions = () => {
    const { user } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);

    // Handle toggle navigation
    const handleViewToggle = (option) => {
        if (option === 'Chats') {
            navigate('/chats');
        }
        // Stay on confessions if 'Confessions' selected (already here)
    };


    const [activeFilters, setActiveFilters] = useState([]);
    const [sortBy, setSortBy] = useState('newest');
    const [selectedDate, setSelectedDate] = useState(null);
    const [showCalendar, setShowCalendar] = useState(false);
    const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);

    const dropdownRef = useRef(null);
    const calendarRef = useRef(null);

    const [userVotes, setUserVotes] = useState({});

    // Comment state
    const [expandedComments, setExpandedComments] = useState({});
    const [commentsData, setCommentsData] = useState({});
    const [commentCounts, setCommentCounts] = useState({});
    const [loadingComments, setLoadingComments] = useState({});

    // Redirect to /chats if URL has ?view=Chats
    useEffect(() => {
        const params = new URLSearchParams(location.search);
        if (params.get('view') === 'Chats') {
            navigate('/chats');
        }
    }, [location, navigate]);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setShowCategoryDropdown(false);
            }
            if (calendarRef.current && !calendarRef.current.contains(e.target)) {
                if (!e.target.closest('.calendar-toggle-btn')) {
                    setShowCalendar(false);
                }
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        fetchConfessions();
    }, [activeFilters, selectedDate, user, sortBy]);

    const fetchConfessions = async () => {
        setLoading(true);
        try {
            let query = supabase
                .from('confessions')
                .select('*')
                .eq('status', 'active')
                .order('created_at', { ascending: false });

            if (activeFilters.length > 0) {
                query = query.in('category', activeFilters);
            }

            if (selectedDate) {
                const dateStr = selectedDate.toISOString().split('T')[0];
                query = query.gte('created_at', `${dateStr}T00:00:00`).lte('created_at', `${dateStr}T23:59:59`);
            }

            const { data: confessions, error: confError } = await query;
            if (confError) throw confError;

            const confessionIds = confessions.map(c => c.id);
            let voteCounts = {};

            if (confessionIds.length > 0) {
                const { data: votes } = await supabase
                    .from('confession_votes')
                    .select('confession_id, vote_type')
                    .in('confession_id', confessionIds);

                confessionIds.forEach(id => { voteCounts[id] = { up: 0, down: 0 }; });
                if (votes) {
                    votes.forEach(v => {
                        if (voteCounts[v.confession_id]) {
                            if (v.vote_type === 'up') voteCounts[v.confession_id].up++;
                            else if (v.vote_type === 'down') voteCounts[v.confession_id].down++;
                        }
                    });
                }

                // Fetch comment counts
                const { data: commentCountsData } = await supabase
                    .from('confession_comments')
                    .select('confession_id')
                    .in('confession_id', confessionIds);

                const counts = {};
                confessionIds.forEach(id => { counts[id] = 0; });
                if (commentCountsData) {
                    commentCountsData.forEach(c => {
                        counts[c.confession_id] = (counts[c.confession_id] || 0) + 1;
                    });
                }
                setCommentCounts(counts);
            }

            let userVotesMap = {};
            if (user && confessionIds.length > 0) {
                const { data: myVotes } = await supabase
                    .from('confession_votes')
                    .select('confession_id, vote_type')
                    .eq('user_id', user.id)
                    .in('confession_id', confessionIds);

                if (myVotes) {
                    myVotes.forEach(v => { userVotesMap[v.confession_id] = v.vote_type; });
                }
            }
            setUserVotes(userVotesMap);

            const userIds = [...new Set(confessions.map(c => c.user_id).filter(Boolean))];
            let profilesMap = {};

            if (userIds.length > 0) {
                const { data: profiles } = await supabase
                    .from('profiles')
                    .select('id, gender')
                    .in('id', userIds);

                if (profiles) {
                    profiles.forEach(p => { profilesMap[p.id] = p.gender; });
                }
            }

            let formatted = confessions.map(post => ({
                ...post,
                gender: getGenderLabel(profilesMap[post.user_id]),
                isOwn: user?.id === post.user_id,
                timeAgo: getTimeAgo(new Date(post.created_at)),
                upvotes: voteCounts[post.id]?.up || 0,
                downvotes: voteCounts[post.id]?.down || 0
            }));

            if (sortBy === 'likes') {
                formatted.sort((a, b) => b.upvotes - a.upvotes);
            } else if (sortBy === 'dislikes') {
                formatted.sort((a, b) => b.downvotes - a.downvotes);
            }

            setPosts(formatted);
        } catch (error) {
            console.error('Error fetching confessions:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchComments = async (confessionId) => {
        setLoadingComments(prev => ({ ...prev, [confessionId]: true }));
        try {
            const { data: comments, error } = await supabase
                .from('confession_comments')
                .select('id, content, created_at, user_id')
                .eq('confession_id', confessionId)
                .order('created_at', { ascending: true });

            if (error) throw error;

            // Fetch profiles for commenters
            const userIds = [...new Set(comments.map(c => c.user_id))];
            let profilesMap = {};

            if (userIds.length > 0) {
                const { data: profiles } = await supabase
                    .from('profiles')
                    .select('id, full_name, avatar_url')
                    .in('id', userIds);

                if (profiles) {
                    profiles.forEach(p => { profilesMap[p.id] = p; });
                }
            }

            const formattedComments = comments.map(c => ({
                ...c,
                userName: profilesMap[c.user_id]?.full_name || 'Anonymous',
                avatarUrl: profilesMap[c.user_id]?.avatar_url,
                timeAgo: getTimeAgo(new Date(c.created_at))
            }));

            setCommentsData(prev => ({ ...prev, [confessionId]: formattedComments }));
        } catch (error) {
            console.error('Error fetching comments:', error);
        } finally {
            setLoadingComments(prev => ({ ...prev, [confessionId]: false }));
        }
    };

    const toggleComments = (confessionId) => {
        const isExpanding = !expandedComments[confessionId];
        setExpandedComments(prev => ({ ...prev, [confessionId]: isExpanding }));

        if (isExpanding && !commentsData[confessionId]) {
            fetchComments(confessionId);
        }
    };

    const addComment = async (confessionId, content) => {
        if (!user || !content.trim()) return;

        const currentCount = commentCounts[confessionId] || 0;
        if (currentCount >= MAX_COMMENTS) {
            alert('Maximum comments reached for this post');
            return;
        }

        try {
            const { error } = await supabase
                .from('confession_comments')
                .insert({
                    confession_id: confessionId,
                    user_id: user.id,
                    content: content.trim().slice(0, MAX_COMMENT_LENGTH)
                });

            if (error) throw error;

            // Refresh comments
            fetchComments(confessionId);
            setCommentCounts(prev => ({ ...prev, [confessionId]: (prev[confessionId] || 0) + 1 }));
        } catch (error) {
            console.error('Error adding comment:', error);
            alert('Failed to add comment');
        }
    };

    const handleVote = async (postId, type) => {
        if (!user) { alert('Please login to vote'); return; }

        const currentVote = userVotes[postId];
        const post = posts.find(p => p.id === postId);
        if (!post) return;

        let action = currentVote === type ? 'remove' : currentVote ? 'switch' : 'add';
        let newUp = post.upvotes, newDown = post.downvotes, newVote = type;

        if (action === 'remove') {
            if (type === 'up') newUp--; else newDown--;
            newVote = null;
        } else if (action === 'switch') {
            if (type === 'up') { newUp++; newDown--; } else { newUp--; newDown++; }
        } else {
            if (type === 'up') newUp++; else newDown++;
        }

        setPosts(current => current.map(p => p.id === postId ? { ...p, upvotes: newUp, downvotes: newDown } : p));
        setUserVotes(prev => {
            const updated = { ...prev };
            if (newVote === null) delete updated[postId];
            else updated[postId] = newVote;
            return updated;
        });

        try {
            if (action === 'remove') {
                await supabase.from('confession_votes').delete().eq('user_id', user.id).eq('confession_id', postId);
            } else if (action === 'switch') {
                await supabase.from('confession_votes').update({ vote_type: type }).eq('user_id', user.id).eq('confession_id', postId);
            } else {
                await supabase.from('confession_votes').insert({ user_id: user.id, confession_id: postId, vote_type: type });
            }
        } catch (err) {
            console.error("Vote failed:", err);
            fetchConfessions();
        }
    };

    const handleDelete = async (postId) => {
        if (!window.confirm("Delete this confession? All comments will also be deleted.")) return;
        try {
            const { error } = await supabase
                .from('confessions')
                .delete()
                .eq('id', postId)
                .eq('user_id', user.id);

            if (error) {
                console.error("Delete error:", error);
                alert("Failed to delete: " + error.message);
                return;
            }
            setPosts(posts.filter(p => p.id !== postId));
        } catch (err) {
            console.error("Delete failed:", err);
            alert("Delete failed: " + err.message);
        }
    };

    const handlePost = async (newPost) => {
        if (!user) { alert('Please login to post'); return; }
        try {
            await supabase.from('confessions').insert([{
                content: newPost.content,
                category: newPost.category,
                author_alias: 'Anonymous',
                user_id: user.id,
                status: 'active'
            }]);
            setIsModalOpen(false);
            fetchConfessions();
        } catch (error) {
            console.error('Error posting:', error);
        }
    };

    const toggleFilter = (filter) => {
        setActiveFilters(prev => prev.includes(filter) ? prev.filter(f => f !== filter) : [...prev, filter]);
    };

    const clearFilters = () => {
        setActiveFilters([]);
        setSortBy('newest');
        setSelectedDate(null);
    };

    const toggleLikesSort = () => setSortBy(sortBy === 'likes' ? 'newest' : 'likes');
    const toggleDislikesSort = () => setSortBy(sortBy === 'dislikes' ? 'newest' : 'dislikes');

    const hasActiveFilters = activeFilters.length > 0 || sortBy !== 'newest' || selectedDate;

    return (
        <div className="confessions-page container">
            <header className="confessions-header">
                <div className="header-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <button
                        onClick={() => navigate(-1)}
                        style={{
                            background: 'none',
                            border: 'none',
                            color: 'var(--text-secondary)',
                            cursor: 'pointer',
                            padding: '8px',
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }}
                        aria-label="Go back"
                    >
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="15 18 9 12 15 6"></polyline>
                        </svg>
                    </button>
                    <h1 className="title-display" style={{ margin: 0 }}>Messages</h1>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <button
                            onClick={() => navigate('/search')}
                            style={{
                                background: 'none',
                                border: 'none',
                                color: 'var(--text-secondary)',
                                cursor: 'pointer',
                                padding: '8px',
                                borderRadius: '50%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}
                            aria-label="Search users"
                        >
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="11" cy="11" r="8"></circle>
                                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                            </svg>
                        </button>
                        <div className="calendar-dropdown-container">
                            <button onClick={() => setShowCalendar(!showCalendar)} className={`icon-btn calendar-toggle-btn ${selectedDate ? 'active' : ''}`}>
                                <CalendarIcon size={20} />
                            </button>
                            {showCalendar && (
                                <div ref={calendarRef} className="calendar-dropdown">
                                    <CompactCalendar
                                        selectedDate={selectedDate}
                                        onSelectDate={(date) => { setSelectedDate(date); setShowCalendar(false); }}
                                        onClear={() => { setSelectedDate(null); setShowCalendar(false); }}
                                        onClose={() => setShowCalendar(false)}
                                    />
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <CapsuleToggle options={['Chats', 'Confessions']} activeOption={'Confessions'} onToggle={handleViewToggle} />
            </header>

            {/* Confessions Content */}
            <>
                <div className="filter-bar">
                    <div className="filter-controls">
                        <button onClick={toggleLikesSort} className={`filter-btn ${sortBy === 'likes' ? 'active' : ''}`} title="Sort by most liked">
                            <ThumbsUp size={14} />
                        </button>

                        <button onClick={toggleDislikesSort} className={`filter-btn ${sortBy === 'dislikes' ? 'active' : ''}`} title="Sort by most disliked">
                            <ThumbsDown size={14} />
                        </button>

                        <div className="dropdown-container" ref={dropdownRef}>
                            <button onClick={() => setShowCategoryDropdown(!showCategoryDropdown)} className={`filter-btn ${activeFilters.length > 0 ? 'active' : ''}`}>
                                <Filter size={14} />
                                <span>Category</span>
                                <ChevronDown size={12} className={showCategoryDropdown ? 'rotated' : ''} />
                            </button>

                            {showCategoryDropdown && (
                                <div className="dropdown-menu glass-panel">
                                    {CATEGORIES.map(cat => (
                                        <button key={cat} onClick={() => toggleFilter(cat)} className={`dropdown-item ${activeFilters.includes(cat) ? 'selected' : ''}`}>
                                            {cat}
                                            {activeFilters.includes(cat) && <X size={12} />}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        {hasActiveFilters && <button onClick={clearFilters} className="reset-btn">Reset</button>}
                    </div>

                    <button onClick={() => setIsModalOpen(true)} className="confess-btn">
                        <Plus size={16} /> <span className="confess-text">Confess</span>
                    </button>
                </div>

                {activeFilters.length > 0 && (
                    <div className="filter-tags">
                        {activeFilters.map(filter => (
                            <span key={filter} className="filter-tag" onClick={() => toggleFilter(filter)}>
                                {filter} <X size={12} />
                            </span>
                        ))}
                    </div>
                )}

                {loading ? (
                    <div className="loading-state">Loading...</div>
                ) : posts.length === 0 ? (
                    <div className="empty-state">
                        <p>No confessions found.</p>
                        {hasActiveFilters && <button onClick={clearFilters} className="reset-btn">Reset Filters</button>}
                    </div>
                ) : (
                    <div className="confessions-feed">
                        {posts.map((post, index) => (
                            <React.Fragment key={post.id}>
                                <div className={`confession-card glass-panel ${post.isOwn ? 'own-post' : ''}`}>
                                    <div className="card-header">
                                        <div className="author-info">
                                            <span className="gender-label">{post.gender}</span>
                                            <span className="meta">
                                                {post.category} • {post.timeAgo}
                                                {post.isOwn && <span className="own-indicator"> • Yours</span>}
                                            </span>
                                        </div>

                                        {post.isOwn && isDeleteable(post.created_at) && (
                                            <button onClick={() => handleDelete(post.id)} className="delete-btn" title="Delete">
                                                <Trash2 size={14} />
                                            </button>
                                        )}
                                    </div>

                                    <p className="confession-content">{post.content}</p>

                                    <div className="vote-actions">
                                        <button onClick={() => handleVote(post.id, 'up')} className={`vote-btn ${userVotes[post.id] === 'up' ? 'voted-up' : ''}`}>
                                            <ThumbsUp size={16} fill={userVotes[post.id] === 'up' ? 'currentColor' : 'none'} />
                                            <span>{post.upvotes}</span>
                                        </button>
                                        <button onClick={() => handleVote(post.id, 'down')} className={`vote-btn ${userVotes[post.id] === 'down' ? 'voted-down' : ''}`}>
                                            <ThumbsDown size={16} fill={userVotes[post.id] === 'down' ? 'currentColor' : 'none'} />
                                            <span>{post.downvotes}</span>
                                        </button>
                                        <button onClick={() => toggleComments(post.id)} className={`vote-btn comment-toggle ${expandedComments[post.id] ? 'active' : ''}`}>
                                            <MessageCircle size={16} fill={expandedComments[post.id] ? 'currentColor' : 'none'} />
                                            <span>{commentCounts[post.id] || 0}</span>
                                        </button>
                                    </div>

                                    {/* Comment Section */}
                                    {expandedComments[post.id] && (
                                        <CommentSection
                                            confessionId={post.id}
                                            comments={commentsData[post.id] || []}
                                            loading={loadingComments[post.id]}
                                            onAddComment={addComment}
                                            commentCount={commentCounts[post.id] || 0}
                                        />
                                    )}
                                </div>

                                {(index + 1) % 4 === 0 && <AdCard variant="feed" />}
                            </React.Fragment>
                        ))}
                    </div>
                )}

                {isModalOpen && (
                    <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
                        <div className="modal-content glass-panel" onClick={e => e.stopPropagation()}>
                            <div className="modal-header">
                                <h3>Confess</h3>
                                <button onClick={() => setIsModalOpen(false)} className="close-btn"><X size={20} /></button>
                            </div>
                            <CreatePostForm onSubmit={handlePost} categories={CATEGORIES} />
                        </div>
                    </div>
                )}
            </>
        </div>
    );
};

// Comment Section Component
const CommentSection = ({ confessionId, comments, loading, onAddComment, commentCount }) => {
    const [newComment, setNewComment] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!newComment.trim() || submitting) return;

        setSubmitting(true);
        await onAddComment(confessionId, newComment);
        setNewComment('');
        setSubmitting(false);
    };

    return (
        <div className="comment-section">
            {loading ? (
                <div className="comment-loading">Loading comments...</div>
            ) : (
                <>
                    {comments.length > 0 ? (
                        <div className="comment-list">
                            {comments.map(comment => (
                                <div key={comment.id} className="comment-item">
                                    <div className="comment-avatar">
                                        {comment.avatarUrl ? (
                                            <img src={comment.avatarUrl} alt="" />
                                        ) : (
                                            <User size={16} />
                                        )}
                                    </div>
                                    <div className="comment-body">
                                        <div className="comment-header">
                                            <span className="comment-name">{comment.userName}</span>
                                            <span className="comment-time">{comment.timeAgo}</span>
                                        </div>
                                        <p className="comment-text">{comment.content}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="no-comments">No comments yet</div>
                    )}

                    {commentCount < MAX_COMMENTS && (
                        <form onSubmit={handleSubmit} className="comment-form">
                            <input
                                type="text"
                                value={newComment}
                                onChange={e => setNewComment(e.target.value.slice(0, MAX_COMMENT_LENGTH))}
                                placeholder="Add a comment..."
                                className="comment-input"
                                maxLength={MAX_COMMENT_LENGTH}
                            />
                            <button type="submit" className="comment-submit" disabled={!newComment.trim() || submitting}>
                                <Send size={16} />
                            </button>
                        </form>
                    )}
                </>
            )}
        </div>
    );
};

// Compact Calendar with Month/Year Dropdowns
const CompactCalendar = ({ selectedDate, onSelectDate, onClear, onClose }) => {
    const [month, setMonth] = useState(selectedDate?.getMonth() ?? new Date().getMonth());
    const [year, setYear] = useState(selectedDate?.getFullYear() ?? new Date().getFullYear());

    const days = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const calendarDays = [];
    for (let i = 0; i < firstDay; i++) calendarDays.push(null);
    for (let i = 1; i <= daysInMonth; i++) calendarDays.push(i);

    const isSelected = (day) => selectedDate?.getDate() === day && selectedDate?.getMonth() === month && selectedDate?.getFullYear() === year;
    const isToday = (day) => { const t = new Date(); return t.getDate() === day && t.getMonth() === month && t.getFullYear() === year; };

    return (
        <div className="compact-calendar glass-panel">
            <div className="cal-header">
                <select value={month} onChange={e => setMonth(Number(e.target.value))} className="cal-select">
                    {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
                </select>
                <select value={year} onChange={e => setYear(Number(e.target.value))} className="cal-select">
                    {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
                <button onClick={onClose} className="cal-close"><X size={16} /></button>
            </div>

            <div className="cal-grid">
                {days.map((d, i) => <div key={i} className="cal-day-header">{d}</div>)}
                {calendarDays.map((day, idx) => (
                    <button
                        key={idx}
                        onClick={() => day && onSelectDate(new Date(year, month, day))}
                        className={`cal-day ${!day ? 'empty' : ''} ${day && isSelected(day) ? 'selected' : ''} ${day && isToday(day) ? 'today' : ''}`}
                        disabled={!day}
                    >
                        {day || ''}
                    </button>
                ))}
            </div>

            {selectedDate && <button onClick={onClear} className="cal-clear">Clear</button>}
        </div>
    );
};

// Post Form
const CreatePostForm = ({ onSubmit, categories }) => {
    const [category, setCategory] = useState('');
    const [content, setContent] = useState('');

    return (
        <form onSubmit={(e) => { e.preventDefault(); if (content.trim() && category) onSubmit({ category, content }); }} className="post-form">
            <div className="form-group">
                <label className="form-label">Category</label>
                <div className="category-grid">
                    {categories.map(cat => (
                        <button key={cat} type="button" onClick={() => setCategory(cat)} className={`category-btn ${category === cat ? 'selected' : ''}`}>
                            {cat}
                        </button>
                    ))}
                </div>
            </div>
            <div className="form-group">
                <label className="form-label">Your Confession</label>
                <textarea rows={5} value={content} onChange={e => setContent(e.target.value)} placeholder="Speak your mind..." className="textarea" />
            </div>
            <button type="submit" className="submit-btn" disabled={!content.trim() || !category}>Confess</button>
        </form>
    );
};

// Utilities
const getGenderLabel = (gender) => {
    if (!gender) return 'Anon';
    const g = gender.toLowerCase();
    if (g === 'male' || g === 'm') return 'Male';
    if (g === 'female' || g === 'f') return 'Female';
    return 'Anon';
};

const getTimeAgo = (date) => {
    const s = Math.floor((new Date() - date) / 1000);
    if (s < 60) return 'now';
    const m = Math.floor(s / 60); if (m < 60) return m + 'm';
    const h = Math.floor(m / 60); if (h < 24) return h + 'h';
    const d = Math.floor(h / 24); if (d < 30) return d + 'd';
    const mo = Math.floor(d / 30); if (mo < 12) return mo + 'mo';
    return Math.floor(mo / 12) + 'y';
};

const isDeleteable = (dateString) => {
    return Math.ceil((new Date() - new Date(dateString)) / (1000 * 60 * 60 * 24)) <= 7;
};

export default Confessions;
