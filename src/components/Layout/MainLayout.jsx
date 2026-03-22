import React, { useState, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabaseClient';
import { Home, MessageSquare, Users, Moon, Package, User, Car } from 'lucide-react';
import Sidebar from './Sidebar';
import RightSideRail from './RightSideRail';

const MainLayout = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { theme } = useTheme();
    const { user } = useAuth();
    const [unreadCount, setUnreadCount] = useState(0);

    // Fetch unread message count using localStorage-based last read times
    useEffect(() => {
        if (!user) return;

        const fetchUnreadCount = async () => {
            try {
                // Get lastReadTimes from localStorage
                let lastReadTimes = {};
                try {
                    lastReadTimes = JSON.parse(localStorage.getItem('chat_last_read') || '{}');
                } catch { lastReadTimes = {}; }

                let totalUnread = 0;

                // Partner connections
                const { data: partnerConns } = await supabase
                    .from('partner_connections')
                    .select('request_id, connected_user_id, partner_requests!inner(user_id)');

                if (partnerConns?.length) {
                    const userPartnerConns = partnerConns.filter(c =>
                        c.connected_user_id === user.id || c.partner_requests?.user_id === user.id
                    );

                    if (userPartnerConns.length) {
                        const partnerRequestIds = userPartnerConns.map(c => c.request_id);
                        const { data: partnerMessages } = await supabase
                            .from('partner_messages')
                            .select('request_id, sender_id, created_at')
                            .in('request_id', partnerRequestIds)
                            .neq('sender_id', user.id);

                        partnerMessages?.forEach(msg => {
                            const chatLastRead = lastReadTimes[msg.request_id] || '1970-01-01';
                            if (msg.created_at > chatLastRead) totalUnread++;
                        });
                    }
                }

                // Delivery connections
                const { data: deliveryConns } = await supabase
                    .from('delivery_connections')
                    .select('request_id, connected_user_id, delivery_requests!inner(user_id)');

                if (deliveryConns?.length) {
                    const userDeliveryConns = deliveryConns.filter(c =>
                        c.connected_user_id === user.id || c.delivery_requests?.user_id === user.id
                    );

                    if (userDeliveryConns.length) {
                        const deliveryRequestIds = userDeliveryConns.map(c => c.request_id);
                        const { data: deliveryMessages } = await supabase
                            .from('delivery_messages')
                            .select('request_id, sender_id, created_at')
                            .in('request_id', deliveryRequestIds)
                            .neq('sender_id', user.id);

                        deliveryMessages?.forEach(msg => {
                            const chatLastRead = lastReadTimes[msg.request_id] || '1970-01-01';
                            if (msg.created_at > chatLastRead) totalUnread++;
                        });
                    }
                }

                // Direct messages (friend chats)
                const { count: unreadDMs } = await supabase
                    .from('direct_messages')
                    .select('*', { count: 'exact', head: true })
                    .eq('recipient_id', user.id)
                    .is('read_at', null);

                totalUnread += (unreadDMs || 0);

                setUnreadCount(totalUnread);
            } catch (error) {
                console.error('Error fetching unread count:', error);
            }
        };

        fetchUnreadCount();

        // Subscribe to new messages (both partner and delivery)
        const partnerChannel = supabase
            .channel('unread-partner-messages')
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'partner_messages'
            }, (payload) => {
                const activeChatId = sessionStorage.getItem('active_chat_id');
                if (payload.new.sender_id !== user.id && payload.new.request_id !== activeChatId) {
                    setUnreadCount(prev => prev + 1);
                }
            })
            .subscribe();

        const deliveryChannel = supabase
            .channel('unread-delivery-messages')
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'delivery_messages'
            }, (payload) => {
                const activeChatId = sessionStorage.getItem('active_chat_id');
                if (payload.new.sender_id !== user.id && payload.new.request_id !== activeChatId) {
                    setUnreadCount(prev => prev + 1);
                }
            })
            .subscribe();

        // Subscribe to direct messages
        const dmChannel = supabase
            .channel('unread-direct-messages')
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'direct_messages'
            }, (payload) => {
                // Only increment if we're the recipient and the chat isn't currently open
                if (payload.new.recipient_id === user.id) {
                    const currentPath = window.location.pathname;
                    const isInChat = currentPath.startsWith('/chat/') && currentPath.includes(payload.new.sender_id);
                    if (!isInChat) {
                        setUnreadCount(prev => prev + 1);
                    }
                }
            })
            .on('postgres_changes', {
                event: 'UPDATE',
                schema: 'public',
                table: 'direct_messages'
            }, (payload) => {
                // When read_at changes from null to a value, decrement
                if (payload.old.read_at === null && payload.new.read_at !== null && payload.new.recipient_id === user.id) {
                    setUnreadCount(prev => Math.max(0, prev - 1));
                }
            })
            .subscribe();

        // Listen for localStorage changes (when chat is read in Confessions page)
        const handleStorage = (e) => {
            if (e.key === 'chat_last_read') {
                fetchUnreadCount();
            }
        };
        window.addEventListener('storage', handleStorage);

        // Listen for custom chatRead event (same-tab updates)
        const handleChatRead = () => {
            fetchUnreadCount();
        };
        window.addEventListener('chatRead', handleChatRead);

        return () => {
            supabase.removeChannel(partnerChannel);
            supabase.removeChannel(deliveryChannel);
            supabase.removeChannel(dmChannel);
            window.removeEventListener('storage', handleStorage);
            window.removeEventListener('chatRead', handleChatRead);
        };
    }, [user]);

    const tabs = [
        { id: 'home', icon: Home, label: 'Home', path: '/', pathPrefixes: ['/'] },
        { id: 'partner', icon: Users, label: 'People', path: '/partner', pathPrefixes: ['/partner', '/community'] },
        { id: 'confessions', icon: MessageSquare, label: 'Messages', path: '/chats', badge: unreadCount, pathPrefixes: ['/confessions', '/chats', '/chat', '/group'] },
        { id: 'delivery', icon: Package, label: 'Market', path: '/delivery', pathPrefixes: ['/delivery', '/marketplace'] },
        { id: 'cabs', icon: Car, label: 'Cabs', path: '/cabs', pathPrefixes: ['/cabs'] },
    ];

    // Find active tab index based on current path (uses prefix matching for dynamic routes)
    const activeTabIndex = tabs.findIndex(t => {
        if (location.pathname === '/') return t.path === '/';
        return t.pathPrefixes?.some(prefix => prefix !== '/' && location.pathname.startsWith(prefix));
    });

    return (
        <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>

            <div style={{ display: 'flex', flex: 1 }}>

                {/* Desktop Sidebar (Left) - Fixed */}
                <div className="desktop-only">
                    <Sidebar unreadCount={unreadCount} />
                </div>

                <main className="main-layout-content">
                    <div style={{ width: '100%', maxWidth: '800px', margin: '0 auto' }}>
                        <Outlet />
                    </div>
                </main>

                {/* Desktop Ads (Right) - Fixed */}
                <div className="desktop-only">
                    <RightSideRail />
                </div>

            </div>


            {/* Mobile Bottom Navigation */}
            <nav className="mobile-only" style={{
                position: 'fixed',
                bottom: '16px',
                left: '50%',
                transform: 'translateX(-50%)',
                width: 'calc(100% - 24px)',
                maxWidth: '420px',
                // Updated to match Desktop Sidebar (High Vis Light Glass)
                background: theme === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(20, 20, 20, 0.12)',
                backdropFilter: 'blur(24px)',
                WebkitBackdropFilter: 'blur(24px)',
                borderRadius: '24px',
                // Updated Border
                border: theme === 'dark' ? '1px solid rgba(255, 255, 255, 0.2)' : '1px solid rgba(0, 0, 0, 0.08)',
                // Updated Shadow
                boxShadow: theme === 'dark' ? '0 8px 32px 0 rgba(0, 0, 0, 0.5)' : '0 8px 32px 0 rgba(0, 0, 0, 0.08)',
                display: 'flex',
                justifyContent: 'space-around',
                alignItems: 'center',
                height: '70px',
                zIndex: 9999,
                padding: '0 8px',
            }}>
                {/* Fixed Container Wrapper logic is implicit here as this nav *is* the fixed element */}

                {/* Sliding Liquid Glass Indicator - Enhanced */}
                {/* Stay on Home tab when on non-tab pages like Profile */}
                <div style={{
                    position: 'absolute',
                    top: '50%',
                    left: '8px',
                    transform: `translate(${Math.max(0, activeTabIndex) * 100}%, -50%)`,
                    width: `calc((100% - 16px) / ${tabs.length})`,
                    height: '56px',
                    borderRadius: '20px',
                    // Multi-layered background for depth (Synced with Desktop)
                    background: theme === 'dark'
                        ? 'linear-gradient(145deg, rgba(255, 255, 255, 0.25), rgba(255, 255, 255, 0.05))'
                        : 'linear-gradient(135deg, rgba(255, 255, 255, 0.8), rgba(255, 255, 255, 0.4))', // More opaque for light theme
                    backdropFilter: 'blur(12px)',
                    // Complex borders and shadows to simulate light reflection and "wetness"
                    boxShadow: theme === 'dark'
                        ? 'inset 1px 1px 2px rgba(255, 255, 255, 0.4), inset -1px -1px 2px rgba(0, 0, 0, 0.2), 0 4px 8px rgba(0, 0, 0, 0.3)'
                        : 'inset 1px 1px 2px rgba(255, 255, 255, 0.9), 0 4px 12px rgba(0, 0, 0, 0.05)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    borderTop: '1px solid rgba(255, 255, 255, 0.4)', // Top highlight for light source
                    transition: 'transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1)', // Bouncier easing
                    pointerEvents: 'none',
                    zIndex: 0
                }} />

                {tabs.map((tab) => {
                    const isActive = location.pathname === '/'
                        ? tab.path === '/'
                        : tab.pathPrefixes?.some(prefix => prefix !== '/' && location.pathname.startsWith(prefix));
                    const Icon = tab.icon;

                    return (
                        <button
                            key={tab.id}
                            onClick={() => navigate(tab.path)}
                            style={{
                                background: 'transparent',
                                border: 'none',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '4px',
                                flex: 1,
                                height: '100%',
                                // Updated Text Colors for Light Theme (Dark text on light glass)
                                color: isActive
                                    ? (theme === 'dark' ? '#fff' : '#000')
                                    : (theme === 'dark' ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.6)'),
                                cursor: 'pointer',
                                transition: 'all 0.3s ease',
                                position: 'relative',
                                zIndex: 1
                            }}
                        >
                            <div style={{ position: 'relative' }}>
                                <Icon size={24} strokeWidth={isActive ? 2.5 : 2} style={{ filter: isActive ? 'drop-shadow(0 2px 4px rgba(0,0,0,0.2))' : 'none' }} />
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
                            <span style={{ fontSize: '10px', fontWeight: isActive ? 600 : 500 }}>{tab.label}</span>
                        </button>
                    );
                })}
            </nav>
        </div>
    );
};

export default MainLayout;

