import React, { useState, useEffect } from 'react';
import { Moon, Lock, MessageCircle, Clock } from 'lucide-react';
import AdCard from '../components/Ad/AdCard';

const MidnightZone = () => {
    const [isActive, setIsActive] = useState(false);
    const [timeLeft, setTimeLeft] = useState('');

    // Check time logic
    useEffect(() => {
        const checkTime = () => {
            const now = new Date();
            const hours = now.getHours();
            const isNight = hours >= 0 && hours < 3;
            setIsActive(isNight);

            if (!isNight) {
                const midnight = new Date(now);
                midnight.setHours(24, 0, 0, 0);
                const diff = midnight - now;
                const h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                setTimeLeft(`${h}h ${m}m`);
            }
        };
        checkTime();
        const interval = setInterval(checkTime, 60000); // Check every minute
        return () => clearInterval(interval);
    }, []);

    if (!isActive) {
        return (
            <div className="container" style={{
                height: '70vh',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center'
            }}>
                <Lock size={48} color="var(--text-tertiary)" strokeWidth={1.5} style={{ marginBottom: '32px' }} />

                <h2 style={{ marginBottom: '8px', color: 'var(--text-tertiary)' }}>Zone Locked</h2>
                <p style={{ color: 'var(--text-tertiary)', fontSize: '0.9rem', marginBottom: '32px' }}>
                    Returns at 12:00 AM.
                </p>

                <div style={{
                    border: 'var(--border-subtle)',
                    padding: '12px 24px',
                    borderRadius: '32px',
                    fontFamily: 'monospace',
                    fontSize: '1.2rem',
                    color: 'var(--text-secondary)'
                }}>
                    {timeLeft}
                </div>
            </div>
        );
    }

    // Active State
    return (
        <div className="container">
            <header style={{ marginBottom: '32px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <Moon size={24} color="var(--color-primary)" />
                    <h1 className="title-display" style={{ marginBottom: 0 }}>Midnight</h1>
                </div>
                <span style={{ fontSize: '0.8rem', color: 'var(--color-primary)', background: 'var(--color-primary-dim)', padding: '4px 8px', borderRadius: '4px' }}>
                    354 Online
                </span>
            </header>

            {/* Night Poll */}
            <div className="bento-card">
                <h3 style={{ fontSize: '1rem', marginBottom: '16px' }}>Vibe Check</h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <button className="btn-ghost" style={{ justifyContent: 'center' }}>Studying</button>
                    <button className="btn-ghost" style={{ justifyContent: 'center' }}>Overthinking</button>
                </div>
            </div>

            <span className="section-label">Live Chats</span>
            <div className="bento-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>Random Group #42</div>
                    <div style={{ width: '8px', height: '8px', background: 'var(--color-primary)', borderRadius: '50%' }}></div>
                </div>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '24px' }}>
                    Topic: Is the new spiderman movie actually good?
                </p>
                <button className="btn-primary">
                    Join Chat
                </button>
            </div>

            <div style={{ height: '24px' }}></div>

            {/* Mobile Midnight Ad */}
            <div className="mobile-only">
                <AdCard variant="feed" />
            </div>
        </div>
    );
};

export default MidnightZone;
