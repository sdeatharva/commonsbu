import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useFriends } from '../context/FriendsContext';
import { MessageCircle, Users, Loader2, User, Search, X, Send, UserMinus, UserPlus, Check, Plus } from 'lucide-react';
import CapsuleToggle from '../components/CapsuleToggle';
import OptimizedImage from '../components/Common/OptimizedImage';
import CreateGroupModal from '../components/CreateGroupModal';

const ACTIVITY_LABELS = {
    badminton: 'Badminton', basketball: 'Basketball', gym: 'Gym', coffee: 'Coffee',
    study: 'Study', roaming: 'Roaming', food: 'Food', mess: 'Mess',
    running: 'Running', swimming: 'Swimming', boxing: 'Boxing', padel: 'Padel',
    tennis: 'Tennis', pickleball: 'Pickleball',
    food_pickup: 'Food Pickup', food_order: 'Food Order',
    parcel_pickup: 'Parcel', document_pickup: 'Document'
};

const Chats = () => {
    const { user } = useAuth();
    const { theme } = useTheme();
    const { pendingRequests, acceptRequest, declineRequest, getFriendshipStatus, sendFriendRequest } = useFriends();
    const navigate = useNavigate();
    const isDark = theme === 'dark';

    const [view, setView] = useState('All');
    const [allChats, setAllChats] = useState([]);
    const [groupChats, setGroupChats] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [showCreateGroup, setShowCreateGroup] = useState(false);

    // Active chat state (for partner/delivery chats that open inline)
    const [activeChat, setActiveChat] = useState(null);
    const [chatMessages, setChatMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const [sendingMessage, setSendingMessage] = useState(false);
    const [isPartnerTyping, setIsPartnerTyping] = useState(false);
    const messagesEndRef = useRef(null);
    const [lastReadTimes, setLastReadTimes] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem('chat_last_read') || '{}');
        } catch { return {}; }
    });

    useEffect(() => {
        fetchAllChats();
    }, [user]);

    // Real-time subscription for active chat
    useEffect(() => {
        if (!activeChat || activeChat.type === 'friend') return;

        sessionStorage.setItem('active_chat_id', activeChat.id);
        const msgTable = activeChat.type === 'delivery' ? 'delivery_messages' : 'partner_messages';

        const channel = supabase
            .channel(`chat-messages:${activeChat.id}`)
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: msgTable,
                filter: `request_id=eq.${activeChat.id}`
            }, (payload) => {
                if (payload.new.sender_id !== user?.id) {
                    setIsPartnerTyping(true);
                    setTimeout(() => {
                        setIsPartnerTyping(false);
                        setChatMessages(prev => {
                            if (prev.some(m => m.id === payload.new.id)) return prev;
                            return [...prev, payload.new];
                        });
                    }, 800);
                } else {
                    setChatMessages(prev => {
                        if (prev.some(m => m.id === payload.new.id)) return prev;
                        const tempIdx = prev.findIndex(m =>
                            m.id?.toString().startsWith('temp-') && m.content === payload.new.content
                        );
                        if (tempIdx !== -1) {
                            const updated = [...prev];
                            updated[tempIdx] = payload.new;
                            return updated;
                        }
                        return prev;
                    });
                }
            })
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
            sessionStorage.removeItem('active_chat_id');
        };
    }, [activeChat?.id, activeChat?.type, user?.id]);

    // Real-time subscription for chat list updates (direct messages)
    useEffect(() => {
        if (!user?.id) return;

        const dmChannel = supabase
            .channel('chats-dm-updates')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'direct_messages'
            }, (payload) => {
                // Refresh chat list when any DM changes (new message, read status, etc.)
                if (payload.new?.sender_id === user.id || payload.new?.recipient_id === user.id ||
                    payload.old?.sender_id === user.id || payload.old?.recipient_id === user.id) {
                    fetchAllChats();
                }
            })
            .subscribe();

        return () => {
            supabase.removeChannel(dmChannel);
        };
    }, [user?.id]);

    // Scroll to bottom when messages change
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [chatMessages]);

    const fetchAllChats = async () => {
        if (!user) return;
        setLoading(true);

        try {
            const combinedChats = [];

            // ========== FRIEND CHATS ==========
            const { data: friendships } = await supabase
                .from('friendships')
                .select('user_id_1, user_id_2, created_at')
                .or(`user_id_1.eq.${user.id},user_id_2.eq.${user.id}`);

            if (friendships?.length) {
                const friendIds = friendships.map(f =>
                    f.user_id_1 === user.id ? f.user_id_2 : f.user_id_1
                );

                const { data: profiles } = await supabase
                    .from('profiles')
                    .select('id, full_name, username, avatar_url')
                    .in('id', friendIds);

                for (const friend of (profiles || [])) {
                    const { data: messages } = await supabase
                        .from('direct_messages')
                        .select('content, created_at, sender_id')
                        .or(`and(sender_id.eq.${user.id},recipient_id.eq.${friend.id}),and(sender_id.eq.${friend.id},recipient_id.eq.${user.id})`)
                        .order('created_at', { ascending: false })
                        .limit(1);

                    const lastMessage = messages?.[0];
                    const { count } = await supabase
                        .from('direct_messages')
                        .select('*', { count: 'exact', head: true })
                        .eq('sender_id', friend.id)
                        .eq('recipient_id', user.id)
                        .is('read_at', null);

                    combinedChats.push({
                        id: friend.id,
                        type: 'friend',
                        chatName: friend.full_name,
                        username: friend.username,
                        avatar: friend.avatar_url,
                        lastMessage: lastMessage?.content || 'Start a conversation',
                        lastMessageTime: lastMessage?.created_at,
                        isOwnMessage: lastMessage?.sender_id === user.id,
                        unreadCount: count || 0
                    });
                }
            }

            // ========== PARTNER CHATS ==========
            const { data: partnerConns } = await supabase
                .from('partner_connections')
                .select('*, partner_requests(*)');

            if (partnerConns?.length) {
                const userPartnerChats = partnerConns.filter(c =>
                    c.connected_user_id === user.id || c.partner_requests?.user_id === user.id
                );

                if (userPartnerChats.length) {
                    const partnerUserIds = userPartnerChats.flatMap(c => [
                        c.partner_requests?.user_id,
                        c.connected_user_id
                    ]).filter(Boolean);

                    const { data: partnerProfiles } = await supabase
                        .from('profiles')
                        .select('id, full_name, avatar_url')
                        .in('id', [...new Set(partnerUserIds)]);

                    const partnerProfilesMap = {};
                    partnerProfiles?.forEach(p => { partnerProfilesMap[p.id] = p; });

                    const partnerRequestIds = userPartnerChats.map(c => c.request_id);
                    const { data: partnerMessages } = await supabase
                        .from('partner_messages')
                        .select('*')
                        .in('request_id', partnerRequestIds)
                        .order('created_at', { ascending: false });

                    const partnerMsgByRequest = {};
                    const partnerUnreadByRequest = {};
                    partnerMessages?.forEach(msg => {
                        if (!partnerMsgByRequest[msg.request_id]) {
                            partnerMsgByRequest[msg.request_id] = msg;
                        }
                        const chatLastRead = lastReadTimes[msg.request_id] || '1970-01-01';
                        if (msg.sender_id !== user.id && msg.created_at > chatLastRead) {
                            partnerUnreadByRequest[msg.request_id] = (partnerUnreadByRequest[msg.request_id] || 0) + 1;
                        }
                    });

                    userPartnerChats.forEach(c => {
                        const isOwner = c.partner_requests?.user_id === user.id;
                        const partnerId = isOwner ? c.connected_user_id : c.partner_requests?.user_id;
                        const partner = partnerProfilesMap[partnerId] || {};
                        const activity = c.partner_requests?.activity;
                        const lastMessage = partnerMsgByRequest[c.request_id];

                        combinedChats.push({
                            id: c.request_id,
                            connectionId: c.id,
                            type: 'partner',
                            activity,
                            activityTime: c.partner_requests?.activity_time,
                            partnerId,
                            partnerName: partner.full_name || 'Unknown',
                            avatar: partner.avatar_url,
                            isOwner,
                            chatName: `${ACTIVITY_LABELS[activity] || activity} • ${partner.full_name || 'Unknown'}`,
                            lastMessage: lastMessage?.content || 'No messages yet',
                            lastMessageTime: lastMessage?.created_at,
                            isOwnMessage: lastMessage?.sender_id === user.id,
                            unreadCount: partnerUnreadByRequest[c.request_id] || 0
                        });
                    });
                }
            }

            // ========== DELIVERY CHATS ==========
            const { data: deliveryConns } = await supabase
                .from('delivery_connections')
                .select('*, delivery_requests(*)');

            if (deliveryConns?.length) {
                const userDeliveryChats = deliveryConns.filter(c =>
                    c.connected_user_id === user.id || c.delivery_requests?.user_id === user.id
                );

                if (userDeliveryChats.length) {
                    const deliveryUserIds = userDeliveryChats.flatMap(c => [
                        c.delivery_requests?.user_id,
                        c.connected_user_id
                    ]).filter(Boolean);

                    const { data: deliveryProfiles } = await supabase
                        .from('profiles')
                        .select('id, full_name, avatar_url')
                        .in('id', [...new Set(deliveryUserIds)]);

                    const deliveryProfilesMap = {};
                    deliveryProfiles?.forEach(p => { deliveryProfilesMap[p.id] = p; });

                    const deliveryRequestIds = userDeliveryChats.map(c => c.request_id);
                    const { data: deliveryMessages } = await supabase
                        .from('delivery_messages')
                        .select('*')
                        .in('request_id', deliveryRequestIds)
                        .order('created_at', { ascending: false });

                    const deliveryMsgByRequest = {};
                    const deliveryUnreadByRequest = {};
                    deliveryMessages?.forEach(msg => {
                        if (!deliveryMsgByRequest[msg.request_id]) {
                            deliveryMsgByRequest[msg.request_id] = msg;
                        }
                        const chatLastRead = lastReadTimes[msg.request_id] || '1970-01-01';
                        if (msg.sender_id !== user.id && msg.created_at > chatLastRead) {
                            deliveryUnreadByRequest[msg.request_id] = (deliveryUnreadByRequest[msg.request_id] || 0) + 1;
                        }
                    });

                    userDeliveryChats.forEach(c => {
                        const isOwner = c.delivery_requests?.user_id === user.id;
                        const partnerId = isOwner ? c.connected_user_id : c.delivery_requests?.user_id;
                        const partner = deliveryProfilesMap[partnerId] || {};
                        const category = c.delivery_requests?.category;
                        const lastMessage = deliveryMsgByRequest[c.request_id];

                        combinedChats.push({
                            id: c.request_id,
                            connectionId: c.id,
                            type: 'delivery',
                            activity: category,
                            activityTime: c.delivery_requests?.delivery_time,
                            partnerId,
                            partnerName: partner.full_name || 'Unknown',
                            avatar: partner.avatar_url,
                            isOwner,
                            chatName: `${ACTIVITY_LABELS[category] || 'Delivery'} • ${partner.full_name || 'Unknown'}`,
                            lastMessage: lastMessage?.content || 'No messages yet',
                            lastMessageTime: lastMessage?.created_at,
                            isOwnMessage: lastMessage?.sender_id === user.id,
                            unreadCount: deliveryUnreadByRequest[c.request_id] || 0
                        });
                    });
                }
            }

            // Sort: unread first, then by last message time
            combinedChats.sort((a, b) => {
                if (a.unreadCount > 0 && b.unreadCount === 0) return -1;
                if (a.unreadCount === 0 && b.unreadCount > 0) return 1;
                const timeA = a.lastMessageTime ? new Date(a.lastMessageTime) : new Date(0);
                const timeB = b.lastMessageTime ? new Date(b.lastMessageTime) : new Date(0);
                return timeB - timeA;
            });

            setAllChats(combinedChats);

            // ========== GROUP CHATS ==========
            const { data: myGroups } = await supabase
                .from('group_members')
                .select('group_id, chat_groups(id, name, avatar_url, created_at)')
                .eq('user_id', user.id);

            if (myGroups?.length) {
                const groupIds = myGroups.map(g => g.group_id).filter(Boolean);

                // Get last message for each group
                const { data: groupMessages } = await supabase
                    .from('group_messages')
                    .select('*')
                    .in('group_id', groupIds)
                    .order('created_at', { ascending: false });

                const groupMsgByGroup = {};
                const groupUnreadByGroup = {};
                groupMessages?.forEach(msg => {
                    if (!groupMsgByGroup[msg.group_id]) {
                        groupMsgByGroup[msg.group_id] = msg;
                    }
                    const chatLastRead = lastReadTimes[`group-${msg.group_id}`] || '1970-01-01';
                    if (msg.sender_id !== user.id && msg.created_at > chatLastRead) {
                        groupUnreadByGroup[msg.group_id] = (groupUnreadByGroup[msg.group_id] || 0) + 1;
                    }
                });

                const processedGroups = myGroups
                    .filter(g => g.chat_groups)
                    .map(g => {
                        const group = g.chat_groups;
                        const lastMessage = groupMsgByGroup[group.id];
                        return {
                            id: group.id,
                            type: 'group',
                            chatName: group.name,
                            avatar: group.avatar_url,
                            lastMessage: lastMessage?.content || 'No messages yet',
                            lastMessageTime: lastMessage?.created_at,
                            isOwnMessage: lastMessage?.sender_id === user.id,
                            unreadCount: groupUnreadByGroup[group.id] || 0
                        };
                    })
                    .sort((a, b) => {
                        const timeA = a.lastMessageTime ? new Date(a.lastMessageTime) : new Date(0);
                        const timeB = b.lastMessageTime ? new Date(b.lastMessageTime) : new Date(0);
                        return timeB - timeA;
                    });

                setGroupChats(processedGroups);
            } else {
                setGroupChats([]);
            }

        } catch (error) {
            console.error('Error fetching chats:', error);
        } finally {
            setLoading(false);
        }
    };

    const openChat = async (chat) => {
        if (chat.type === 'friend') {
            navigate(`/chat/${chat.id}`);
            return;
        }

        if (chat.type === 'group') {
            navigate(`/group/${chat.id}`);
            return;
        }

        // Partner/Delivery chat - open inline
        setActiveChat(chat);
        setChatMessages([]);

        const now = new Date().toISOString();
        const newLastReadTimes = { ...lastReadTimes, [chat.id]: now };
        setLastReadTimes(newLastReadTimes);
        localStorage.setItem('chat_last_read', JSON.stringify(newLastReadTimes));
        window.dispatchEvent(new CustomEvent('chatRead', { detail: { chatId: chat.id } }));

        setAllChats(prev => prev.map(c =>
            c.id === chat.id ? { ...c, unreadCount: 0 } : c
        ));

        try {
            const msgTable = chat.type === 'delivery' ? 'delivery_messages' : 'partner_messages';
            const { data } = await supabase
                .from(msgTable)
                .select('*')
                .eq('request_id', chat.id)
                .order('created_at', { ascending: true });

            setChatMessages(data || []);
        } catch (error) {
            console.error('Error fetching messages:', error);
        }
    };

    const sendMessage = async (e) => {
        e.preventDefault();
        if (!newMessage.trim() || !activeChat || sendingMessage) return;

        const messageContent = newMessage.trim();
        setNewMessage('');
        setSendingMessage(true);

        const optimisticMsg = {
            id: `temp-${Date.now()}`,
            request_id: activeChat.id,
            sender_id: user.id,
            content: messageContent,
            created_at: new Date().toISOString()
        };
        setChatMessages(prev => [...prev, optimisticMsg]);

        try {
            const msgTable = activeChat.type === 'delivery' ? 'delivery_messages' : 'partner_messages';
            const { data, error } = await supabase
                .from(msgTable)
                .insert({
                    request_id: activeChat.id,
                    sender_id: user.id,
                    content: messageContent
                })
                .select()
                .single();

            if (error) throw error;
            setChatMessages(prev => prev.map(m => m.id === optimisticMsg.id ? data : m));
        } catch (error) {
            console.error('Error sending message:', error);
            setChatMessages(prev => prev.filter(m => m.id !== optimisticMsg.id));
            setNewMessage(messageContent);
        } finally {
            setSendingMessage(false);
        }
    };

    const disconnectChat = async () => {
        if (!activeChat || !window.confirm('Disconnect from this chat?')) return;

        try {
            const connTable = activeChat.type === 'delivery' ? 'delivery_connections' : 'partner_connections';
            await supabase.from(connTable).delete().eq('request_id', activeChat.id);
            setActiveChat(null);
            fetchAllChats();
        } catch (error) {
            console.error('Error disconnecting:', error);
        }
    };

    const formatTime = (timestamp) => {
        if (!timestamp) return '';
        const date = new Date(timestamp);
        const now = new Date();
        const diff = now - date;
        if (diff < 60000) return 'now';
        if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
        if (diff < 86400000) return `${Math.floor(diff / 3600000)}h`;
        if (diff < 604800000) return `${Math.floor(diff / 86400000)}d`;
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    };

    const glassCard = {
        background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.9)',
        backdropFilter: 'blur(20px)',
        border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.08)',
        borderRadius: '16px',
    };

    const filteredChats = allChats.filter(c =>
        c.chatName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.username?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    // If active chat is open, show the chat view
    if (activeChat) {
        return (
            <div className="container" style={{ paddingBottom: '100px' }}>
                <div style={{ ...glassCard, padding: 0, overflow: 'hidden' }}>
                    {/* Chat Header */}
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '16px',
                        borderBottom: '1px solid var(--border-subtle)'
                    }}>
                        <button onClick={() => setActiveChat(null)} style={{
                            background: 'none',
                            border: 'none',
                            color: 'var(--text-primary)',
                            cursor: 'pointer',
                            padding: '8px'
                        }}>
                            <X size={20} />
                        </button>
                        <div style={{ textAlign: 'center', flex: 1 }}>
                            <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--text-primary)' }}>{activeChat.chatName}</h3>
                            {activeChat.activityTime && (
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
                                    {new Date(activeChat.activityTime).toLocaleString('en-US', {
                                        month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
                                    })}
                                </span>
                            )}
                        </div>
                        {/* Add Friend Button */}
                        {activeChat.partnerId && getFriendshipStatus(activeChat.partnerId) === 'none' && (
                            <button onClick={() => sendFriendRequest(activeChat.partnerId)} style={{
                                background: 'var(--color-primary)',
                                border: 'none',
                                borderRadius: '8px',
                                padding: '6px 10px',
                                color: 'white',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                                fontSize: '0.75rem'
                            }} title="Add Friend">
                                <UserPlus size={14} /> Add
                            </button>
                        )}
                        {activeChat.partnerId && getFriendshipStatus(activeChat.partnerId) === 'pending_sent' && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', padding: '6px 10px' }}>Requested</span>
                        )}
                        {activeChat.partnerId && getFriendshipStatus(activeChat.partnerId) === 'friends' && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--color-success, #22c55e)', padding: '6px 10px' }}>Friends ✓</span>
                        )}
                        <button onClick={disconnectChat} style={{
                            background: 'none',
                            border: 'none',
                            color: 'var(--color-danger)',
                            cursor: 'pointer',
                            padding: '8px'
                        }} title="Disconnect">
                            <UserMinus size={20} />
                        </button>
                    </div>

                    {/* Messages */}
                    <div style={{ height: '400px', overflowY: 'auto', padding: '16px' }}>
                        {chatMessages.length === 0 && !isPartnerTyping ? (
                            <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-tertiary)' }}>
                                No messages yet. Say hi!
                            </div>
                        ) : (
                            <>
                                {chatMessages.map(msg => (
                                    <div key={msg.id} style={{
                                        display: 'flex',
                                        justifyContent: msg.sender_id === user?.id ? 'flex-end' : 'flex-start',
                                        marginBottom: '12px'
                                    }}>
                                        <div style={{
                                            maxWidth: '75%',
                                            padding: '10px 14px',
                                            borderRadius: '16px',
                                            background: msg.sender_id === user?.id
                                                ? 'var(--color-primary)'
                                                : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'),
                                            color: msg.sender_id === user?.id ? 'white' : 'var(--text-primary)'
                                        }}>
                                            <p style={{ margin: 0, fontSize: '0.95rem' }}>{msg.content}</p>
                                            <span style={{
                                                fontSize: '0.7rem',
                                                opacity: 0.7,
                                                display: 'block',
                                                textAlign: 'right',
                                                marginTop: '4px'
                                            }}>
                                                {new Date(msg.created_at).toLocaleTimeString('en-US', {
                                                    hour: 'numeric', minute: '2-digit', hour12: true
                                                })}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                                {isPartnerTyping && (
                                    <div style={{ display: 'flex', gap: '4px', padding: '8px' }}>
                                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--text-tertiary)', animation: 'bounce 1s infinite' }} />
                                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--text-tertiary)', animation: 'bounce 1s infinite 0.1s' }} />
                                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--text-tertiary)', animation: 'bounce 1s infinite 0.2s' }} />
                                    </div>
                                )}
                            </>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Input */}
                    <form onSubmit={sendMessage} style={{
                        display: 'flex',
                        gap: '12px',
                        padding: '16px',
                        borderTop: '1px solid var(--border-subtle)'
                    }}>
                        <input
                            type="text"
                            value={newMessage}
                            onChange={e => setNewMessage(e.target.value.slice(0, 500))}
                            placeholder="Type a message..."
                            style={{
                                flex: 1,
                                padding: '12px 16px',
                                borderRadius: '24px',
                                border: '1px solid var(--border-subtle)',
                                background: 'var(--bg-surface)',
                                color: 'var(--text-primary)',
                                fontSize: '0.95rem',
                                outline: 'none'
                            }}
                            maxLength={500}
                        />
                        <button type="submit" disabled={!newMessage.trim() || sendingMessage} style={{
                            width: '44px',
                            height: '44px',
                            borderRadius: '50%',
                            border: 'none',
                            background: 'var(--color-primary)',
                            color: 'white',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            opacity: !newMessage.trim() || sendingMessage ? 0.5 : 1
                        }}>
                            <Send size={20} />
                        </button>
                    </form>
                </div>
            </div>
        );
    }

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
                <h1 className="title-display" style={{ margin: 0 }}>Messages</h1>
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
                    <Search size={22} />
                </button>
            </header>

            {/* Route Toggle */}
            <div style={{ marginBottom: '20px' }}>
                <CapsuleToggle
                    options={['Chats', 'Confessions']}
                    activeOption={'Chats'}
                    onToggle={(option) => {
                        if (option === 'Confessions') navigate('/confessions');
                    }}
                />
            </div>

            {/* Sub-toggle for All/Groups/Requests */}
            <div style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                <CapsuleToggle
                    options={['All', 'Groups', 'Requests']}
                    activeOption={view}
                    onToggle={setView}
                />
                {view === 'Groups' && (
                    <button
                        onClick={() => setShowCreateGroup(true)}
                        style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '50%',
                            border: 'none',
                            background: 'var(--color-primary)',
                            color: 'white',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                        }}
                        title="Create Group"
                    >
                        <Plus size={20} />
                    </button>
                )}
            </div>

            {/* Search */}
            {view === 'All' && allChats.length > 0 && (
                <div style={{ position: 'relative', marginBottom: '20px' }}>
                    <Search size={18} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
                    <input
                        type="text"
                        placeholder="Search conversations..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        style={{
                            width: '100%',
                            padding: '14px 14px 14px 44px',
                            borderRadius: '12px',
                            border: '1px solid var(--border-subtle)',
                            background: 'var(--bg-surface)',
                            color: 'var(--text-primary)',
                            fontSize: '0.95rem',
                            outline: 'none'
                        }}
                    />
                </div>
            )}

            {loading ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '60px 0' }}>
                    <Loader2 size={32} className="animate-spin" style={{ color: 'var(--text-tertiary)' }} />
                </div>
            ) : view === 'All' ? (
                filteredChats.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                        <Users size={48} style={{ color: 'var(--text-tertiary)', marginBottom: '16px' }} />
                        <h3 style={{ color: 'var(--text-secondary)', marginBottom: '8px' }}>No conversations yet</h3>
                        <p style={{ color: 'var(--text-tertiary)', fontSize: '0.9rem' }}>
                            Add friends or connect with partners to start chatting!
                        </p>
                    </div>
                ) : (
                    <div style={{ ...glassCard, padding: 0, overflow: 'hidden' }}>
                        {filteredChats.map((chat, i) => (
                            <div
                                key={`${chat.type}-${chat.id}`}
                                onClick={() => openChat(chat)}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '14px',
                                    padding: '16px',
                                    cursor: 'pointer',
                                    borderBottom: i < filteredChats.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                                    background: chat.unreadCount > 0 ? (isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)') : 'transparent'
                                }}
                            >
                                {/* Avatar */}
                                <div style={{
                                    width: '52px',
                                    height: '52px',
                                    borderRadius: '50%',
                                    overflow: 'hidden',
                                    background: 'var(--bg-surface-hover)',
                                    flexShrink: 0,
                                    position: 'relative'
                                }}>
                                    {chat.avatar ? (
                                        <OptimizedImage src={chat.avatar} alt={chat.chatName} width="100%" height="100%" />
                                    ) : (
                                        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <User size={24} color="var(--text-tertiary)" />
                                        </div>
                                    )}
                                    {/* Chat type indicator */}
                                    {chat.type !== 'friend' && (
                                        <div style={{
                                            position: 'absolute',
                                            bottom: 0,
                                            right: 0,
                                            width: '16px',
                                            height: '16px',
                                            borderRadius: '50%',
                                            background: chat.type === 'partner' ? '#10B981' : '#F59E0B',
                                            border: '2px solid var(--bg-surface)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                        }}>
                                            <span style={{ fontSize: '8px', color: 'white' }}>
                                                {chat.type === 'partner' ? 'P' : 'D'}
                                            </span>
                                        </div>
                                    )}
                                </div>

                                {/* Content */}
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                                        <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{chat.chatName}</span>
                                        <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>{formatTime(chat.lastMessageTime)}</span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <p style={{
                                            margin: 0,
                                            fontSize: '0.85rem',
                                            color: chat.unreadCount > 0 ? 'var(--text-primary)' : 'var(--text-tertiary)',
                                            fontWeight: chat.unreadCount > 0 ? 500 : 400,
                                            whiteSpace: 'nowrap',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            maxWidth: '200px'
                                        }}>
                                            {chat.isOwnMessage && 'You: '}{chat.lastMessage}
                                        </p>
                                        {chat.unreadCount > 0 && (
                                            <span style={{
                                                background: 'var(--color-primary)',
                                                color: 'white',
                                                fontSize: '0.7rem',
                                                fontWeight: 600,
                                                padding: '2px 8px',
                                                borderRadius: '10px',
                                                minWidth: '20px',
                                                textAlign: 'center'
                                            }}>
                                                {chat.unreadCount}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )
            ) : view === 'Groups' ? (
                groupChats.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                        <Users size={48} style={{ color: 'var(--text-tertiary)', marginBottom: '16px' }} />
                        <h3 style={{ color: 'var(--text-secondary)', marginBottom: '8px' }}>No group chats yet</h3>
                        <p style={{ color: 'var(--text-tertiary)', fontSize: '0.9rem' }}>
                            Create a group to chat with multiple people!
                        </p>
                        <button
                            onClick={() => setShowCreateGroup(true)}
                            style={{
                                marginTop: '16px',
                                padding: '12px 24px',
                                background: 'var(--color-primary)',
                                color: 'white',
                                border: 'none',
                                borderRadius: '12px',
                                cursor: 'pointer',
                                fontSize: '0.95rem'
                            }}
                        >
                            Create Group
                        </button>
                    </div>
                ) : (
                    <div style={{ ...glassCard, padding: 0, overflow: 'hidden' }}>
                        {groupChats.map((group, i) => (
                            <div
                                key={group.id}
                                onClick={() => openChat(group)}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '14px',
                                    padding: '16px',
                                    cursor: 'pointer',
                                    borderBottom: i < groupChats.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                                    background: group.unreadCount > 0 ? (isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)') : 'transparent'
                                }}
                            >
                                {/* Avatar */}
                                <div style={{
                                    width: '52px',
                                    height: '52px',
                                    borderRadius: '50%',
                                    overflow: 'hidden',
                                    background: 'var(--color-primary)',
                                    flexShrink: 0,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                }}>
                                    {group.avatar ? (
                                        <OptimizedImage src={group.avatar} alt={group.chatName} width="100%" height="100%" />
                                    ) : (
                                        <Users size={24} color="white" />
                                    )}
                                </div>

                                {/* Content */}
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                                        <h4 style={{
                                            margin: 0,
                                            fontSize: '1rem',
                                            fontWeight: 600,
                                            color: 'var(--text-primary)',
                                            whiteSpace: 'nowrap',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis'
                                        }}>
                                            {group.chatName}
                                        </h4>
                                        {group.lastMessageTime && (
                                            <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', flexShrink: 0 }}>
                                                {formatTime(group.lastMessageTime)}
                                            </span>
                                        )}
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <p style={{
                                            margin: 0,
                                            fontSize: '0.85rem',
                                            color: group.unreadCount > 0 ? 'var(--text-primary)' : 'var(--text-tertiary)',
                                            fontWeight: group.unreadCount > 0 ? 500 : 400,
                                            whiteSpace: 'nowrap',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            maxWidth: '200px'
                                        }}>
                                            {group.isOwnMessage && 'You: '}{group.lastMessage}
                                        </p>
                                        {group.unreadCount > 0 && (
                                            <span style={{
                                                background: 'var(--color-primary)',
                                                color: 'white',
                                                fontSize: '0.7rem',
                                                fontWeight: 600,
                                                padding: '2px 8px',
                                                borderRadius: '10px',
                                                minWidth: '20px',
                                                textAlign: 'center'
                                            }}>
                                                {group.unreadCount}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )
            ) : view === 'Requests' ? (
                pendingRequests.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                        <UserPlus size={48} style={{ color: 'var(--text-tertiary)', marginBottom: '16px' }} />
                        <h3 style={{ color: 'var(--text-secondary)', marginBottom: '8px' }}>No friend requests</h3>
                        <p style={{ color: 'var(--text-tertiary)', fontSize: '0.9rem' }}>
                            Friend requests will appear here.
                        </p>
                        <button
                            onClick={() => navigate('/search')}
                            style={{
                                marginTop: '16px',
                                padding: '12px 24px',
                                borderRadius: '12px',
                                border: 'none',
                                background: 'var(--color-primary)',
                                color: 'white',
                                fontWeight: 500,
                                cursor: 'pointer'
                            }}
                        >
                            Find People
                        </button>
                    </div>
                ) : (
                    <div style={{ ...glassCard, padding: 0, overflow: 'hidden' }}>
                        {pendingRequests.map((req, i) => (
                            <div
                                key={req.requestId}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '14px',
                                    padding: '16px',
                                    borderBottom: i < pendingRequests.length - 1 ? '1px solid var(--border-subtle)' : 'none'
                                }}
                            >
                                <div
                                    onClick={() => navigate(`/profile/${req.username}`)}
                                    style={{
                                        width: '52px',
                                        height: '52px',
                                        borderRadius: '50%',
                                        overflow: 'hidden',
                                        background: 'var(--bg-surface-hover)',
                                        flexShrink: 0,
                                        cursor: 'pointer'
                                    }}
                                >
                                    {req.avatar_url ? (
                                        <OptimizedImage src={req.avatar_url} alt={req.full_name} width="100%" height="100%" />
                                    ) : (
                                        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <User size={24} color="var(--text-tertiary)" />
                                        </div>
                                    )}
                                </div>
                                <div
                                    style={{ flex: 1, cursor: 'pointer' }}
                                    onClick={() => navigate(`/profile/${req.username}`)}
                                >
                                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{req.full_name}</span>
                                    <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: 'var(--text-tertiary)' }}>
                                        @{req.username} • Wants to be friends
                                    </p>
                                </div>
                                {/* Accept/Decline Buttons */}
                                <div style={{ display: 'flex', gap: '8px' }}>
                                    <button
                                        onClick={() => acceptRequest(req.requestId)}
                                        style={{
                                            width: '40px',
                                            height: '40px',
                                            borderRadius: '50%',
                                            border: 'none',
                                            background: 'var(--color-primary)',
                                            color: 'white',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                        }}
                                        title="Accept"
                                    >
                                        <Check size={20} />
                                    </button>
                                    <button
                                        onClick={() => declineRequest(req.requestId)}
                                        style={{
                                            width: '40px',
                                            height: '40px',
                                            borderRadius: '50%',
                                            border: '1px solid var(--border-subtle)',
                                            background: 'transparent',
                                            color: 'var(--text-secondary)',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                        }}
                                        title="Decline"
                                    >
                                        <X size={20} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )
            ) : null}

            {/* Create Group Modal */}
            <CreateGroupModal
                isOpen={showCreateGroup}
                onClose={() => setShowCreateGroup(false)}
                onGroupCreated={(newGroup) => {
                    fetchAllChats();
                    navigate(`/group/${newGroup.id}`);
                }}
            />
        </div>
    );
};

export default Chats;
