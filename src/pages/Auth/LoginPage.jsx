import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowRight, Loader2, Mail, Lock, KeyRound, ArrowLeft, Shield } from 'lucide-react';
import '../../styles/Auth.css';

const LoginPage = () => {
    const { login, loginWithMicrosoft, verifyOtp, checkUserExists, sendSignupOtp } = useAuth();
    const { theme } = useTheme();
    const navigate = useNavigate();
    const location = useLocation();

    const [step, setStep] = useState('email');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [otp, setOtp] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const from = location.state?.from?.pathname || '/';

    // Handlers
    const handleMicrosoftLogin = async () => {
        setLoading(true);
        setError('');
        await loginWithMicrosoft();
    };

    const handleEmailSubmit = async (e) => {
        e.preventDefault();
        setError('');
        const trimmedEmail = email.trim().toLowerCase();

        if (!trimmedEmail.endsWith('@bennett.edu.in')) {
            setError('Only @bennett.edu.in emails are allowed');
            return;
        }

        setLoading(true);
        try {
            const { exists } = await checkUserExists(trimmedEmail);
            if (exists) {
                setStep('password');
            } else {
                await sendSignupOtp(trimmedEmail);
                setStep('otp');
            }
        } catch (err) {
            setError(err.message || 'Something went wrong');
        } finally {
            setLoading(false);
        }
    };

    const handlePasswordSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            await login({ email: email.trim().toLowerCase(), password });
            navigate(from, { replace: true });
        } catch (err) {
            setError(err.message?.includes('Invalid login') ? 'Incorrect password' : err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleOtpSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            const result = await verifyOtp({
                email: email.trim().toLowerCase(),
                token: otp,
                type: 'email'
            });
            if (result?.session) {
                navigate('/profile-setup', { replace: true });
            }
        } catch {
            try {
                const result = await verifyOtp({
                    email: email.trim().toLowerCase(),
                    token: otp,
                    type: 'signup'
                });
                if (result?.session) {
                    navigate('/profile-setup', { replace: true });
                }
            } catch {
                setError('Invalid code. Please check and try again.');
            }
        } finally {
            setLoading(false);
        }
    };

    const handleResendOtp = async () => {
        setError('');
        setLoading(true);
        try {
            await sendSignupOtp(email.trim().toLowerCase());
        } catch {
            setError('Failed to resend code');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-container">
            <div className="auth-card">
                <div className="bento-card">

                    {/* Header with Logo */}
                    <div style={{ textAlign: 'center', marginBottom: '28px' }}>
                        <img
                            src={theme === 'dark' ? '/black_bg.webp' : '/white_bg.webp'}
                            alt="Commons"
                            style={{ height: '120px', maxWidth: '100%', marginBottom: '16px', objectFit: 'contain' }}
                        />
                        <p style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem' }}>Your University, Connected</p>
                    </div>

                    {/* Error Message */}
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

                    {/* Step: Email */}
                    {step === 'email' && (
                        <>
                            <h2 style={{ fontSize: '1.1rem', marginBottom: '20px', color: 'var(--text-primary)' }}>Sign in to continue</h2>

                            <button onClick={handleMicrosoftLogin} className="microsoft-btn" disabled={loading}>
                                <span className="recommended-tag">Recommended</span>
                                <svg width="18" height="18" viewBox="0 0 23 23">
                                    <path fill="#f35325" d="M1 1h10v10H1z" />
                                    <path fill="#81bc06" d="M12 1h10v10H12z" />
                                    <path fill="#05a6f0" d="M1 12h10v10H1z" />
                                    <path fill="#ffba08" d="M12 12h10v10H12z" />
                                </svg>
                                Continue with Microsoft
                            </button>

                            <div className="divider">
                                <span className="divider-line"></span>
                                <span>or use email</span>
                                <span className="divider-line"></span>
                            </div>

                            <form onSubmit={handleEmailSubmit}>
                                <div className="input-group">
                                    <Mail size={16} style={{ position: 'absolute', top: '50%', left: '12px', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
                                    <input
                                        type="email"
                                        placeholder="University email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        className="auth-input"
                                        style={{ paddingLeft: '38px' }}
                                        required
                                    />
                                </div>
                                <button type="submit" className="btn-primary" disabled={loading} style={{ width: '100%' }}>
                                    {loading ? <Loader2 size={18} className="animate-spin" /> : <>Continue <ArrowRight size={16} /></>}
                                </button>
                            </form>

                            {/* Footer */}
                            <div style={{ marginTop: '28px', paddingTop: '20px', borderTop: '1px solid var(--border-subtle)', textAlign: 'center' }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', color: 'var(--text-tertiary)', fontSize: '0.8rem' }}>
                                    <Shield size={14} />
                                    <span>Secure authentication</span>
                                </div>
                            </div>
                        </>
                    )}

                    {/* Step: Password */}
                    {step === 'password' && (
                        <>
                            <h2 style={{ fontSize: '1.1rem', marginBottom: '8px', color: 'var(--text-primary)' }}>Welcome back</h2>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '24px', wordBreak: 'break-all' }}>
                                {email}
                            </p>

                            <form onSubmit={handlePasswordSubmit}>
                                <div className="input-group">
                                    <Lock size={16} style={{ position: 'absolute', top: '50%', left: '12px', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
                                    <input
                                        type="password"
                                        placeholder="Password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className="auth-input"
                                        style={{ paddingLeft: '38px' }}
                                        required
                                    />
                                </div>

                                <div style={{ marginBottom: '20px', textAlign: 'right' }}>
                                    <button
                                        type="button"
                                        onClick={() => navigate('/reset-password')}
                                        style={{ background: 'none', border: 'none', color: 'var(--color-primary)', fontSize: '0.8rem', cursor: 'pointer' }}
                                    >
                                        Forgot password?
                                    </button>
                                </div>

                                <div style={{ display: 'flex', gap: '10px' }}>
                                    <button type="button" onClick={() => { setStep('email'); setPassword(''); setError(''); }} className="btn-secondary">
                                        <ArrowLeft size={16} />
                                    </button>
                                    <button type="submit" className="btn-primary" disabled={loading} style={{ flex: 1 }}>
                                        {loading ? <Loader2 size={18} className="animate-spin" /> : 'Sign in'}
                                    </button>
                                </div>
                            </form>

                            {/* Footer */}
                            <div style={{ marginTop: '28px', paddingTop: '20px', borderTop: '1px solid var(--border-subtle)', textAlign: 'center' }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', color: 'var(--text-tertiary)', fontSize: '0.8rem' }}>
                                    <Shield size={14} />
                                    <span>Secure authentication</span>
                                </div>
                            </div>
                        </>
                    )}

                    {/* Step: OTP */}
                    {step === 'otp' && (
                        <>
                            <h2 style={{ fontSize: '1.1rem', marginBottom: '8px', color: 'var(--text-primary)' }}>Verify your email</h2>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '24px' }}>
                                Enter the code sent to<br />
                                <strong style={{ color: 'var(--text-primary)' }}>{email}</strong>
                            </p>

                            <form onSubmit={handleOtpSubmit}>
                                <div className="input-group">
                                    <KeyRound size={16} style={{ position: 'absolute', top: '50%', left: '12px', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
                                    <input
                                        type="text"
                                        placeholder="Enter code"
                                        value={otp}
                                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                                        className="auth-input"
                                        style={{ paddingLeft: '38px', letterSpacing: '2px' }}
                                        maxLength={8}
                                        required
                                    />
                                </div>

                                <div style={{ display: 'flex', gap: '10px' }}>
                                    <button type="button" onClick={() => { setStep('email'); setOtp(''); setError(''); }} className="btn-secondary">
                                        <ArrowLeft size={16} />
                                    </button>
                                    <button type="submit" className="btn-primary" disabled={loading || otp.length < 6} style={{ flex: 1 }}>
                                        {loading ? <Loader2 size={18} className="animate-spin" /> : 'Verify'}
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    onClick={handleResendOtp}
                                    disabled={loading}
                                    style={{
                                        background: 'none', border: 'none', color: 'var(--text-secondary)',
                                        fontSize: '0.8rem', cursor: 'pointer', marginTop: '20px', width: '100%'
                                    }}
                                >
                                    Didn't receive it? <span style={{ color: 'var(--color-primary)' }}>Resend</span>
                                </button>
                            </form>

                            {/* Footer */}
                            <div style={{ marginTop: '28px', paddingTop: '20px', borderTop: '1px solid var(--border-subtle)', textAlign: 'center' }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', color: 'var(--text-tertiary)', fontSize: '0.8rem' }}>
                                    <Shield size={14} />
                                    <span>Secure authentication</span>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default LoginPage;
