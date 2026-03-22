import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { Trophy, Medal, User, Crown, ChevronUp } from 'lucide-react';
import AdCard from '../components/Ad/AdCard';



const Leaderboard = () => {
    const [leaderboardData, setLeaderboardData] = useState([]);
    const [loading, setLoading] = useState(true);
    const { user } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        const getLeaderboard = async () => {
            try {
                const { data, error } = await supabase
                    .from('profiles')
                    .select('id, full_name, xp, course, year')
                    .order('xp', { ascending: false })
                    .limit(50); // Fetch top 50

                if (error) throw error;

                // Map to UI state
                setLeaderboardData(data.map((p, i) => ({
                    id: p.id, // Needed to identify "You"
                    rank: i + 1,
                    name: p.full_name,
                    score: p.xp,
                    course: p.course || 'N/A',
                    year: p.year || 'N/A'
                })));
            } catch (error) {
                console.error('Error fetching leaderboard:', error);
            } finally {
                setLoading(false);
            }
        };

        getLeaderboard();
    }, []);

    // Find current user's rank in the top 50
    const currentUserEntry = user ? leaderboardData.find(p => p.id === user.id) : null;
    const userRankDisplay = currentUserEntry
        ? { rank: currentUserEntry.rank, score: currentUserEntry.score, name: 'You' }
        : { rank: '50+', score: user?.xp || 0, name: 'You' };

    // Need at least 3 users to render podium correctly without errors, or handle empty state
    const top3 = leaderboardData.slice(0, 3);
    const rest = leaderboardData.slice(3);

    if (loading) return <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading Leaderboard...</div>;

    return (
        <div className="container" style={{ paddingBottom: '100px' }}>
            <header style={{ marginBottom: '32px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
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
                    <h1 className="title-display" style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: 0 }}>
                        <Trophy size={32} color="#FFD700" />
                        Leaderboard
                    </h1>
                    <div style={{ width: '40px' }}></div>
                </div>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '8px', textAlign: 'center' }}>
                    Students with the most XP.
                </p>
            </header>

            {/* Top 3 Podium */}
            {top3.length > 0 && (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: '16px', marginBottom: '40px' }}>
                    {/* 2nd Place */}
                    {top3[1] && (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                            <div style={{
                                width: '80px', height: '80px', borderRadius: '50%',
                                background: 'var(--bg-surface-hover)', border: '2px solid #C0C0C0',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                marginBottom: '12px', position: 'relative'
                            }}>
                                <span style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)' }}>2</span>
                                <Medal size={24} color="#C0C0C0" style={{ position: 'absolute', bottom: '-10px' }} />
                            </div>
                            <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>{top3[1].name.split(' ')[0]}</span>
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)' }}>{top3[1].score}</span>
                        </div>
                    )}

                    {/* 1st Place */}
                    {top3[0] && (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingBottom: '20px' }}>
                            <Crown size={32} color="#FFD700" style={{ marginBottom: '8px' }} />
                            <div style={{
                                width: '100px', height: '100px', borderRadius: '50%',
                                background: 'var(--bg-surface)', border: '3px solid #FFD700',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                marginBottom: '12px', position: 'relative',
                                boxShadow: '0 0 20px rgba(255, 215, 0, 0.2)'
                            }}>
                                <span style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--text-primary)' }}>1</span>
                            </div>
                            <span style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>{top3[0].name.split(' ')[0]}</span>
                            <span style={{ fontSize: '0.9rem', color: '#FFD700', fontWeight: 600 }}>{top3[0].score} XP</span>
                        </div>
                    )}

                    {/* 3rd Place */}
                    {top3[2] && (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                            <div style={{
                                width: '80px', height: '80px', borderRadius: '50%',
                                background: 'var(--bg-surface-hover)', border: '2px solid #CD7F32',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                marginBottom: '12px', position: 'relative'
                            }}>
                                <span style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)' }}>3</span>
                                <Medal size={24} color="#CD7F32" style={{ position: 'absolute', bottom: '-10px' }} />
                            </div>
                            <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>{top3[2].name.split(' ')[0]}</span>
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)' }}>{top3[2].score}</span>
                        </div>
                    )}
                </div>
            )}

            {/* List */}
            <div className="bento-card" style={{ padding: 0, overflow: 'hidden', background: 'var(--bg-surface)' }}>
                {rest.map((rUser) => (
                    <div
                        key={rUser.rank}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '16px 20px',
                            borderBottom: '1px solid var(--border-subtle)',
                            background: user && user.id === rUser.id ? 'var(--bg-surface-hover)' : 'transparent' // Highlight currentUser
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                            <span style={{ width: '24px', textAlign: 'center', fontWeight: 600, color: 'var(--text-tertiary)' }}>{rUser.rank}</span>
                            <div>
                                <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{rUser.name}</div>
                                <div style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)' }}>{rUser.course} • {rUser.year}</div>
                            </div>
                        </div>
                        <div style={{ fontWeight: 600, color: 'var(--color-primary)' }}>{rUser.score}</div>
                    </div>
                ))}

                {/* Mid-list Ad */}
                {rest.length > 5 && (
                    <div style={{ padding: '4px', borderBottom: '1px solid var(--border-subtle)' }}>
                        <AdCard variant="feed" />
                    </div>
                )}
                {rest.length === 0 && top3.length > 0 && (
                    <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-tertiary)' }}>That's everyone!</div>
                )}
            </div>

            {/* Sticky User Rank - Only show if user is logged in */}
            {user && (
                <div style={{
                    position: 'fixed', bottom: 'calc(var(--nav-height) + 16px)', left: '50%', transform: 'translateX(-50%)',
                    width: 'calc(100% - 32px)', maxWidth: '400px',
                    background: 'var(--bg-card)',
                    padding: '16px 20px', borderRadius: '16px',
                    boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    border: '1px solid var(--border-subtle)',
                    zIndex: 100
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
                            <ChevronUp size={12} color="var(--color-success)" />
                            <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{userRankDisplay.rank}</span>
                        </div>
                        <div>
                            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{userRankDisplay.name}</div>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)' }}>Keep climbing!</div>
                        </div>
                    </div>
                    <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{userRankDisplay.score}</div>
                </div>
            )}
        </div>
    );
};

export default Leaderboard;
