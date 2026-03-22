import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Search, User, Loader2, X, UserPlus } from 'lucide-react';
import OptimizedImage from '../components/Common/OptimizedImage';
import { useFriends } from '../context/FriendsContext';

const SearchPage = () => {
    const { user } = useAuth();
    const { theme } = useTheme();
    const { getFriendshipStatus, sendFriendRequest } = useFriends();
    const navigate = useNavigate();
    const isDark = theme === 'dark';

    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [searched, setSearched] = useState(false);

    // Debounced search
    const searchUsers = useCallback(async (searchQuery) => {
        if (!searchQuery.trim() || searchQuery.length < 2) {
            setResults([]);
            setSearched(false);
            return;
        }

        setLoading(true);
        setSearched(true);

        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('id, full_name, username, avatar_url, course, year')
                .or(`username.ilike.%${searchQuery}%,full_name.ilike.%${searchQuery}%`)
                .neq('id', user?.id)
                .limit(20);

            if (error) throw error;
            setResults(data || []);
        } catch (error) {
            console.error('Search error:', error);
            setResults([]);
        } finally {
            setLoading(false);
        }
    }, [user?.id]);

    useEffect(() => {
        const timer = setTimeout(() => searchUsers(query), 300);
        return () => clearTimeout(timer);
    }, [query, searchUsers]);

    const glassCard = {
        background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.9)',
        backdropFilter: 'blur(20px)',
        border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.08)',
        borderRadius: '16px',
    };

    return (
        <div className="container" style={{ paddingBottom: '100px' }}>
            <header style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '20px'
            }}>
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
                <h1 className="title-display" style={{ margin: 0 }}>Search</h1>
                <div style={{ width: '40px' }}></div>
            </header>

            {/* Search Input */}
            <div style={{ position: 'relative', marginBottom: '24px' }}>
                <Search size={20} style={{
                    position: 'absolute',
                    left: '16px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-tertiary)'
                }} />
                <input
                    type="text"
                    placeholder="Search by name or @username..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    autoFocus
                    style={{
                        width: '100%',
                        padding: '16px 44px',
                        borderRadius: '16px',
                        border: '1px solid var(--border-subtle)',
                        background: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                        fontSize: '1rem',
                        outline: 'none'
                    }}
                />
                {query && (
                    <button
                        onClick={() => setQuery('')}
                        style={{
                            position: 'absolute',
                            right: '16px',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            background: 'none',
                            border: 'none',
                            color: 'var(--text-tertiary)',
                            cursor: 'pointer',
                            padding: '4px'
                        }}
                    >
                        <X size={18} />
                    </button>
                )}
            </div>

            {/* Results */}
            {loading ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '40px 0' }}>
                    <Loader2 size={28} className="animate-spin" style={{ color: 'var(--text-tertiary)' }} />
                </div>
            ) : results.length > 0 ? (
                <div style={{ ...glassCard, padding: 0, overflow: 'hidden' }}>
                    {results.map((profile, i) => {
                        const status = getFriendshipStatus(profile.id);

                        return (
                            <div
                                key={profile.id}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    padding: '14px 16px',
                                    borderBottom: i < results.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                                    cursor: 'pointer',
                                    transition: 'background 0.15s'
                                }}
                                onClick={() => navigate(`/profile/${profile.username}`)}
                            >
                                {/* Avatar */}
                                <div style={{
                                    width: '50px',
                                    height: '50px',
                                    borderRadius: '50%',
                                    overflow: 'hidden',
                                    background: 'var(--bg-surface-hover)',
                                    marginRight: '14px',
                                    flexShrink: 0
                                }}>
                                    {profile.avatar_url ? (
                                        <OptimizedImage src={profile.avatar_url} alt={profile.full_name} width="100%" height="100%" />
                                    ) : (
                                        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <User size={24} color="var(--text-tertiary)" />
                                        </div>
                                    )}
                                </div>

                                {/* Info */}
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>
                                        {profile.full_name}
                                    </div>
                                    <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                                        @{profile.username}
                                    </div>
                                    <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                                        {profile.course} • {profile.year}
                                    </div>
                                </div>

                                {/* Friend Status / Action */}
                                {status === 'friends' ? (
                                    <span style={{
                                        fontSize: '0.75rem',
                                        color: 'var(--color-success, #22c55e)',
                                        fontWeight: 500
                                    }}>
                                        Friends
                                    </span>
                                ) : status === 'pending_sent' ? (
                                    <span style={{
                                        fontSize: '0.75rem',
                                        color: 'var(--text-tertiary)',
                                        fontWeight: 500
                                    }}>
                                        Requested
                                    </span>
                                ) : (
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            sendFriendRequest(profile.id);
                                        }}
                                        style={{
                                            background: 'var(--color-primary)',
                                            border: 'none',
                                            borderRadius: '8px',
                                            padding: '8px 12px',
                                            color: 'white',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '4px',
                                            fontSize: '0.8rem',
                                            fontWeight: 500
                                        }}
                                    >
                                        <UserPlus size={14} /> Add
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </div>
            ) : searched && query.length >= 2 ? (
                <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                    <User size={48} style={{ color: 'var(--text-tertiary)', marginBottom: '16px' }} />
                    <h3 style={{ color: 'var(--text-secondary)', marginBottom: '8px' }}>No users found</h3>
                    <p style={{ color: 'var(--text-tertiary)', fontSize: '0.9rem' }}>
                        Try searching for a different name or username
                    </p>
                </div>
            ) : (
                <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                    <Search size={48} style={{ color: 'var(--text-tertiary)', marginBottom: '16px' }} />
                    <h3 style={{ color: 'var(--text-secondary)', marginBottom: '8px' }}>Find people</h3>
                    <p style={{ color: 'var(--text-tertiary)', fontSize: '0.9rem' }}>
                        Search by name or @username to find friends
                    </p>
                </div>
            )}
        </div>
    );
};

export default SearchPage;
