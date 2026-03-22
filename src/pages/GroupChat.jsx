import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
    ChevronLeft, Send, Users, MoreVertical, User, Loader2,
    Camera, X, Search, UserPlus, LogOut, Crown, Shield,
    Trash2, Check, ChevronDown, ChevronUp, Star, UserMinus
} from 'lucide-react';
import OptimizedImage from '../components/Common/OptimizedImage';

const GroupChat = () => {
    const { groupId } = useParams();
    const { user } = useAuth();
    const { theme } = useTheme();
    const navigate = useNavigate();
    const isDark = theme === 'dark';
    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);
    const fileInputRef = useRef(null);

    // Group state
    const [group, setGroup] = useState(null);
    const [members, setMembers] = useState([]);
    const [messages, setMessages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Message input
    const [newMessage, setNewMessage] = useState('');
    const [sending, setSending] = useState(false);

    // UI state
    const [showGroupProfile, setShowGroupProfile] = useState(false);
    const [showOptions, setShowOptions] = useState(false);
    const [showAddMembers, setShowAddMembers] = useState(false);
    const [memberMenuOpen, setMemberMenuOpen] = useState(null);
    const [memberSearch, setMemberSearch] = useState('');
    const [membersExpanded, setMembersExpanded] = useState(false);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);

    // Add members state
    const [userSearch, setUserSearch] = useState('');
    const [userSearchResults, setUserSearchResults] = useState([]);

    // Full avatar view state
    const [showFullAvatar, setShowFullAvatar] = useState(null); // URL of avatar to show

    // Current user's role
    const myMembership = members.find(m => m.user_id === user?.id);
    const isSuperAdmin = group?.created_by === user?.id; // Creator is super admin
    const isAdmin = myMembership?.role === 'admin' || isSuperAdmin;

    // Check if a member is the super admin (creator)
    const isMemberSuperAdmin = (userId) => group?.created_by === userId;

    // Scroll to bottom
    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    // Fetch group data
    const fetchGroupData = useCallback(async () => {
        if (!groupId || !user) return;
        setLoading(true);
        setError(null);

        try {
            // Fetch group info
            const { data: groupData, error: groupError } = await supabase
                .from('chat_groups')
                .select('*')
                .eq('id', groupId)
                .single();

            if (groupError) throw groupError;
            setGroup(groupData);

            // Fetch members with profiles
            const { data: membersData } = await supabase
                .from('group_members')
                .select('*, profiles:user_id(id, full_name, avatar_url, username)')
                .eq('group_id', groupId);

            setMembers(membersData || []);

            // Fetch messages
            const { data: messagesData } = await supabase
                .from('group_messages')
                .select('*')
                .eq('group_id', groupId)
                .order('created_at', { ascending: true });

            setMessages(messagesData || []);

        } catch (err) {
            console.error('Error fetching group:', err);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [groupId, user]);

    useEffect(() => {
        fetchGroupData();
    }, [fetchGroupData]);

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    // Real-time subscription for messages
    useEffect(() => {
        if (!groupId) return;

        const channel = supabase
            .channel(`group-messages:${groupId}`)
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'group_messages',
                filter: `group_id=eq.${groupId}`
            }, (payload) => {
                setMessages(prev => {
                    // If own message, replace temp with real
                    if (payload.new.sender_id === user?.id) {
                        const tempIdx = prev.findIndex(m =>
                            m.id?.toString().startsWith('temp-') && m.content === payload.new.content
                        );
                        if (tempIdx !== -1) {
                            const updated = [...prev];
                            updated[tempIdx] = payload.new;
                            return updated;
                        }
                        if (prev.some(m => m.id === payload.new.id)) return prev;
                    }
                    if (prev.some(m => m.id === payload.new.id)) return prev;
                    return [...prev, payload.new];
                });
            })
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'group_members',
                filter: `group_id=eq.${groupId}`
            }, () => fetchGroupData())
            .subscribe();

        return () => supabase.removeChannel(channel);
    }, [groupId, user?.id, fetchGroupData]);

    // Search users to add
    useEffect(() => {
        const search = async () => {
            if (!userSearch.trim() || userSearch.length < 2) {
                setUserSearchResults([]);
                return;
            }
            try {
                const { data } = await supabase
                    .from('profiles')
                    .select('id, full_name, username, avatar_url')
                    .or(`full_name.ilike.%${userSearch}%,username.ilike.%${userSearch}%`)
                    .limit(10);

                // Filter out existing members
                const existingIds = members.map(m => m.user_id);
                setUserSearchResults((data || []).filter(u => !existingIds.includes(u.id)));
            } catch (err) {
                console.error('Search error:', err);
            }
        };
        const debounce = setTimeout(search, 300);
        return () => clearTimeout(debounce);
    }, [userSearch, members]);

    // Send message
    const handleSend = async () => {
        if (!newMessage.trim() || sending) return;

        const content = newMessage.trim();
        setNewMessage('');
        setSending(true);

        // Optimistic update
        const tempMsg = {
            id: `temp-${Date.now()}`,
            group_id: groupId,
            sender_id: user.id,
            content,
            created_at: new Date().toISOString()
        };
        setMessages(prev => [...prev, tempMsg]);

        try {
            const { error } = await supabase
                .from('group_messages')
                .insert({ group_id: groupId, sender_id: user.id, content });

            if (error) throw error;
        } catch (err) {
            console.error('Error sending:', err);
            setMessages(prev => prev.filter(m => m.id !== tempMsg.id));
            setNewMessage(content);
        } finally {
            setSending(false);
            inputRef.current?.focus();
        }
    };

    // Upload group avatar
    const handleAvatarUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setUploadingAvatar(true);
        try {
            // Delete old avatar if exists
            if (group?.avatar_url) {
                const oldPath = group.avatar_url.split('/').pop();
                await supabase.storage.from('group-avatars').remove([`${groupId}/${oldPath}`]);
            }

            // Upload new avatar
            const ext = file.name.split('.').pop();
            const fileName = `${Date.now()}.${ext}`;
            const filePath = `${groupId}/${fileName}`;

            const { error: uploadError } = await supabase.storage
                .from('group-avatars')
                .upload(filePath, file);

            if (uploadError) throw uploadError;

            const { data: { publicUrl } } = supabase.storage
                .from('group-avatars')
                .getPublicUrl(filePath);

            // Update group
            await supabase
                .from('chat_groups')
                .update({ avatar_url: publicUrl })
                .eq('id', groupId);

            setGroup(prev => ({ ...prev, avatar_url: publicUrl }));
        } catch (err) {
            console.error('Upload error:', err);
            alert('Failed to upload avatar');
        } finally {
            setUploadingAvatar(false);
        }
    };

    // Add member
    const addMember = async (userId) => {
        try {
            await supabase.from('group_members').insert({
                group_id: groupId,
                user_id: userId,
                role: 'member'
            });
            setUserSearch('');
            setUserSearchResults([]);
            fetchGroupData();
        } catch (err) {
            console.error('Add member error:', err);
        }
    };

    // Remove member
    const removeMember = async (userId) => {
        if (!window.confirm('Remove this member from the group?')) return;
        try {
            await supabase.from('group_members')
                .delete()
                .eq('group_id', groupId)
                .eq('user_id', userId);
            fetchGroupData();
        } catch (err) {
            console.error('Remove error:', err);
        }
    };

    // Promote member
    const promoteMember = async (userId, role) => {
        try {
            await supabase.from('group_members')
                .update({ role })
                .eq('group_id', groupId)
                .eq('user_id', userId);
            fetchGroupData();
        } catch (err) {
            console.error('Promote error:', err);
        }
    };

    // Demote admin to member (only super admin can do this)
    const demoteMember = async (userId) => {
        try {
            await supabase.from('group_members')
                .update({ role: 'member' })
                .eq('group_id', groupId)
                .eq('user_id', userId);
            fetchGroupData();
        } catch (err) {
            console.error('Demote error:', err);
        }
    };

    // Leave group
    const leaveGroup = async () => {
        if (!window.confirm('Are you sure you want to leave this group?')) return;
        try {
            await supabase.from('group_members')
                .delete()
                .eq('group_id', groupId)
                .eq('user_id', user.id);
            navigate('/chats');
        } catch (err) {
            console.error('Leave error:', err);
        }
    };

    // Get member profile
    const getMemberProfile = (senderId) => {
        const member = members.find(m => m.user_id === senderId);
        return member?.profiles || { full_name: 'Unknown', avatar_url: null };
    };

    // Filter members by search
    const filteredMembers = members.filter(m =>
        !memberSearch ||
        m.profiles?.full_name?.toLowerCase().includes(memberSearch.toLowerCase()) ||
        m.profiles?.username?.toLowerCase().includes(memberSearch.toLowerCase())
    );

    // Format time
    const formatTime = (timestamp) => {
        const date = new Date(timestamp);
        return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    };

    // Liquid glass style
    const liquidGlass = {
        background: isDark
            ? 'linear-gradient(135deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.02) 100%)'
            : 'linear-gradient(135deg, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.85) 100%)',
        border: isDark ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(0,0,0,0.08)',
        boxShadow: isDark
            ? '0 8px 32px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.1)'
            : '0 8px 32px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.9)'
    };

    if (loading) {
        return (
            <div style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Loader2 size={32} className="animate-spin" style={{ color: 'var(--text-tertiary)' }} />
            </div>
        );
    }

    if (error || !group) {
        return (
            <div className="container" style={{ textAlign: 'center', padding: '60px 20px' }}>
                <Users size={48} style={{ color: 'var(--text-tertiary)', marginBottom: '16px' }} />
                <h3 style={{ color: 'var(--text-secondary)' }}>Group not found</h3>
                <button onClick={() => navigate('/chats')} style={{
                    marginTop: '20px', padding: '12px 24px', background: 'var(--color-primary)',
                    color: 'white', border: 'none', borderRadius: '12px', cursor: 'pointer'
                }}>Back to Chats</button>
            </div>
        );
    }

    return (
        <div style={{ height: 'calc(100vh - 70px)', display: 'flex', flexDirection: 'column' }}>
            {/* Header */}
            <header style={{
                ...liquidGlass,
                borderRadius: 0,
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                position: 'sticky',
                top: 0,
                zIndex: 10
            }}>
                <button onClick={() => navigate('/chats')} style={{
                    background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: '4px'
                }}>
                    <ChevronLeft size={24} />
                </button>

                <div onClick={() => setShowGroupProfile(true)} style={{
                    display: 'flex', alignItems: 'center', gap: '12px', flex: 1, cursor: 'pointer'
                }}>
                    <div style={{
                        width: '44px', height: '44px', borderRadius: '50%', overflow: 'hidden',
                        background: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center'
                    }}>
                        {group.avatar_url ? (
                            <OptimizedImage src={group.avatar_url} alt={group.name} width="100%" height="100%" />
                        ) : (
                            <Users size={20} color="white" />
                        )}
                    </div>
                    <div>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{group.name}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)' }}>
                            {members.length} members • Tap for info
                        </div>
                    </div>
                </div>

                {/* Options Menu */}
                <div style={{ position: 'relative' }}>
                    <button onClick={() => setShowOptions(!showOptions)} style={{
                        background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px'
                    }}>
                        <MoreVertical size={20} />
                    </button>
                    {showOptions && (
                        <div style={{
                            position: 'absolute', top: '100%', right: 0, ...liquidGlass,
                            borderRadius: '12px', padding: '8px 0', minWidth: '180px', zIndex: 20
                        }}>
                            <button onClick={() => { setShowGroupProfile(true); setShowOptions(false); }} style={{
                                width: '100%', padding: '10px 16px', background: 'none', border: 'none',
                                color: 'var(--text-primary)', textAlign: 'left', cursor: 'pointer', fontSize: '0.9rem'
                            }}>Group Info</button>
                            <button onClick={() => { setShowAddMembers(true); setShowOptions(false); }} style={{
                                width: '100%', padding: '10px 16px', background: 'none', border: 'none',
                                color: 'var(--text-primary)', textAlign: 'left', cursor: 'pointer', fontSize: '0.9rem'
                            }}>Add Members</button>
                            <button onClick={leaveGroup} style={{
                                width: '100%', padding: '10px 16px', background: 'none', border: 'none',
                                color: 'var(--color-danger, #ef4444)', textAlign: 'left', cursor: 'pointer', fontSize: '0.9rem'
                            }}>Leave Group</button>
                        </div>
                    )}
                </div>
            </header>

            {/* Messages */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {messages.length === 0 ? (
                    <div style={{ textAlign: 'center', color: 'var(--text-tertiary)', marginTop: '40px' }}>
                        No messages yet. Say hi to the group! 👋
                    </div>
                ) : (
                    messages.map((msg, i) => {
                        const isOwn = msg.sender_id === user?.id;
                        const profile = getMemberProfile(msg.sender_id);
                        const showAvatar = !isOwn && (i === 0 || messages[i - 1]?.sender_id !== msg.sender_id);

                        return (
                            <div key={msg.id} style={{
                                display: 'flex',
                                justifyContent: isOwn ? 'flex-end' : 'flex-start',
                                alignItems: 'flex-end',
                                gap: '8px'
                            }}>
                                {!isOwn && showAvatar && (
                                    <div style={{
                                        width: '28px', height: '28px', borderRadius: '50%', overflow: 'hidden',
                                        background: 'var(--bg-surface-hover)', flexShrink: 0
                                    }}>
                                        {profile.avatar_url ? (
                                            <OptimizedImage src={profile.avatar_url} width="100%" height="100%" />
                                        ) : (
                                            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                <User size={14} color="var(--text-tertiary)" />
                                            </div>
                                        )}
                                    </div>
                                )}
                                {!isOwn && !showAvatar && <div style={{ width: '28px' }} />}

                                <div style={{ maxWidth: '70%' }}>
                                    {!isOwn && showAvatar && (
                                        <div style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', marginBottom: '2px', marginLeft: '4px' }}>
                                            {profile.full_name}
                                        </div>
                                    )}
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
                                    <div style={{
                                        fontSize: '0.7rem', color: 'var(--text-tertiary)', marginTop: '4px',
                                        textAlign: isOwn ? 'right' : 'left'
                                    }}>
                                        {formatTime(msg.created_at)}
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
                ...liquidGlass,
                borderRadius: 0,
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px'
            }}>
                <input
                    ref={inputRef}
                    type="text"
                    placeholder="Type a message..."
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value.slice(0, 1000))}
                    onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
                    style={{
                        flex: 1, padding: '12px 16px', borderRadius: '24px',
                        border: '1px solid var(--border-subtle)', background: 'var(--bg-surface)',
                        color: 'var(--text-primary)', fontSize: '0.95rem', outline: 'none'
                    }}
                    maxLength={1000}
                />
                <button onClick={handleSend} disabled={!newMessage.trim() || sending} style={{
                    width: '44px', height: '44px', borderRadius: '50%',
                    border: 'none', background: 'var(--color-primary)', color: 'white',
                    cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    opacity: !newMessage.trim() || sending ? 0.5 : 1
                }}>
                    <Send size={20} />
                </button>
            </div>

            {/* Group Profile Modal */}
            {showGroupProfile && (
                <div style={{
                    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)',
                    display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 1000
                }} onClick={() => setShowGroupProfile(false)}>
                    <div style={{
                        width: '100%', maxWidth: '500px', maxHeight: '85vh', overflowY: 'auto',
                        ...liquidGlass, borderRadius: '20px 20px 0 0', padding: 0
                    }} onClick={e => e.stopPropagation()}>
                        {/* Group Header */}
                        <div style={{ padding: '24px', textAlign: 'center', borderBottom: '1px solid var(--border-subtle)' }}>
                            {/* Avatar with upload - clickable for full view */}
                            <div style={{ position: 'relative', display: 'inline-block' }}>
                                <div
                                    onClick={() => group.avatar_url && setShowFullAvatar(group.avatar_url)}
                                    style={{
                                        width: '100px', height: '100px', borderRadius: '50%', overflow: 'hidden',
                                        background: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        margin: '0 auto', cursor: group.avatar_url ? 'pointer' : 'default'
                                    }}
                                >
                                    {group.avatar_url ? (
                                        <OptimizedImage src={group.avatar_url} alt={group.name} width="100%" height="100%" />
                                    ) : (
                                        <Users size={40} color="white" />
                                    )}
                                </div>
                                <button onClick={() => fileInputRef.current?.click()} style={{
                                    position: 'absolute', bottom: 0, right: 0,
                                    width: '32px', height: '32px', borderRadius: '50%',
                                    background: 'var(--color-primary)', border: '2px solid var(--bg-body)',
                                    color: 'white', cursor: 'pointer', display: 'flex',
                                    alignItems: 'center', justifyContent: 'center'
                                }}>
                                    {uploadingAvatar ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
                                </button>
                                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatarUpload} style={{ display: 'none' }} />
                            </div>

                            <h2 style={{ margin: '16px 0 4px', fontSize: '1.5rem', color: 'var(--text-primary)' }}>{group.name}</h2>
                            <p style={{ margin: 0, color: 'var(--text-tertiary)', fontSize: '0.9rem' }}>
                                Group • {members.length} members
                            </p>
                            {group.description && (
                                <p style={{ margin: '12px 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                                    {group.description}
                                </p>
                            )}
                        </div>

                        {/* Add Members Section */}
                        <div style={{ padding: '16px', borderBottom: '1px solid var(--border-subtle)' }}>
                            <button onClick={() => setShowAddMembers(!showAddMembers)} style={{
                                width: '100%', display: 'flex', alignItems: 'center', gap: '12px',
                                padding: '12px', background: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)',
                                border: 'none', borderRadius: '12px', cursor: 'pointer', color: 'var(--text-primary)'
                            }}>
                                <div style={{
                                    width: '40px', height: '40px', borderRadius: '50%',
                                    background: 'var(--color-primary)', display: 'flex',
                                    alignItems: 'center', justifyContent: 'center'
                                }}>
                                    <UserPlus size={18} color="white" />
                                </div>
                                <span style={{ fontWeight: 500 }}>Add Members</span>
                            </button>

                            {showAddMembers && (
                                <div style={{ marginTop: '12px' }}>
                                    <div style={{ position: 'relative' }}>
                                        <Search size={18} style={{
                                            position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)',
                                            color: 'var(--text-tertiary)'
                                        }} />
                                        <input
                                            type="text"
                                            placeholder="Search users to add..."
                                            value={userSearch}
                                            onChange={e => setUserSearch(e.target.value)}
                                            style={{
                                                width: '100%', padding: '12px 12px 12px 40px', borderRadius: '12px',
                                                border: '1px solid var(--border-subtle)', background: 'var(--bg-surface)',
                                                color: 'var(--text-primary)', fontSize: '0.9rem', outline: 'none'
                                            }}
                                        />
                                    </div>
                                    {userSearchResults.length > 0 && (
                                        <div style={{ marginTop: '8px', maxHeight: '200px', overflowY: 'auto' }}>
                                            {userSearchResults.map(u => (
                                                <div key={u.id} onClick={() => addMember(u.id)} style={{
                                                    display: 'flex', alignItems: 'center', gap: '12px', padding: '10px',
                                                    borderRadius: '8px', cursor: 'pointer',
                                                    background: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)'
                                                }}>
                                                    <div style={{
                                                        width: '36px', height: '36px', borderRadius: '50%', overflow: 'hidden',
                                                        background: 'var(--bg-surface-hover)'
                                                    }}>
                                                        {u.avatar_url ? (
                                                            <OptimizedImage src={u.avatar_url} width="100%" height="100%" />
                                                        ) : (
                                                            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                                <User size={16} color="var(--text-tertiary)" />
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div style={{ flex: 1 }}>
                                                        <div style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>{u.full_name}</div>
                                                        <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>@{u.username}</div>
                                                    </div>
                                                    <UserPlus size={18} color="var(--color-primary)" />
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Members List */}
                        <div style={{ padding: '16px' }}>
                            <div onClick={() => setMembersExpanded(!membersExpanded)} style={{
                                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                cursor: 'pointer', marginBottom: '12px'
                            }}>
                                <h3 style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                                    Members ({members.length})
                                </h3>
                                {membersExpanded ? <ChevronUp size={18} color="var(--text-tertiary)" /> : <ChevronDown size={18} color="var(--text-tertiary)" />}
                            </div>

                            {membersExpanded && (
                                <>
                                    {/* Member Search */}
                                    <div style={{ position: 'relative', marginBottom: '12px' }}>
                                        <Search size={16} style={{
                                            position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)',
                                            color: 'var(--text-tertiary)'
                                        }} />
                                        <input
                                            type="text"
                                            placeholder="Search members..."
                                            value={memberSearch}
                                            onChange={e => setMemberSearch(e.target.value)}
                                            style={{
                                                width: '100%', padding: '10px 10px 10px 36px', borderRadius: '10px',
                                                border: '1px solid var(--border-subtle)', background: 'var(--bg-surface)',
                                                color: 'var(--text-primary)', fontSize: '0.85rem', outline: 'none'
                                            }}
                                        />
                                    </div>

                                    {/* Member List */}
                                    {filteredMembers.map(member => (
                                        <div key={member.user_id} style={{
                                            display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 0',
                                            borderBottom: '1px solid var(--border-subtle)'
                                        }}>
                                            <div style={{
                                                width: '44px', height: '44px', borderRadius: '50%', overflow: 'hidden',
                                                background: 'var(--bg-surface-hover)', flexShrink: 0
                                            }}>
                                                {member.profiles?.avatar_url ? (
                                                    <OptimizedImage src={member.profiles.avatar_url} width="100%" height="100%" />
                                                ) : (
                                                    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                        <User size={20} color="var(--text-tertiary)" />
                                                    </div>
                                                )}
                                            </div>
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{
                                                    display: 'flex', alignItems: 'center', gap: '6px',
                                                    fontSize: '0.95rem', fontWeight: 500, color: 'var(--text-primary)'
                                                }}>
                                                    {member.profiles?.full_name || 'Unknown'}
                                                    {member.user_id === user?.id && <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>(You)</span>}
                                                </div>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
                                                    {isMemberSuperAdmin(member.user_id) && <><Star size={12} color="var(--color-primary)" fill="var(--color-primary)" /> Creator</>}
                                                    {!isMemberSuperAdmin(member.user_id) && member.role === 'admin' && <><Crown size={12} color="var(--color-warning, #f59e0b)" /> Admin</>}
                                                    {member.role === 'moderator' && <><Shield size={12} /> Mod</>}
                                                    {!isMemberSuperAdmin(member.user_id) && (!member.role || member.role === 'member') && 'Member'}
                                                </div>
                                            </div>

                                            {/* 3-dot menu for member actions */}
                                            {member.user_id !== user?.id && (
                                                <div style={{ position: 'relative' }}>
                                                    <button onClick={() => setMemberMenuOpen(memberMenuOpen === member.user_id ? null : member.user_id)} style={{
                                                        background: 'none', border: 'none', color: 'var(--text-tertiary)',
                                                        cursor: 'pointer', padding: '4px'
                                                    }}>
                                                        <MoreVertical size={18} />
                                                    </button>
                                                    {memberMenuOpen === member.user_id && (
                                                        <div style={{
                                                            position: 'absolute', top: '100%', right: 0,
                                                            ...liquidGlass, borderRadius: '10px', padding: '4px 0',
                                                            minWidth: '140px', zIndex: 30
                                                        }}>
                                                            {/* Promote to admin - only if not super admin and not already admin */}
                                                            {isAdmin && !isMemberSuperAdmin(member.user_id) && member.role !== 'admin' && (
                                                                <button onClick={() => { promoteMember(member.user_id, 'admin'); setMemberMenuOpen(null); }} style={{
                                                                    width: '100%', padding: '8px 12px', background: 'none', border: 'none',
                                                                    color: 'var(--text-primary)', textAlign: 'left', cursor: 'pointer',
                                                                    fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '8px'
                                                                }}>
                                                                    <Crown size={14} /> Make Admin
                                                                </button>
                                                            )}
                                                            {/* Demote from admin - only super admin can demote other admins */}
                                                            {isSuperAdmin && !isMemberSuperAdmin(member.user_id) && member.role === 'admin' && (
                                                                <button onClick={() => { demoteMember(member.user_id); setMemberMenuOpen(null); }} style={{
                                                                    width: '100%', padding: '8px 12px', background: 'none', border: 'none',
                                                                    color: 'var(--color-warning, #f59e0b)', textAlign: 'left', cursor: 'pointer',
                                                                    fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '8px'
                                                                }}>
                                                                    <UserMinus size={14} /> Remove Admin
                                                                </button>
                                                            )}
                                                            <button onClick={() => navigate(`/profile/${member.profiles?.username}`)} style={{
                                                                width: '100%', padding: '8px 12px', background: 'none', border: 'none',
                                                                color: 'var(--text-primary)', textAlign: 'left', cursor: 'pointer',
                                                                fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '8px'
                                                            }}>
                                                                <User size={14} /> View Profile
                                                            </button>
                                                            {/* Remove - only admin can remove, but cannot remove super admin */}
                                                            {isAdmin && !isMemberSuperAdmin(member.user_id) && (
                                                                <button onClick={() => { removeMember(member.user_id); setMemberMenuOpen(null); }} style={{
                                                                    width: '100%', padding: '8px 12px', background: 'none', border: 'none',
                                                                    color: 'var(--color-danger, #ef4444)', textAlign: 'left', cursor: 'pointer',
                                                                    fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '8px'
                                                                }}>
                                                                    <Trash2 size={14} /> Remove
                                                                </button>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </>
                            )}

                            {/* Collapsed preview */}
                            {!membersExpanded && (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                    {members.slice(0, 5).map(m => (
                                        <div key={m.user_id} style={{
                                            width: '36px', height: '36px', borderRadius: '50%', overflow: 'hidden',
                                            background: 'var(--bg-surface-hover)', border: '2px solid var(--bg-body)'
                                        }}>
                                            {m.profiles?.avatar_url ? (
                                                <OptimizedImage src={m.profiles.avatar_url} width="100%" height="100%" />
                                            ) : (
                                                <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                    <User size={14} color="var(--text-tertiary)" />
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                    {members.length > 5 && (
                                        <div style={{
                                            width: '36px', height: '36px', borderRadius: '50%',
                                            background: 'var(--bg-surface-hover)', display: 'flex',
                                            alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem',
                                            color: 'var(--text-tertiary)'
                                        }}>
                                            +{members.length - 5}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Leave Group */}
                        <div style={{ padding: '16px', borderTop: '1px solid var(--border-subtle)' }}>
                            <button onClick={leaveGroup} style={{
                                width: '100%', padding: '14px', borderRadius: '12px',
                                background: isDark ? 'rgba(239,68,68,0.1)' : 'rgba(239,68,68,0.08)',
                                border: 'none', color: 'var(--color-danger, #ef4444)',
                                cursor: 'pointer', fontSize: '0.95rem', fontWeight: 500,
                                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px'
                            }}>
                                <LogOut size={18} /> Leave Group
                            </button>
                        </div>

                        {/* Close Button */}
                        <button onClick={() => setShowGroupProfile(false)} style={{
                            position: 'absolute', top: '16px', right: '16px',
                            background: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)',
                            border: 'none', borderRadius: '50%', width: '32px', height: '32px',
                            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                            color: 'var(--text-secondary)'
                        }}>
                            <X size={18} />
                        </button>
                    </div>
                </div>
            )
            }

            {/* Full Avatar View Modal */}
            {
                showFullAvatar && (
                    <div
                        style={{
                            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.9)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000
                        }}
                        onClick={() => setShowFullAvatar(null)}
                    >
                        <div style={{ position: 'relative', maxWidth: '90vw', maxHeight: '90vh' }}>
                            <img
                                src={showFullAvatar}
                                alt="Full view"
                                style={{
                                    maxWidth: '90vw', maxHeight: '90vh',
                                    objectFit: 'contain', borderRadius: '8px'
                                }}
                            />
                            <button
                                onClick={() => setShowFullAvatar(null)}
                                style={{
                                    position: 'absolute', top: '-40px', right: '0',
                                    background: 'rgba(255,255,255,0.2)', border: 'none',
                                    borderRadius: '50%', width: '36px', height: '36px',
                                    cursor: 'pointer', display: 'flex', alignItems: 'center',
                                    justifyContent: 'center', color: 'white'
                                }}
                            >
                                <X size={20} />
                            </button>
                        </div>
                    </div>
                )
            }
        </div >
    );
};

export default GroupChat;

