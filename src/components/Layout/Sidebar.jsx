import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext';
import { Home, MessageSquare, Users, Moon, Package, User, Car, Sun } from 'lucide-react';

const Sidebar = ({ unreadCount = 0 }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const { theme, toggleTheme } = useTheme();

    const tabs = [
        { id: 'home', icon: Home, label: 'Home', path: '/', pathPrefixes: ['/'] },
        { id: 'partner', icon: Users, label: 'People', path: '/partner', pathPrefixes: ['/partner', '/community'] },
        { id: 'confessions', icon: MessageSquare, label: 'Messages', path: '/confessions', badge: unreadCount, pathPrefixes: ['/confessions', '/chats', '/chat'] },
        { id: 'delivery', icon: Package, label: 'Market', path: '/delivery', pathPrefixes: ['/delivery', '/marketplace'] },
        { id: 'cabs', icon: Car, label: 'Cabs', path: '/cabs', pathPrefixes: ['/cabs'] },
    ];

    let activeIndex = tabs.findIndex(t => {
        if (location.pathname === '/') return t.path === '/';
        return t.pathPrefixes?.some(prefix => prefix !== '/' && location.pathname.startsWith(prefix));
    });
    if (location.pathname === '/profile' || location.pathname.startsWith('/profile/') || location.pathname === '/settings') activeIndex = 0; // Keep Home active for Profile/Settings

    return (
        <aside style={{
            width: '260px', /* Fixed width */
            height: '100vh',
            position: 'fixed',
            top: 0,
            left: 0,
            zIndex: 1000,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: '24px 0',
            overflowY: 'auto'
        }}>
            {/* Logo Area */}
            <div style={{ marginBottom: '32px', display: 'flex', justifyContent: 'center', width: '100%' }}>
                <img
                    src={theme === 'dark' ? '/black_bg.webp' : '/white_bg.webp'}
                    alt="Commons"
                    style={{ height: '58px', objectFit: 'contain' }}
                />
            </div>

            {/* Navigation Block - Fuller Spacing */}
            <nav style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '32px',
                position: 'relative',
                width: '94px',
                minHeight: '520px',
                padding: '32px 0',
                borderRadius: '24px',
                alignItems: 'center',

                // High Visibility Liquid Glass
                background: theme === 'dark'
                    ? 'rgba(30, 30, 30, 0.6)'
                    : 'rgba(20, 20, 20, 0.12)',
                backdropFilter: 'blur(30px)',
                border: theme === 'dark'
                    ? '1px solid rgba(255, 255, 255, 0.15)'
                    : '1px solid rgba(0, 0, 0, 0.08)',
                boxShadow: theme === 'dark'
                    ? '0 12px 40px 0 rgba(0, 0, 0, 0.4)'
                    : '0 12px 40px 0 rgba(0, 0, 0, 0.08)'
            }}>
                {/* Second Layer Liquid Glass Highlight - Absolute */}
                {activeIndex !== -1 && (
                    <div style={{
                        position: 'absolute',
                        top: `${32 + activeIndex * (64 + 32)}px`,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: '70px',
                        height: '64px',
                        borderRadius: '16px',
                        zIndex: 0,
                        transition: 'top 0.4s cubic-bezier(0.25, 0.8, 0.25, 1)',

                        background: theme === 'dark'
                            ? 'linear-gradient(135deg, rgba(255, 255, 255, 0.15), rgba(255, 255, 255, 0.02))'
                            : 'linear-gradient(135deg, rgba(255, 255, 255, 0.8), rgba(255, 255, 255, 0.4))',
                        boxShadow: theme === 'dark'
                            ? 'inset 1px 1px 2px rgba(255, 255, 255, 0.1), 0 4px 12px rgba(0, 0, 0, 0.2)'
                            : 'inset 1px 1px 2px rgba(255, 255, 255, 0.9), 0 4px 12px rgba(0, 0, 0, 0.05)',
                        border: theme === 'dark'
                            ? '1px solid rgba(255, 255, 255, 0.1)'
                            : '1px solid rgba(255, 255, 255, 0.5)',
                    }} />
                )}

                {tabs.map((tab) => {
                    const isActive = location.pathname === tab.path;
                    const Icon = tab.icon;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => navigate(tab.path)}
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '4px',
                                background: 'transparent',
                                border: 'none',
                                color: isActive
                                    ? (theme === 'dark' ? '#fff' : '#000')
                                    : 'var(--text-secondary)',
                                width: '100%',
                                height: '64px',
                                cursor: 'pointer',
                                transition: 'all 0.2s ease',
                                position: 'relative',
                                zIndex: 1,
                                padding: 0
                            }}
                        >
                            <div style={{ position: 'relative', zIndex: 2 }}>
                                <Icon size={24} className={isActive ? "icon-glow" : ""} strokeWidth={isActive ? 2.5 : 2} />
                                {tab.badge > 0 && (
                                    <span style={{
                                        position: 'absolute',
                                        top: '-6px',
                                        right: '-10px',
                                        background: '#ef4444',
                                        color: '#fff',
                                        fontSize: '10px',
                                        fontWeight: 600,
                                        minWidth: '18px',
                                        height: '18px',
                                        borderRadius: '9px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        padding: '0 4px',
                                    }}>
                                        {tab.badge > 99 ? '99+' : tab.badge}
                                    </span>
                                )}
                            </div>
                            <span style={{ fontSize: '0.7rem', fontWeight: isActive ? 600 : 500, opacity: 0.9 }}>{tab.label}</span>
                        </button>
                    );
                })}
            </nav>

            <div style={{ marginTop: '15px', width: '100%', display: 'flex', justifyContent: 'center' }}>
                {/* Theme Toggle */}
                <button
                    onClick={toggleTheme}
                    style={{
                        width: '84px', // Smaller (~11%)
                        height: '84px', // Squarish
                        borderRadius: '22px',

                        background: theme === 'dark'
                            ? 'rgba(30, 30, 30, 0.6)'
                            : 'rgba(20, 20, 20, 0.12)',
                        backdropFilter: 'blur(24px)',
                        border: theme === 'dark'
                            ? '1px solid rgba(255, 255, 255, 0.15)'
                            : '1px solid rgba(0, 0, 0, 0.08)',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',

                        color: 'var(--text-secondary)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.2s ease'
                    }}
                >
                    {theme === 'dark' ? <Moon size={26} /> : <Sun size={26} />}
                </button>
            </div>
        </aside>
    );
};

export default Sidebar;

