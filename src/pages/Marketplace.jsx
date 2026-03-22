import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import CapsuleToggle from '../components/CapsuleToggle';

const Marketplace = () => {
    const { theme } = useTheme();
    const navigate = useNavigate();
    const isDark = theme === 'dark';

    const handleViewToggle = (option) => {
        if (option === 'Delivery') {
            navigate('/delivery');
        }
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
                <h1 className="title-display" style={{ margin: 0 }}>Market</h1>
                <div style={{ width: '40px' }}></div>
            </header>

            <div style={{ marginBottom: '20px' }}>
                <CapsuleToggle
                    options={['Delivery', 'Marketplace']}
                    activeOption={'Marketplace'}
                    onToggle={handleViewToggle}
                />
            </div>

            <div style={{
                textAlign: 'center',
                padding: '80px 20px',
                background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.9)',
                backdropFilter: 'blur(20px)',
                border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.08)',
                borderRadius: '20px',
            }}>
                <ShoppingBag size={64} style={{ color: 'var(--text-tertiary)', marginBottom: '20px' }} />
                <h2 style={{ color: 'var(--text-secondary)', marginBottom: '12px' }}>Campus Marketplace</h2>
                <p style={{ color: 'var(--text-tertiary)', fontSize: '0.95rem', maxWidth: '300px', margin: '0 auto' }}>
                    Buy and sell items with fellow students. Coming soon!
                </p>
            </div>
        </div>
    );
};

export default Marketplace;
