import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { X, Search, Users, Check, Loader2, User } from 'lucide-react';
import OptimizedImage from './Common/OptimizedImage';

const CreateGroupModal = ({ isOpen, onClose, onGroupCreated }) => {
    const { user } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [groupName, setGroupName] = useState('');
    const [description, setDescription] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [selectedMembers, setSelectedMembers] = useState([]);
    const [searching, setSearching] = useState(false);
    const [creating, setCreating] = useState(false);
    const [error, setError] = useState('');

    // Reset on open
    useEffect(() => {
        if (isOpen) {
            setGroupName('');
            setDescription('');
            setSearchQuery('');
            setSearchResults([]);
            setSelectedMembers([]);
            setError('');
        }
    }, [isOpen]);

    // Search users
    useEffect(() => {
        const searchUsers = async () => {
            if (!searchQuery.trim() || searchQuery.length < 2) {
                setSearchResults([]);
                return;
            }

            setSearching(true);
            try {
                const { data, error: searchError } = await supabase
                    .from('profiles')
                    .select('id, full_name, username, avatar_url')
                    .neq('id', user?.id)
                    .or(`full_name.ilike.%${searchQuery}%,username.ilike.%${searchQuery}%`)
                    .limit(10);

                if (searchError) throw searchError;
                // Filter out already selected members
                const filtered = (data || []).filter(
                    u => !selectedMembers.some(m => m.id === u.id)
                );
                setSearchResults(filtered);
            } catch (err) {
                console.error('Search error:', err);
            } finally {
                setSearching(false);
            }
        };

        const debounce = setTimeout(searchUsers, 300);
        return () => clearTimeout(debounce);
    }, [searchQuery, user?.id, selectedMembers]);

    const addMember = (member) => {
        setSelectedMembers(prev => [...prev, member]);
        setSearchQuery('');
        setSearchResults([]);
    };

    const removeMember = (memberId) => {
        setSelectedMembers(prev => prev.filter(m => m.id !== memberId));
    };

    const createGroup = async () => {
        if (!groupName.trim()) {
            setError('Group name is required');
            return;
        }

        if (groupName.trim().length < 2) {
            setError('Group name must be at least 2 characters');
            return;
        }

        setCreating(true);
        setError('');

        try {
            // Create the group
            const { data: groupData, error: groupError } = await supabase
                .from('chat_groups')
                .insert({
                    name: groupName.trim(),
                    description: description.trim() || null,
                    created_by: user.id
                })
                .select()
                .single();

            if (groupError) throw groupError;

            // Add creator as admin
            const membersToInsert = [
                { group_id: groupData.id, user_id: user.id, role: 'admin' },
                ...selectedMembers.map(m => ({
                    group_id: groupData.id,
                    user_id: m.id,
                    role: 'member'
                }))
            ];

            const { error: membersError } = await supabase
                .from('group_members')
                .insert(membersToInsert);

            if (membersError) throw membersError;

            onGroupCreated?.(groupData);
            onClose();
        } catch (err) {
            console.error('Error creating group:', err);
            setError(err.message || 'Failed to create group');
        } finally {
            setCreating(false);
        }
    };

    if (!isOpen) return null;

    const glassCard = {
        background: isDark ? 'rgba(30,30,35,0.98)' : 'rgba(255,255,255,0.98)',
        backdropFilter: 'blur(20px)',
        border: isDark ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(0,0,0,0.1)',
        borderRadius: '20px',
    };

    return (
        <div style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '20px'
        }} onClick={onClose}>
            <div style={{
                ...glassCard,
                width: '100%',
                maxWidth: '450px',
                maxHeight: '85vh',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column'
            }} onClick={e => e.stopPropagation()}>
                {/* Header */}
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '20px',
                    borderBottom: '1px solid var(--border-subtle)'
                }}>
                    <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--text-primary)' }}>
                        Create Group
                    </h2>
                    <button onClick={onClose} style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-secondary)',
                        cursor: 'pointer',
                        padding: '8px'
                    }}>
                        <X size={22} />
                    </button>
                </div>

                {/* Content */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '20px' }}>
                    {/* Group Name */}
                    <div style={{ marginBottom: '20px' }}>
                        <label style={{
                            display: 'block',
                            marginBottom: '8px',
                            fontSize: '0.9rem',
                            color: 'var(--text-secondary)'
                        }}>
                            Group Name *
                        </label>
                        <input
                            type="text"
                            value={groupName}
                            onChange={e => setGroupName(e.target.value.slice(0, 50))}
                            placeholder="e.g., Badminton Squad"
                            style={{
                                width: '100%',
                                padding: '14px 16px',
                                borderRadius: '12px',
                                border: '1px solid var(--border-subtle)',
                                background: 'var(--bg-surface)',
                                color: 'var(--text-primary)',
                                fontSize: '1rem',
                                outline: 'none'
                            }}
                            maxLength={50}
                        />
                    </div>

                    {/* Description */}
                    <div style={{ marginBottom: '20px' }}>
                        <label style={{
                            display: 'block',
                            marginBottom: '8px',
                            fontSize: '0.9rem',
                            color: 'var(--text-secondary)'
                        }}>
                            Description (optional)
                        </label>
                        <textarea
                            value={description}
                            onChange={e => setDescription(e.target.value.slice(0, 200))}
                            placeholder="What's this group about?"
                            rows={2}
                            style={{
                                width: '100%',
                                padding: '14px 16px',
                                borderRadius: '12px',
                                border: '1px solid var(--border-subtle)',
                                background: 'var(--bg-surface)',
                                color: 'var(--text-primary)',
                                fontSize: '0.95rem',
                                outline: 'none',
                                resize: 'none'
                            }}
                            maxLength={200}
                        />
                    </div>

                    {/* Add Members */}
                    <div style={{ marginBottom: '20px' }}>
                        <label style={{
                            display: 'block',
                            marginBottom: '8px',
                            fontSize: '0.9rem',
                            color: 'var(--text-secondary)'
                        }}>
                            Add Members
                        </label>
                        <div style={{ position: 'relative' }}>
                            <Search size={18} style={{
                                position: 'absolute',
                                left: '14px',
                                top: '50%',
                                transform: 'translateY(-50%)',
                                color: 'var(--text-tertiary)'
                            }} />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                placeholder="Search users..."
                                style={{
                                    width: '100%',
                                    padding: '14px 16px 14px 44px',
                                    borderRadius: '12px',
                                    border: '1px solid var(--border-subtle)',
                                    background: 'var(--bg-surface)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.95rem',
                                    outline: 'none'
                                }}
                            />
                            {searching && (
                                <Loader2 size={18} className="animate-spin" style={{
                                    position: 'absolute',
                                    right: '14px',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    color: 'var(--text-tertiary)'
                                }} />
                            )}
                        </div>

                        {/* Search Results */}
                        {searchResults.length > 0 && (
                            <div style={{
                                marginTop: '8px',
                                background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)',
                                borderRadius: '12px',
                                border: '1px solid var(--border-subtle)',
                                maxHeight: '150px',
                                overflowY: 'auto'
                            }}>
                                {searchResults.map(result => (
                                    <div
                                        key={result.id}
                                        onClick={() => addMember(result)}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '12px',
                                            padding: '10px 14px',
                                            cursor: 'pointer',
                                            borderBottom: '1px solid var(--border-subtle)'
                                        }}
                                    >
                                        {result.avatar_url ? (
                                            <OptimizedImage
                                                src={result.avatar_url}
                                                alt={result.full_name}
                                                width="36px"
                                                height="36px"
                                                style={{ borderRadius: '50%' }}
                                            />
                                        ) : (
                                            <div style={{
                                                width: '36px', height: '36px', borderRadius: '50%',
                                                background: 'var(--bg-surface-hover)',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center'
                                            }}>
                                                <User size={18} color="var(--text-tertiary)" />
                                            </div>
                                        )}
                                        <div>
                                            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                                                {result.full_name}
                                            </p>
                                            <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
                                                @{result.username}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Selected Members */}
                    {selectedMembers.length > 0 && (
                        <div style={{ marginBottom: '20px' }}>
                            <label style={{
                                display: 'block',
                                marginBottom: '8px',
                                fontSize: '0.9rem',
                                color: 'var(--text-secondary)'
                            }}>
                                Selected ({selectedMembers.length})
                            </label>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                {selectedMembers.map(member => (
                                    <div key={member.id} style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '8px',
                                        padding: '6px 10px 6px 6px',
                                        background: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)',
                                        borderRadius: '20px'
                                    }}>
                                        {member.avatar_url ? (
                                            <OptimizedImage
                                                src={member.avatar_url}
                                                alt={member.full_name}
                                                width="24px"
                                                height="24px"
                                                style={{ borderRadius: '50%' }}
                                            />
                                        ) : (
                                            <div style={{
                                                width: '24px', height: '24px', borderRadius: '50%',
                                                background: 'var(--bg-surface-hover)',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center'
                                            }}>
                                                <User size={12} color="var(--text-tertiary)" />
                                            </div>
                                        )}
                                        <span style={{ fontSize: '0.85rem', color: 'var(--text-primary)' }}>
                                            {member.full_name}
                                        </span>
                                        <button onClick={() => removeMember(member.id)} style={{
                                            background: 'none',
                                            border: 'none',
                                            color: 'var(--text-tertiary)',
                                            cursor: 'pointer',
                                            padding: '2px',
                                            display: 'flex'
                                        }}>
                                            <X size={14} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Error */}
                    {error && (
                        <div style={{
                            padding: '12px 16px',
                            background: 'rgba(239, 68, 68, 0.1)',
                            borderRadius: '12px',
                            color: 'var(--color-danger, #ef4444)',
                            fontSize: '0.9rem',
                            marginBottom: '20px'
                        }}>
                            {error}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div style={{
                    padding: '20px',
                    borderTop: '1px solid var(--border-subtle)',
                    display: 'flex',
                    gap: '12px'
                }}>
                    <button onClick={onClose} style={{
                        flex: 1,
                        padding: '14px',
                        borderRadius: '12px',
                        border: '1px solid var(--border-subtle)',
                        background: 'transparent',
                        color: 'var(--text-secondary)',
                        fontSize: '1rem',
                        cursor: 'pointer'
                    }}>
                        Cancel
                    </button>
                    <button
                        onClick={createGroup}
                        disabled={!groupName.trim() || creating}
                        style={{
                            flex: 1,
                            padding: '14px',
                            borderRadius: '12px',
                            border: 'none',
                            background: 'var(--color-primary)',
                            color: 'white',
                            fontSize: '1rem',
                            cursor: 'pointer',
                            opacity: !groupName.trim() || creating ? 0.5 : 1,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px'
                        }}
                    >
                        {creating ? (
                            <>
                                <Loader2 size={18} className="animate-spin" />
                                Creating...
                            </>
                        ) : (
                            <>
                                <Users size={18} />
                                Create Group
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default CreateGroupModal;
