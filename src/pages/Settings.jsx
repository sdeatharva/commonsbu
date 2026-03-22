import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { supabase } from '../lib/supabaseClient';
import { User, Key, LogOut, ChevronRight, Sun, Moon, Camera, Loader2, Trash2 } from 'lucide-react';
import { compressImage } from '../utils/imageUtils';
import OptimizedImage from '../components/Common/OptimizedImage';

const Settings = () => {
    const { user, logout, updateProfile, deleteAccount } = useAuth();
    const navigate = useNavigate();
    const { theme, toggleTheme } = useTheme();

    const [postCount, setPostCount] = useState(0);
    const [view, setView] = useState('main');
    const [loading, setLoading] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [deleteConfirmEmail, setDeleteConfirmEmail] = useState('');
    const [deleteError, setDeleteError] = useState('');
    const [deleting, setDeleting] = useState(false);

    const [editForm, setEditForm] = useState({
        course: user?.course || '',
        year: user?.year || '',
        phone: user?.phone || ''
    });

    const [avatarFile, setAvatarFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState(user?.avatar_url || null);

    useEffect(() => {
        if (user) {
            setEditForm({
                course: user.course || '',
                year: user.year || '',
                phone: user.phone || ''
            });
            setPreviewUrl(user.avatar_url || null);
        }
        fetchStats();
    }, [user]);

    const fetchStats = async () => {
        if (!user) return;
        try {
            const { count, error } = await supabase
                .from('confessions')
                .select('*', { count: 'exact', head: true })
                .eq('user_id', user.id);
            if (!error && count !== null) setPostCount(count);
        } catch (err) {
            console.error(err);
        }
    };

    const handleFileChange = async (e) => {
        const file = e.target.files[0];
        if (file) {
            try {
                const compressed = await compressImage(file, 800, 0.8);
                setAvatarFile(compressed);
                setPreviewUrl(URL.createObjectURL(compressed));
            } catch {
                setAvatarFile(file);
                setPreviewUrl(URL.createObjectURL(file));
            }
        }
    };

    // Delete old avatar from storage
    const deleteOldAvatar = async (oldUrl) => {
        if (!oldUrl || oldUrl.includes('blob:')) return;
        try {
            // Extract the path after /avatars/ bucket
            // URL: https://xxx.supabase.co/storage/v1/object/public/avatars/avatars/userid-timestamp.jpg
            const match = oldUrl.match(/\/avatars\/(.+?)(?:\?|$)/);
            if (match && match[1]) {
                const filePath = match[1];
                console.log('Attempting to delete:', filePath);
                const { error } = await supabase.storage.from('avatars').remove([filePath]);
                if (error) {
                    console.error('Delete error:', error);
                } else {
                    console.log('Delete request sent for:', filePath);
                }
            }
        } catch (err) {
            console.error('Failed to delete old avatar:', err);
        }
    };

    const uploadAvatar = async (file) => {
        // Delete old avatar first
        if (user?.avatar_url) {
            await deleteOldAvatar(user.avatar_url);
        }

        const fileExt = file.type?.split('/')[1] || 'jpg';
        const fileName = `${user.id}-${Date.now()}.${fileExt}`;
        const filePath = `avatars/${fileName}`;

        const { error } = await supabase.storage.from('avatars').upload(filePath, file, { upsert: true });
        if (error) throw error;

        const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(filePath);
        return publicUrl;
    };

    const handleUpdateDetails = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            let avatarUrl = user?.avatar_url;
            if (avatarFile) {
                avatarUrl = await uploadAvatar(avatarFile);
            }

            await updateProfile({
                ...editForm,
                avatar_url: avatarUrl
            });
            alert("Profile Updated");
            setView('main');
            setAvatarFile(null);
        } catch (error) {
            alert("Error updating profile: " + error.message);
        } finally {
            setLoading(false);
        }
    };

    const handlePasswordReset = () => {
        navigate('/reset-password');
    };

    const handleDeleteAccount = async () => {
        if (deleteConfirmEmail.toLowerCase() !== user?.email?.toLowerCase()) {
            setDeleteError('Email does not match');
            return;
        }

        setDeleting(true);
        setDeleteError('');
        try {
            // Delete avatar from storage first
            if (user?.avatar_url) {
                await deleteOldAvatar(user.avatar_url);
            }

            await deleteAccount();
            window.location.href = '/login';
        } catch (error) {
            setDeleteError(error.message || 'Failed to delete account');
            setDeleting(false);
        }
    };

    const MENU_ITEMS = [
        { icon: User, label: 'Personal Details', action: () => setView('details') },
    ];

    // Personal Details View
    if (view === 'details') {
        return (
            <div className="container" style={{ minHeight: '100vh', paddingBottom: '40px' }}>
                <header style={{ marginBottom: '32px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <button onClick={() => { setView('main'); setAvatarFile(null); setPreviewUrl(user?.avatar_url); }} style={{ background: 'none', border: 'none', color: 'var(--text-primary)' }}>
                        <ChevronRight size={24} style={{ transform: 'rotate(180deg)' }} />
                    </button>
                    <h1 className="title-display" style={{ margin: 0 }}>Personal Details</h1>
                </header>

                <div className="bento-card" style={{ padding: '24px' }}>
                    <form onSubmit={handleUpdateDetails} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

                        {/* Avatar Editable */}
                        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px' }}>
                            <div style={{ position: 'relative', width: '100px', height: '100px' }}>
                                <div style={{
                                    width: '100%', height: '100%', borderRadius: '50%', overflow: 'hidden',
                                    border: 'var(--border-subtle)', background: 'var(--bg-surface-hover)'
                                }}>
                                    {previewUrl ? (
                                        <OptimizedImage
                                            src={previewUrl}
                                            alt="Avatar"
                                            width="100%"
                                            height="100%"
                                            borderRadius="50%"
                                            allowZoom={true}
                                        />
                                    ) : (
                                        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-tertiary)' }}>
                                            <User size={40} />
                                        </div>
                                    )}
                                </div>
                                <label htmlFor="avatar-upload" style={{
                                    position: 'absolute', bottom: '0', right: '0',
                                    zIndex: 10, // Ensure it's above the image
                                    background: 'var(--color-primary)', color: 'var(--text-on-primary)',
                                    borderRadius: '50%', padding: '8px', cursor: 'pointer',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                                }}>
                                    <Camera size={16} />
                                    <input id="avatar-upload" type="file" accept="image/*" onChange={handleFileChange} style={{ display: 'none' }} />
                                </label>
                            </div>
                        </div>

                        {/* Read-Only Fields */}
                        <div style={{ display: 'grid', gap: '16px', paddingBottom: '16px', borderBottom: '1px solid var(--border-subtle)' }}>
                            <div>
                                <label className="section-label">Full Name</label>
                                <div style={{ color: 'var(--text-secondary)', padding: '10px 0' }}>{user?.full_name || 'N/A'}</div>
                            </div>
                            <div>
                                <label className="section-label">Email</label>
                                <div style={{ color: 'var(--text-secondary)', padding: '10px 0' }}>{user?.email || 'N/A'}</div>
                            </div>
                            <div>
                                <label className="section-label">Gender</label>
                                <div style={{ color: 'var(--text-secondary)', padding: '10px 0' }}>{user?.gender || 'N/A'}</div>
                            </div>
                        </div>

                        {/* Editable Fields */}
                        <div>
                            <label className="section-label">Phone</label>
                            <input
                                type="tel"
                                value={editForm.phone}
                                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                                style={inputStyle}
                                placeholder="10-digit phone number"
                            />
                        </div>

                        <div>
                            <label className="section-label">Course</label>
                            <select
                                required
                                value={editForm.course}
                                onChange={(e) => setEditForm({ ...editForm, course: e.target.value })}
                                style={inputStyle}
                            >
                                <option value="">Select course</option>
                                <option value="BTech">B.Tech</option>
                                <option value="BBA">BBA</option>
                                <option value="LLB">BA LLB</option>
                                <option value="BAJMC">BA JMC</option>
                                <option value="BCA">BCA</option>
                                <option value="BSc">B.Sc</option>
                                <option value="MBA">MBA</option>
                                <option value="MTech">M.Tech</option>
                                <option value="PhD">PhD</option>
                                <option value="Other">Other</option>
                            </select>
                        </div>

                        <div>
                            <label className="section-label">Year</label>
                            <select
                                required
                                value={editForm.year}
                                onChange={(e) => setEditForm({ ...editForm, year: e.target.value })}
                                style={inputStyle}
                            >
                                <option value="">Select year</option>
                                <option value="Freshman">1st Year</option>
                                <option value="Sophomore">2nd Year</option>
                                <option value="Junior">3rd Year</option>
                                <option value="Senior">4th Year</option>
                                <option value="PG1">PG 1st Year</option>
                                <option value="PG2">PG 2nd Year</option>
                            </select>
                        </div>

                        <button type="submit" className="btn-primary" style={{ marginTop: '12px' }} disabled={loading}>
                            {loading ? <Loader2 size={18} className="animate-spin" /> : 'Save Changes'}
                        </button>
                    </form>

                    {/* Security Section */}
                    <div style={{ marginTop: '32px', paddingTop: '24px', borderTop: '1px solid var(--border-subtle)' }}>
                        <label className="section-label" style={{ color: 'var(--text-primary)' }}>Security</label>
                        <button
                            onClick={handlePasswordReset}
                            className="btn-ghost"
                            style={{ width: '100%', justifyContent: 'center', marginTop: '12px', border: '1px solid var(--border-subtle)' }}
                        >
                            <Key size={16} style={{ marginRight: '8px' }} />
                            Change Password via Email
                        </button>
                    </div>

                    {/* Danger Zone */}
                    <div style={{ marginTop: '32px', paddingTop: '24px', borderTop: '1px solid rgba(239, 68, 68, 0.3)' }}>
                        <label className="section-label" style={{ color: 'var(--color-danger)' }}>Danger Zone</label>
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-tertiary)', marginBottom: '16px' }}>
                            Permanently delete your account and all associated data. This action cannot be undone.
                        </p>
                        <button
                            onClick={() => setShowDeleteModal(true)}
                            style={{
                                width: '100%',
                                padding: '12px',
                                background: 'rgba(239, 68, 68, 0.1)',
                                border: '1px solid rgba(239, 68, 68, 0.3)',
                                borderRadius: '8px',
                                color: 'var(--color-danger)',
                                cursor: 'pointer',
                                fontWeight: 600,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px'
                            }}
                        >
                            <Trash2 size={16} />
                            Delete Account
                        </button>
                    </div>
                </div>

                {/* Delete Confirmation Modal */}
                {showDeleteModal && (
                    <div style={{
                        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
                        background: 'rgba(0,0,0,0.7)', display: 'flex',
                        alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px'
                    }}>
                        <div className="bento-card" style={{ maxWidth: '400px', padding: '24px' }}>
                            <h3 style={{ color: 'var(--color-danger)', marginBottom: '16px' }}>Delete Account</h3>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '20px' }}>
                                This will permanently delete your account and all data including posts, rides, and profile. Type your email to confirm:
                            </p>
                            <input
                                type="email"
                                placeholder={user?.email}
                                value={deleteConfirmEmail}
                                onChange={(e) => setDeleteConfirmEmail(e.target.value)}
                                style={inputStyle}
                            />
                            {deleteError && (
                                <p style={{ color: 'var(--color-danger)', fontSize: '0.85rem', marginTop: '8px' }}>{deleteError}</p>
                            )}
                            <div style={{ display: 'flex', gap: '12px', marginTop: '20px' }}>
                                <button
                                    onClick={() => { setShowDeleteModal(false); setDeleteConfirmEmail(''); setDeleteError(''); }}
                                    className="btn-secondary"
                                    style={{ flex: 1 }}
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleDeleteAccount}
                                    disabled={deleting}
                                    style={{
                                        flex: 1, padding: '12px',
                                        background: 'var(--color-danger)', border: 'none',
                                        borderRadius: '8px', color: 'white', cursor: 'pointer',
                                        fontWeight: 600
                                    }}
                                >
                                    {deleting ? <Loader2 size={18} className="animate-spin" /> : 'Delete Forever'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    // Main Profile View
    return (
        <div className="container" style={{ paddingBottom: '100px' }}>
            <header style={{ marginBottom: '32px' }}>
                <h1 className="title-display">Settings</h1>
            </header>

            {/* Main Profile Card */}
            <div className="bento-card" style={{ display: 'flex', alignItems: 'center', gap: '20px', padding: '24px' }}>
                <div style={{
                    width: '80px', height: '80px',
                    background: 'var(--bg-surface-hover)', borderRadius: '50%',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: 'var(--text-secondary)', overflow: 'hidden',
                    border: '2px solid var(--border-subtle)'
                }}>
                    {user?.avatar_url ? (
                        <OptimizedImage
                            src={user.avatar_url}
                            alt={user.full_name}
                            width="100%"
                            height="100%"
                            borderRadius="50%" // Pass explicitly if needed, though container handles overflow
                            allowZoom={true}
                        />
                    ) : (
                        <User size={40} />
                    )}
                </div>
                <div>
                    <h2 style={{ fontSize: '1.4rem', marginBottom: '4px', color: 'var(--text-primary)' }}>
                        {user?.full_name || 'Student'}
                    </h2>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        {user?.course || 'Student'} • {user?.year || 'Freshman'}
                    </p>
                    <div style={{ marginTop: '8px' }}>
                        <span style={{
                            fontSize: '0.75rem',
                            background: 'var(--color-primary-dim)',
                            color: 'var(--color-primary)',
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontWeight: 600
                        }}>
                            Verified
                        </span>
                    </div>
                </div>
            </div>

            {/* Stats Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '24px' }}>
                <div className="bento-card" style={{ margin: 0, padding: '20px', textAlign: 'center' }}>
                    <div style={{ fontSize: '1.8rem', fontWeight: 600, color: 'var(--text-primary)' }}>{user?.xp || 0}</div>
                    <div style={{ color: 'var(--text-tertiary)', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>XP</div>
                </div>
                <div className="bento-card" style={{ margin: 0, padding: '20px', textAlign: 'center' }}>
                    <div style={{ fontSize: '1.8rem', fontWeight: 600, color: 'var(--text-primary)' }}>{postCount}</div>
                    <div style={{ color: 'var(--text-tertiary)', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Posts</div>
                </div>
            </div>

            {/* Menu List */}
            <span className="section-label">Account</span>
            <div className="bento-card" style={{ padding: 0, overflow: 'hidden' }}>
                {MENU_ITEMS.map((item) => (
                    <button
                        key={item.label}
                        onClick={item.action}
                        className="btn-ghost"
                        style={{
                            width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                            padding: '16px 20px', border: 'none', borderBottom: '1px solid var(--border-subtle)',
                            borderRadius: 0, textAlign: 'left', background: 'transparent', color: 'var(--text-primary)'
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <item.icon size={20} color="var(--text-secondary)" />
                            <span style={{ fontSize: '0.95rem' }}>{item.label}</span>
                        </div>
                        <ChevronRight size={16} color="var(--text-tertiary)" />
                    </button>
                ))}

                {/* Theme Toggle */}
                <button
                    onClick={toggleTheme}
                    className="btn-ghost"
                    style={{
                        width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        padding: '16px 20px', border: 'none', borderRadius: 0, textAlign: 'left',
                        background: 'transparent', color: 'var(--text-primary)'
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        {theme === 'dark' ? <Moon size={20} color="var(--text-secondary)" /> : <Sun size={20} color="var(--text-secondary)" />}
                        <span style={{ fontSize: '0.95rem' }}>Appearance</span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)' }}>
                        {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
                    </div>
                </button>
            </div>

            <button
                onClick={logout}
                className="btn-ghost"
                style={{
                    width: '100%', marginTop: '24px', color: 'var(--color-danger)',
                    borderColor: 'rgba(239, 68, 68, 0.2)', display: 'flex',
                    alignItems: 'center', justifyContent: 'center', gap: '8px'
                }}
            >
                <LogOut size={18} />
                Sign Out
            </button>
        </div>
    );
};

const inputStyle = {
    width: '100%',
    padding: '12px',
    borderRadius: '8px',
    background: 'var(--bg-body)',
    border: '1px solid var(--border-subtle)',
    color: 'var(--text-primary)',
    outline: 'none'
};

export default Settings;
