import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useFriends } from '../context/FriendsContext';
import {
    ChevronLeft, Send, Loader2, User, UserPlus, MoreVertical,
    Smile, Check, CheckCheck, Trash2, X
} from 'lucide-react';
import OptimizedImage from '../components/Common/OptimizedImage';

// Simple emoji picker data
const QUICK_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🔥', '👏', '🎉'];

const ChatConversation = () => {
    const { recipientId } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const { theme } = useTheme();
    const { isFriend, sendFriendRequest } = useFriends();
    const isDark = theme === 'dark';

    const [recipient, setRecipient] = useState(null);
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [showOptions, setShowOptions] = useState(false);
    const [showEmojiPicker, setShowEmojiPicker] = useState(null);
    const [nonFriendMessageCount, setNonFriendMessageCount] = useState(0);

    // Selection mode for deleting messages
    const [selectionMode, setSelectionMode] = useState(false);
    const [selectedMessages, setSelectedMessages] = useState(new Set());
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [deleteType, setDeleteType] = useState(null); // 'selected', 'clear', or 'deleteForEveryone'

    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);

    const areFriends = isFriend(recipientId);
    const MAX_NON_FRIEND_MESSAGES = 5;

    // Scroll to bottom
    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    // Fetch recipient profile
    useEffect(() => {
        const fetchRecipient = async () => {
            const { data } = await supabase
                .from('profiles')
                .select('id, full_name, username, avatar_url')
                .eq('id', recipientId)
                .single();
            setRecipient(data);
        };
        if (recipientId) fetchRecipient();
    }, [recipientId]);

    // Fetch messages
    const fetchMessages = useCallback(async () => {
        if (!user?.id || !recipientId) return;

        try {
            const { data, error } = await supabase
                .from('direct_messages')
                .select('*, message_reactions(*)')
                .or(`and(sender_id.eq.${user.id},recipient_id.eq.${recipientId}),and(sender_id.eq.${recipientId},recipient_id.eq.${user.id})`)
                .order('created_at', { ascending: true });

            if (error) throw error;

            // Filter out messages hidden for current user (client-side for reliability)
            const visibleMessages = (data || []).filter(m =>
                !m.hidden_for || !m.hidden_for.includes(user.id)
            );
            setMessages(visibleMessages);

            // Count non-friend messages sent by current user
            if (!areFriends) {
                const sentCount = visibleMessages.filter(m =>
                    m.sender_id === user.id && !m.is_friend_message
                ).length;
                setNonFriendMessageCount(sentCount);
            }

            // Mark messages as read
            const { data: updatedMsgs } = await supabase
                .from('direct_messages')
                .update({ read_at: new Date().toISOString() })
                .eq('recipient_id', user.id)
                .eq('sender_id', recipientId)
                .is('read_at', null)
                .select();

            // Dispatch event to trigger navbar badge refresh
            if (updatedMsgs?.length > 0) {
                window.dispatchEvent(new CustomEvent('chatRead', { detail: { chatId: recipientId, count: updatedMsgs.length } }));
            }

        } catch (error) {
            console.error('Error fetching messages:', error);
        } finally {
            setLoading(false);
        }
    }, [user?.id, recipientId, areFriends]);

    useEffect(() => {
        fetchMessages();
    }, [fetchMessages]);

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    // Real-time subscription
    useEffect(() => {
        if (!user?.id || !recipientId) return;

        const channel = supabase
            .channel(`dm-${[user.id, recipientId].sort().join('-')}`)
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'direct_messages'
            }, (payload) => {
                const msg = payload.new;
                // Only process if it's part of this conversation
                if ((msg.sender_id === user.id && msg.recipient_id === recipientId) ||
                    (msg.sender_id === recipientId && msg.recipient_id === user.id)) {

                    setMessages(prev => {
                        // Check if message already exists (real or temp)
                        if (prev.some(m => m.id === msg.id)) return prev;

                        // If this is our own message, check for temp version to replace
                        if (msg.sender_id === user.id) {
                            const tempIdx = prev.findIndex(m =>
                                m.id?.toString().startsWith('temp-') &&
                                m.content === msg.content &&
                                m.sender_id === msg.sender_id
                            );
                            if (tempIdx !== -1) {
                                // Replace temp with real
                                const updated = [...prev];
                                updated[tempIdx] = { ...msg, message_reactions: [] };
                                return updated;
                            }
                            // Already have real message from optimistic update
                            return prev;
                        }

                        // Incoming message from other user - add it
                        return [...prev, { ...msg, message_reactions: [] }];
                    });

                    // Mark as read if we received it
                    if (msg.sender_id === recipientId) {
                        supabase
                            .from('direct_messages')
                            .update({ read_at: new Date().toISOString() })
                            .eq('id', msg.id);
                    }
                }
            })
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'message_reactions'
            }, () => fetchMessages())
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [user?.id, recipientId, fetchMessages]);

    // Send message
    const handleSend = async () => {
        if (!newMessage.trim() || sending) return;

        // Check non-friend limit
        if (!areFriends && nonFriendMessageCount >= MAX_NON_FRIEND_MESSAGES) {
            alert(`You can only send ${MAX_NON_FRIEND_MESSAGES} messages to non-friends. Send a friend request!`);
            return;
        }

        const messageContent = newMessage.trim();
        setNewMessage(''); // Clear input immediately
        setSending(true);

        // Optimistic UI: Add message to state immediately
        const optimisticMsg = {
            id: `temp-${Date.now()}`,
            sender_id: user.id,
            recipient_id: recipientId,
            content: messageContent,
            is_friend_message: areFriends,
            created_at: new Date().toISOString(),
            read_at: null,
            message_reactions: []
        };
        setMessages(prev => [...prev, optimisticMsg]);

        try {
            const { data, error } = await supabase
                .from('direct_messages')
                .insert({
                    sender_id: user.id,
                    recipient_id: recipientId,
                    content: messageContent,
                    is_friend_message: areFriends
                })
                .select()
                .single();

            if (error) throw error;

            // Replace optimistic message with real one
            setMessages(prev => prev.map(m =>
                m.id === optimisticMsg.id ? { ...data, message_reactions: [] } : m
            ));

            if (!areFriends) {
                setNonFriendMessageCount(prev => prev + 1);
            }
        } catch (error) {
            console.error('Error sending message:', error);
            // Remove optimistic message on error
            setMessages(prev => prev.filter(m => m.id !== optimisticMsg.id));
            setNewMessage(messageContent); // Restore the message
            alert('Failed to send message');
        } finally {
            setSending(false);
            inputRef.current?.focus();
        }
    };

    // Add reaction
    const addReaction = async (messageId, emoji) => {
        try {
            // Check if reaction exists
            const existing = messages.find(m => m.id === messageId)
                ?.message_reactions?.find(r => r.user_id === user.id && r.emoji === emoji);

            if (existing) {
                // Remove reaction
                await supabase.from('message_reactions').delete().eq('id', existing.id);
            } else {
                // Add reaction
                await supabase.from('message_reactions').insert({
                    message_id: messageId,
                    user_id: user.id,
                    emoji
                });
            }
            setShowEmojiPicker(null);
        } catch (error) {
            console.error('Error with reaction:', error);
        }
    };

    // Toggle message selection
    const toggleMessageSelection = (msgId) => {
        setSelectedMessages(prev => {
            const newSet = new Set(prev);
            if (newSet.has(msgId)) {
                newSet.delete(msgId);
            } else {
                newSet.add(msgId);
            }
            return newSet;
        });
    };

    // Check if all selected messages are user's own
    const allSelectedAreOwn = () => {
        const selectedMsgs = messages.filter(m => selectedMessages.has(m.id));
        return selectedMsgs.every(m => m.sender_id === user.id);
    };

    // Delete for Me - update hidden_for array directly
    // If both sender and recipient have hidden it, delete from DB
    const deleteForMe = async () => {
        try {
            const idsToHide = Array.from(selectedMessages);

            for (const msgId of idsToHide) {
                // Fetch fresh message from DB to get current hidden_for
                const { data: freshMsg, error: fetchError } = await supabase
                    .from('direct_messages')
                    .select('id, sender_id, recipient_id, hidden_for')
                    .eq('id', msgId)
                    .single();

                if (fetchError || !freshMsg) continue;

                const currentHidden = freshMsg.hidden_for || [];
                const newHidden = [...currentHidden];

                // Add current user if not already hidden
                if (!newHidden.includes(user.id)) {
                    newHidden.push(user.id);
                }

                // Always update hidden_for first
                await supabase
                    .from('direct_messages')
                    .update({ hidden_for: newHidden })
                    .eq('id', msgId);

                // Check if BOTH sender and recipient have hidden this message
                const bothDeleted = newHidden.includes(freshMsg.sender_id) && newHidden.includes(freshMsg.recipient_id);

                if (bothDeleted) {
                    // Both parties have deleted - use RPC to delete (bypasses RLS)
                    await supabase.rpc('delete_hidden_message', { msg_id: msgId });
                }
            }

            setMessages(prev => prev.filter(m => !selectedMessages.has(m.id)));
            setSelectedMessages(new Set());
            setSelectionMode(false);
            setShowDeleteConfirm(false);
        } catch (error) {
            console.error('Error hiding messages:', error);
            alert('Failed to delete messages: ' + error.message);
        }
    };

    // Delete for Everyone - hard delete own messages only
    const deleteForEveryone = async () => {
        try {
            const idsToDelete = Array.from(selectedMessages);

            // Only delete messages where user is the sender
            const { error } = await supabase
                .from('direct_messages')
                .delete()
                .in('id', idsToDelete)
                .eq('sender_id', user.id);

            if (error) throw error;

            setMessages(prev => prev.filter(m => !selectedMessages.has(m.id)));
            setSelectedMessages(new Set());
            setSelectionMode(false);
            setShowDeleteConfirm(false);
        } catch (error) {
            console.error('Error deleting messages:', error);
            alert('Failed to delete messages: ' + error.message);
        }
    };

    // Clear all messages in chat (hide for me)
    // If both sender and recipient have hidden it, delete from DB
    const clearChat = async () => {
        try {
            // Get message IDs from local state
            const msgIds = messages.map(m => m.id);

            for (const msgId of msgIds) {
                // Fetch fresh message from DB to get current hidden_for
                const { data: freshMsg, error: fetchError } = await supabase
                    .from('direct_messages')
                    .select('id, sender_id, recipient_id, hidden_for')
                    .eq('id', msgId)
                    .single();

                if (fetchError || !freshMsg) continue;

                const currentHidden = freshMsg.hidden_for || [];
                const newHidden = [...currentHidden];

                if (!newHidden.includes(user.id)) {
                    newHidden.push(user.id);
                }

                // Check if BOTH sender and recipient have hidden this message
                const bothDeleted = newHidden.includes(freshMsg.sender_id) && newHidden.includes(freshMsg.recipient_id);

                if (bothDeleted) {
                    await supabase.from('direct_messages').delete().eq('id', msgId);
                } else {
                    await supabase.from('direct_messages').update({ hidden_for: newHidden }).eq('id', msgId);
                }
            }

            setMessages([]);
            setShowDeleteConfirm(false);
            setShowOptions(false);
        } catch (error) {
            console.error('Error clearing chat:', error);
            alert('Failed to clear chat: ' + error.message);
        }
    };

    // Cancel selection mode
    const cancelSelection = () => {
        setSelectionMode(false);
        setSelectedMessages(new Set());
    };

    // Format time
    const formatTime = (timestamp) => {
        const date = new Date(timestamp);
        return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    };

    // Styles
    const glassCard = {
        background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.9)',
        backdropFilter: 'blur(20px)',
        border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.08)',
    };

    if (loading) {
        return (
            <div className="container" style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Loader2 size={32} className="animate-spin" style={{ color: 'var(--text-tertiary)' }} />
            </div>
        );
    }

    return (
        <div style={{ height: 'calc(100vh - 70px)', display: 'flex', flexDirection: 'column' }}>
            {/* Header - Selection Mode or Normal */}
            {selectionMode ? (
                <header style={{
                    ...glassCard,
                    borderRadius: 0,
                    padding: '12px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    position: 'sticky',
                    top: 0,
                    zIndex: 10,
                    background: 'var(--color-primary)'
                }}>
                    <button onClick={cancelSelection} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', padding: '4px' }}>
                        <X size={24} />
                    </button>
                    <span style={{ flex: 1, color: 'white', fontWeight: 600 }}>
                        {selectedMessages.size} selected
                    </span>
                    <button
                        onClick={() => { setDeleteType('selected'); setShowDeleteConfirm(true); }}
                        disabled={selectedMessages.size === 0}
                        style={{
                            background: 'rgba(255,255,255,0.2)',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '8px 12px',
                            color: 'white',
                            cursor: selectedMessages.size > 0 ? 'pointer' : 'not-allowed',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            opacity: selectedMessages.size > 0 ? 1 : 0.5
                        }}
                    >
                        <Trash2 size={18} /> Delete
                    </button>
                </header>
            ) : (
                <header style={{
                    ...glassCard,
                    borderRadius: 0,
                    padding: '12px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    position: 'sticky',
                    top: 0,
                    zIndex: 10
                }}>
                    <button
                        onClick={() => navigate('/chats')}
                        style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: '4px' }}
                    >
                        <ChevronLeft size={24} />
                    </button>

                    <div
                        onClick={() => navigate(`/profile/${recipient?.username}`)}
                        style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, cursor: 'pointer' }}
                    >
                        <div style={{
                            width: '44px', height: '44px', borderRadius: '50%', overflow: 'hidden',
                            background: 'var(--bg-surface-hover)'
                        }}>
                            {recipient?.avatar_url ? (
                                <OptimizedImage src={recipient.avatar_url} alt={recipient.full_name} width="100%" height="100%" />
                            ) : (
                                <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <User size={20} color="var(--text-tertiary)" />
                                </div>
                            )}
                        </div>
                        <div>
                            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{recipient?.full_name}</div>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)' }}>
                                @{recipient?.username}
                                {!areFriends && <span style={{ marginLeft: '8px', color: 'var(--color-warning, #f59e0b)' }}>• Not a friend</span>}
                            </div>
                        </div>
                    </div>

                    {!areFriends && (
                        <button
                            onClick={() => sendFriendRequest(recipientId)}
                            style={{
                                background: 'var(--color-primary)',
                                border: 'none',
                                borderRadius: '8px',
                                padding: '8px 12px',
                                color: 'white',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                fontSize: '0.85rem',
                                fontWeight: 500
                            }}
                        >
                            <UserPlus size={16} /> Add
                        </button>
                    )}

                    {/* Options Menu */}
                    <div style={{ position: 'relative' }}>
                        <button
                            onClick={() => setShowOptions(!showOptions)}
                            style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px' }}
                        >
                            <MoreVertical size={20} />
                        </button>
                        {showOptions && (
                            <div style={{
                                position: 'absolute',
                                top: '100%',
                                right: 0,
                                ...glassCard,
                                borderRadius: '12px',
                                padding: '8px 0',
                                minWidth: '160px',
                                zIndex: 20,
                                boxShadow: '0 4px 20px rgba(0,0,0,0.2)'
                            }}>
                                <button
                                    onClick={() => { setSelectionMode(true); setShowOptions(false); }}
                                    style={{
                                        width: '100%',
                                        padding: '10px 16px',
                                        background: 'none',
                                        border: 'none',
                                        color: 'var(--text-primary)',
                                        textAlign: 'left',
                                        cursor: 'pointer',
                                        fontSize: '0.9rem'
                                    }}
                                >
                                    Select Messages
                                </button>
                                <button
                                    onClick={() => { setDeleteType('clear'); setShowDeleteConfirm(true); }}
                                    style={{
                                        width: '100%',
                                        padding: '10px 16px',
                                        background: 'none',
                                        border: 'none',
                                        color: 'var(--color-danger, #ef4444)',
                                        textAlign: 'left',
                                        cursor: 'pointer',
                                        fontSize: '0.9rem'
                                    }}
                                >
                                    Clear Chat
                                </button>
                            </div>
                        )}
                    </div>
                </header>
            )}

            {/* Non-friend warning */}
            {!areFriends && (
                <div style={{
                    padding: '10px 16px',
                    background: isDark ? 'rgba(245, 158, 11, 0.1)' : 'rgba(245, 158, 11, 0.15)',
                    borderBottom: '1px solid rgba(245, 158, 11, 0.2)',
                    fontSize: '0.85rem',
                    color: 'var(--color-warning, #f59e0b)',
                    textAlign: 'center'
                }}>
                    {MAX_NON_FRIEND_MESSAGES - nonFriendMessageCount} messages remaining • Add as friend for unlimited chat
                </div>
            )}

            {/* Messages */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {messages.length === 0 ? (
                    <div style={{ textAlign: 'center', color: 'var(--text-tertiary)', marginTop: '40px' }}>
                        Say hi to {recipient?.full_name?.split(' ')[0]}! 👋
                    </div>
                ) : (
                    messages.map((msg, i) => {
                        const isOwn = msg.sender_id === user.id;
                        const showAvatar = !isOwn && (i === 0 || messages[i - 1]?.sender_id !== msg.sender_id);
                        const reactions = msg.message_reactions || [];

                        return (
                            <div
                                key={msg.id}
                                onClick={selectionMode ? () => toggleMessageSelection(msg.id) : undefined}
                                style={{
                                    display: 'flex',
                                    justifyContent: isOwn ? 'flex-end' : 'flex-start',
                                    alignItems: 'flex-end',
                                    gap: '8px',
                                    cursor: selectionMode ? 'pointer' : 'default',
                                    padding: selectionMode ? '4px 8px' : 0,
                                    borderRadius: '12px',
                                    background: selectionMode && selectedMessages.has(msg.id)
                                        ? (isDark ? 'rgba(var(--color-primary-rgb), 0.2)' : 'rgba(var(--color-primary-rgb), 0.1)')
                                        : 'transparent'
                                }}
                            >
                                {/* Selection checkbox */}
                                {selectionMode && (
                                    <div style={{
                                        width: '24px',
                                        height: '24px',
                                        borderRadius: '50%',
                                        border: selectedMessages.has(msg.id) ? 'none' : '2px solid var(--text-tertiary)',
                                        background: selectedMessages.has(msg.id) ? 'var(--color-primary)' : 'transparent',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        flexShrink: 0
                                    }}>
                                        {selectedMessages.has(msg.id) && <Check size={14} color="white" />}
                                    </div>
                                )}
                                {!isOwn && showAvatar && (
                                    <div style={{ width: '28px', height: '28px', borderRadius: '50%', overflow: 'hidden', background: 'var(--bg-surface-hover)', flexShrink: 0 }}>
                                        {recipient?.avatar_url ? (
                                            <OptimizedImage src={recipient.avatar_url} width="100%" height="100%" />
                                        ) : (
                                            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                <User size={14} color="var(--text-tertiary)" />
                                            </div>
                                        )}
                                    </div>
                                )}
                                {!isOwn && !showAvatar && <div style={{ width: '28px' }} />}

                                <div
                                    style={{
                                        maxWidth: '70%',
                                        position: 'relative'
                                    }}
                                    onDoubleClick={() => setShowEmojiPicker(showEmojiPicker === msg.id ? null : msg.id)}
                                >
                                    <div style={{
                                        padding: '10px 14px',
                                        borderRadius: isOwn ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                                        background: isOwn
                                            ? 'var(--color-primary)'
                                            : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'),
                                        color: isOwn ? 'white' : 'var(--text-primary)'
                                    }}>
                                        <p style={{ margin: 0, fontSize: '0.95rem', lineHeight: 1.4, wordBreak: 'break-word' }}>
                                            {msg.content}
                                        </p>
                                    </div>

                                    {/* Reactions */}
                                    {reactions.length > 0 && (
                                        <div style={{
                                            display: 'flex',
                                            gap: '4px',
                                            marginTop: '4px',
                                            justifyContent: isOwn ? 'flex-end' : 'flex-start'
                                        }}>
                                            {Object.entries(
                                                reactions.reduce((acc, r) => {
                                                    acc[r.emoji] = (acc[r.emoji] || 0) + 1;
                                                    return acc;
                                                }, {})
                                            ).map(([emoji, count]) => (
                                                <span
                                                    key={emoji}
                                                    onClick={() => addReaction(msg.id, emoji)}
                                                    style={{
                                                        background: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)',
                                                        borderRadius: '12px',
                                                        padding: '2px 8px',
                                                        fontSize: '0.8rem',
                                                        cursor: 'pointer'
                                                    }}
                                                >
                                                    {emoji} {count > 1 && count}
                                                </span>
                                            ))}
                                        </div>
                                    )}

                                    {/* Emoji picker */}
                                    {showEmojiPicker === msg.id && (
                                        <div style={{
                                            position: 'absolute',
                                            [isOwn ? 'right' : 'left']: 0,
                                            bottom: '100%',
                                            marginBottom: '8px',
                                            ...glassCard,
                                            borderRadius: '12px',
                                            padding: '8px',
                                            display: 'flex',
                                            gap: '4px',
                                            zIndex: 10
                                        }}>
                                            {QUICK_EMOJIS.map(emoji => (
                                                <button
                                                    key={emoji}
                                                    onClick={() => addReaction(msg.id, emoji)}
                                                    style={{
                                                        background: 'none',
                                                        border: 'none',
                                                        fontSize: '1.2rem',
                                                        cursor: 'pointer',
                                                        padding: '4px'
                                                    }}
                                                >
                                                    {emoji}
                                                </button>
                                            ))}
                                        </div>
                                    )}

                                    {/* Time & Read status */}
                                    <div style={{
                                        fontSize: '0.7rem',
                                        color: 'var(--text-tertiary)',
                                        marginTop: '4px',
                                        textAlign: isOwn ? 'right' : 'left',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        justifyContent: isOwn ? 'flex-end' : 'flex-start'
                                    }}>
                                        {formatTime(msg.created_at)}
                                        {isOwn && (
                                            msg.read_at
                                                ? <CheckCheck size={14} color="var(--color-primary)" />
                                                : <Check size={14} />
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div style={{
                ...glassCard,
                borderRadius: 0,
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px'
            }}>
                <input
                    ref={inputRef}
                    type="text"
                    placeholder={!areFriends && nonFriendMessageCount >= MAX_NON_FRIEND_MESSAGES
                        ? "Add as friend to continue chatting..."
                        : "Type a message..."}
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
                    disabled={!areFriends && nonFriendMessageCount >= MAX_NON_FRIEND_MESSAGES}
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
                />
                <button
                    onClick={handleSend}
                    disabled={!newMessage.trim() || sending || (!areFriends && nonFriendMessageCount >= MAX_NON_FRIEND_MESSAGES)}
                    style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '50%',
                        border: 'none',
                        background: newMessage.trim() ? 'var(--color-primary)' : 'var(--bg-surface-hover)',
                        color: newMessage.trim() ? 'white' : 'var(--text-tertiary)',
                        cursor: newMessage.trim() ? 'pointer' : 'default',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.2s'
                    }}
                >
                    {sending ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
                </button>
            </div>

            {/* Delete Confirmation Modal */}
            {showDeleteConfirm && (
                <div style={{
                    position: 'fixed',
                    top: 0, left: 0, right: 0, bottom: 0,
                    background: 'rgba(0,0,0,0.6)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 100
                }}>
                    <div style={{
                        ...glassCard,
                        borderRadius: '16px',
                        padding: '24px',
                        maxWidth: '320px',
                        width: '90%',
                        textAlign: 'center'
                    }}>
                        <Trash2 size={32} color="var(--color-danger, #ef4444)" style={{ marginBottom: '16px' }} />
                        <h3 style={{ margin: '0 0 8px', color: 'var(--text-primary)' }}>
                            {deleteType === 'clear' ? 'Clear Chat?' : `Delete ${selectedMessages.size} message${selectedMessages.size > 1 ? 's' : ''}?`}
                        </h3>
                        <p style={{ margin: '0 0 20px', color: 'var(--text-tertiary)', fontSize: '0.9rem' }}>
                            {deleteType === 'clear'
                                ? 'Messages will be hidden from your view.'
                                : allSelectedAreOwn()
                                    ? 'Choose how to delete these messages.'
                                    : 'Messages will be hidden from your view only.'}
                        </p>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            {/* Delete for Me - always available */}
                            <button
                                onClick={deleteType === 'clear' ? clearChat : deleteForMe}
                                style={{
                                    width: '100%',
                                    padding: '12px',
                                    borderRadius: '10px',
                                    border: '1px solid var(--border-subtle)',
                                    background: 'transparent',
                                    color: 'var(--text-primary)',
                                    cursor: 'pointer',
                                    fontWeight: 500
                                }}
                            >
                                Delete for Me
                            </button>

                            {/* Delete for Everyone - only if all selected are own messages */}
                            {deleteType !== 'clear' && allSelectedAreOwn() && (
                                <button
                                    onClick={deleteForEveryone}
                                    style={{
                                        width: '100%',
                                        padding: '12px',
                                        borderRadius: '10px',
                                        border: 'none',
                                        background: 'var(--color-danger, #ef4444)',
                                        color: 'white',
                                        cursor: 'pointer',
                                        fontWeight: 500
                                    }}
                                >
                                    Delete for Everyone
                                </button>
                            )}

                            <button
                                onClick={() => { setShowDeleteConfirm(false); setDeleteType(null); }}
                                style={{
                                    width: '100%',
                                    padding: '12px',
                                    borderRadius: '10px',
                                    border: 'none',
                                    background: 'var(--bg-surface-hover)',
                                    color: 'var(--text-tertiary)',
                                    cursor: 'pointer',
                                    fontWeight: 500
                                }}
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ChatConversation;
