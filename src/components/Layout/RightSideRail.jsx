import React from 'react';
import AdCard from '../Ad/AdCard';

const RightSideRail = () => {
    return (
        <aside style={{
            width: '320px',
            height: '100vh',
            position: 'fixed',
            right: 0,
            top: 0,
            padding: '24px',
            borderLeft: '1px solid var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
            display: 'flex',
            flexDirection: 'column',
            gap: '24px',
            overflowY: 'auto'
        }}>
            <div>
                <h3 style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '16px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Sponsored
                </h3>
                <AdCard variant="sidebar" />
            </div>

            <div className="bento-card" style={{ padding: '16px', borderColor: 'var(--border-subtle)' }}>
                <h4 style={{ fontSize: '1rem', marginBottom: '8px' }}>Campus News</h4>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    Exam schedule released. Check your portal for dates.
                </p>
            </div>
        </aside>
    );
};

export default RightSideRail;
