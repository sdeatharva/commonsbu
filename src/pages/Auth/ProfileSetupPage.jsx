import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabaseClient';
import { useNavigate } from 'react-router-dom';
import { User, Camera, ArrowRight, Loader2, Smartphone, Lock, ArrowLeft, CheckCircle, AtSign, X, Check } from 'lucide-react';
import { compressImage } from '../../utils/imageUtils';
import '../../styles/Auth.css';

// Username validation helper
const validateUsername = (username) => {
    if (!username) return { valid: false, error: '' };
    if (username.length < 3) return { valid: false, error: 'At least 3 characters' };
    if (username.length > 30) return { valid: false, error: 'Maximum 30 characters' };
    if (!/^[a-zA-Z0-9._]+$/.test(username)) return { valid: false, error: 'Only letters, numbers, . and _' };
    if (/\.\./.test(username)) return { valid: false, error: 'No consecutive periods' };
    if (username.startsWith('.') || username.endsWith('.')) return { valid: false, error: 'Cannot start or end with period' };
    return { valid: true, error: '' };
};

const ProfileSetupPage = () => {
    const { user, updateProfile, updatePassword, session } = useAuth();
    const navigate = useNavigate();

    const [step, setStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const [formData, setFormData] = useState({
        fullName: '',
        username: '',
        gender: '',
        course: '',
        customCourse: '', // For "Other" course option
        year: '',
        phone: '',
    });
    const [usernameStatus, setUsernameStatus] = useState({ checking: false, available: null, error: '' });
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [avatarFile, setAvatarFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState(null);

    // Redirect if profile exists
    useEffect(() => {
        if (user?.course && user?.year && user?.phone && user?.full_name) {
            navigate('/', { replace: true });
        }
    }, [user, navigate]);

    // Pre-fill from session (NO default name from email)
    useEffect(() => {
        if (session?.user) {
            const authUser = session.user;
            // Only use name from OAuth (Google/etc), NOT from email
            const oauthName = authUser.user_metadata?.full_name || authUser.user_metadata?.name || '';

            // Only set if it's a real OAuth name (not email-derived)
            if (oauthName && !oauthName.includes('@')) {
                setFormData(prev => ({ ...prev, fullName: prev.fullName || oauthName }));
            }

            if (authUser.user_metadata?.avatar_url && !previewUrl) {
                setPreviewUrl(authUser.user_metadata.avatar_url);
            }
        }
    }, [session]);

    // Debounced username check
    const checkUsernameAvailability = useCallback(async (username) => {
        const validation = validateUsername(username);
        if (!validation.valid) {
            setUsernameStatus({ checking: false, available: false, error: validation.error });
            return;
        }

        setUsernameStatus({ checking: true, available: null, error: '' });
        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('username')
                .ilike('username', username)
                .maybeSingle();

            if (error) throw error;
            setUsernameStatus({
                checking: false,
                available: !data,
                error: data ? 'Username taken' : ''
            });
        } catch {
            setUsernameStatus({ checking: false, available: null, error: 'Check failed' });
        }
    }, []);

    // Debounce username checking
    useEffect(() => {
        if (!formData.username) {
            setUsernameStatus({ checking: false, available: null, error: '' });
            return;
        }
        const timer = setTimeout(() => checkUsernameAvailability(formData.username), 500);
        return () => clearTimeout(timer);
    }, [formData.username, checkUsernameAvailability]);

    const handleNext = (e) => {
        if (e) e.preventDefault();

        // Step 1 validations
        if (step === 1) {
            // Validate avatar is uploaded
            if (!previewUrl && !avatarFile) {
                setError('Please upload a profile picture');
                return;
            }
            // Validate full name
            if (!formData.fullName.trim()) {
                setError('Please enter your full name');
                return;
            }
            // Validate username
            if (!usernameStatus.available || usernameStatus.checking) {
                setError('Please choose a valid available username');
                return;
            }
            // Validate gender
            if (!formData.gender) {
                setError('Please select your gender');
                return;
            }
        }

        // Step 2 validations
        if (step === 2) {
            // Validate custom course if "Other" is selected
            if (formData.course === 'Other' && !formData.customCourse.trim()) {
                setError('Please enter your course name');
                return;
            }
        }

        setStep(prev => prev + 1);
        setError('');
    };

    const handleBack = () => {
        setStep(prev => prev - 1);
        setError('');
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

    const uploadAvatar = async (file, userId) => {
        const fileExt = file.type?.split('/')[1] || 'jpg';
        const fileName = `${userId}-${Date.now()}.${fileExt}`;
        const filePath = `avatars/${fileName}`;

        const { error } = await supabase.storage.from('avatars').upload(filePath, file, { upsert: true });
        if (error) throw error;

        const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(filePath);
        return publicUrl;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (password !== confirmPassword) {
            setError('Passwords do not match');
            return;
        }

        if (password.length < 6) {
            setError('Password must be at least 6 characters');
            return;
        }

        if (formData.phone.length !== 10) {
            setError('Enter a valid 10-digit phone number');
            return;
        }

        setLoading(true);
        try {
            const userId = user?.id || session?.user?.id;
            if (!userId) throw new Error("Please login again");

            let avatarUrl = previewUrl;
            if (avatarFile) {
                avatarUrl = await uploadAvatar(avatarFile, userId);
            }

            await updateProfile({
                full_name: formData.fullName.trim(),
                username: formData.username.toLowerCase().trim(),
                gender: formData.gender,
                course: formData.course === 'Other' ? formData.customCourse.trim() : formData.course,
                year: formData.year,
                phone: formData.phone,
                avatar_url: avatarUrl && !avatarUrl.startsWith('blob:') ? avatarUrl : null,
                is_verified: true,
            });

            await updatePassword(password);
            navigate('/', { replace: true });
        } catch (err) {
            setError(err.message || 'Setup failed');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-container">
            <div className="auth-card">
                <div className="bento-card" style={{ padding: '24px' }}>

                    {/* Progress */}
                    <div style={{ display: 'flex', gap: '6px', marginBottom: '20px' }}>
                        {[1, 2, 3].map(i => (
                            <div key={i} style={{
                                flex: 1, height: '3px', borderRadius: '2px',
                                background: step >= i ? 'var(--color-primary)' : 'var(--bg-surface-hover)'
                            }} />
                        ))}
                    </div>

                    {/* Step 1: Basic Info */}
                    {step === 1 && (
                        <>
                            <h2 style={{ fontSize: '1.25rem', marginBottom: '4px' }}>About You</h2>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '20px' }}>
                                Basic details
                            </p>

                            <form onSubmit={handleNext}>
                                {/* Avatar */}
                                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '20px' }}>
                                    <div style={{ position: 'relative', width: '80px', height: '80px' }}>
                                        <div style={{
                                            width: '100%', height: '100%', borderRadius: '50%', overflow: 'hidden',
                                            border: 'var(--border-subtle)', background: 'var(--bg-surface-hover)'
                                        }}>
                                            {previewUrl ? (
                                                <img src={previewUrl} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                            ) : (
                                                <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-tertiary)' }}>
                                                    <User size={32} />
                                                </div>
                                            )}
                                        </div>
                                        <label htmlFor="avatar-upload" style={{
                                            position: 'absolute', bottom: '-4px', right: '-4px',
                                            background: 'var(--color-primary)', color: 'var(--text-on-primary)',
                                            borderRadius: '50%', padding: '6px', cursor: 'pointer',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center'
                                        }}>
                                            <Camera size={14} />
                                            <input id="avatar-upload" type="file" accept="image/*" onChange={handleFileChange} style={{ display: 'none' }} />
                                        </label>
                                    </div>
                                </div>

                                <div className="input-group">
                                    <input
                                        type="text"
                                        placeholder="Full name"
                                        value={formData.fullName}
                                        onChange={(e) => setFormData(prev => ({ ...prev, fullName: e.target.value }))}
                                        className="auth-input"
                                        required
                                    />
                                </div>

                                {/* Username Field */}
                                <div className="input-group" style={{ position: 'relative' }}>
                                    <AtSign size={16} style={{ position: 'absolute', top: '50%', left: '12px', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
                                    <input
                                        type="text"
                                        placeholder="Choose a username"
                                        value={formData.username}
                                        onChange={(e) => setFormData(prev => ({ ...prev, username: e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, '') }))}
                                        className="auth-input"
                                        style={{ paddingLeft: '38px', paddingRight: '38px' }}
                                        required
                                    />
                                    {formData.username && (
                                        <div style={{ position: 'absolute', top: '50%', right: '12px', transform: 'translateY(-50%)' }}>
                                            {usernameStatus.checking ? (
                                                <Loader2 size={16} className="animate-spin" style={{ color: 'var(--text-tertiary)' }} />
                                            ) : usernameStatus.available ? (
                                                <Check size={16} style={{ color: 'var(--color-success, #22c55e)' }} />
                                            ) : usernameStatus.error ? (
                                                <X size={16} style={{ color: 'var(--color-danger)' }} />
                                            ) : null}
                                        </div>
                                    )}
                                </div>
                                {usernameStatus.error && (
                                    <p style={{ fontSize: '0.75rem', color: 'var(--color-danger)', marginTop: '-8px', marginBottom: '8px' }}>
                                        {usernameStatus.error}
                                    </p>
                                )}

                                <div className="input-group">
                                    <select
                                        value={formData.gender}
                                        onChange={(e) => setFormData(prev => ({ ...prev, gender: e.target.value }))}
                                        className="auth-input"
                                        required
                                        style={{ color: formData.gender ? 'var(--text-primary)' : 'var(--text-tertiary)' }}
                                    >
                                        <option value="">Select gender</option>
                                        <option value="Male">Male</option>
                                        <option value="Female">Female</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>

                                <button type="submit" className="btn-primary" style={{ width: '100%' }}>
                                    Next <ArrowRight size={16} />
                                </button>
                            </form>
                        </>
                    )}

                    {/* Step 2: Academic */}
                    {step === 2 && (
                        <>
                            <h2 style={{ fontSize: '1.25rem', marginBottom: '4px' }}>Academics</h2>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '20px' }}>
                                Course details
                            </p>

                            <form onSubmit={handleNext}>
                                <div className="input-group">
                                    <select
                                        value={formData.course}
                                        onChange={(e) => setFormData(prev => ({ ...prev, course: e.target.value, customCourse: '' }))}
                                        className="auth-input"
                                        required
                                        style={{ color: formData.course ? 'var(--text-primary)' : 'var(--text-tertiary)' }}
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

                                {/* Custom course input for "Other" */}
                                {formData.course === 'Other' && (
                                    <div className="input-group">
                                        <input
                                            type="text"
                                            placeholder="Enter your course name"
                                            value={formData.customCourse}
                                            onChange={(e) => setFormData(prev => ({ ...prev, customCourse: e.target.value }))}
                                            className="auth-input"
                                            required
                                        />
                                    </div>
                                )}

                                <div className="input-group">
                                    <select
                                        value={formData.year}
                                        onChange={(e) => setFormData(prev => ({ ...prev, year: e.target.value }))}
                                        className="auth-input"
                                        required
                                        style={{ color: formData.year ? 'var(--text-primary)' : 'var(--text-tertiary)' }}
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

                                <div style={{ display: 'flex', gap: '10px' }}>
                                    <button type="button" onClick={handleBack} className="btn-secondary">
                                        <ArrowLeft size={16} />
                                    </button>
                                    <button type="submit" className="btn-primary" style={{ flex: 1 }}>
                                        Next <ArrowRight size={16} />
                                    </button>
                                </div>
                            </form>
                        </>
                    )}

                    {/* Step 3: Security */}
                    {step === 3 && (
                        <>
                            <h2 style={{ fontSize: '1.25rem', marginBottom: '4px' }}>Security</h2>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '20px' }}>
                                Contact & password
                            </p>

                            {error && (
                                <div style={{
                                    background: 'rgba(239, 68, 68, 0.1)',
                                    color: 'var(--color-danger)',
                                    padding: '10px 12px',
                                    borderRadius: '8px',
                                    marginBottom: '16px',
                                    fontSize: '0.85rem'
                                }}>
                                    {error}
                                </div>
                            )}

                            <form onSubmit={handleSubmit}>
                                <div className="input-group">
                                    <Smartphone size={16} style={{ position: 'absolute', top: '50%', left: '12px', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
                                    <input
                                        type="tel"
                                        placeholder="Phone number (10 digits)"
                                        value={formData.phone}
                                        onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))}
                                        className="auth-input"
                                        style={{ paddingLeft: '38px' }}
                                        required
                                    />
                                </div>

                                <div className="input-group">
                                    <Lock size={16} style={{ position: 'absolute', top: '50%', left: '12px', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
                                    <input
                                        type="password"
                                        placeholder="Password (min 6 chars)"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className="auth-input"
                                        style={{ paddingLeft: '38px' }}
                                        required
                                        minLength={6}
                                    />
                                </div>

                                <div className="input-group">
                                    <Lock size={16} style={{ position: 'absolute', top: '50%', left: '12px', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
                                    <input
                                        type="password"
                                        placeholder="Confirm password"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        className="auth-input"
                                        style={{ paddingLeft: '38px' }}
                                        required
                                    />
                                </div>

                                <div style={{ display: 'flex', gap: '10px' }}>
                                    <button type="button" onClick={handleBack} className="btn-secondary">
                                        <ArrowLeft size={16} />
                                    </button>
                                    <button type="submit" className="btn-primary" disabled={loading} style={{ flex: 1 }}>
                                        {loading ? <Loader2 size={18} className="animate-spin" /> : <>Done <CheckCircle size={16} /></>}
                                    </button>
                                </div>
                            </form>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ProfileSetupPage;
