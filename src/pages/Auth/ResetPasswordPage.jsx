import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabaseClient';
import { useAuth } from '../../context/AuthContext';
import { Mail, KeyRound, Lock, ArrowRight, Loader2, ArrowLeft, CheckCircle } from 'lucide-react';
import '../../styles/Auth.css';

const ResetPasswordPage = () => {
    const { updatePassword } = useAuth();
    const navigate = useNavigate();

    const [step, setStep] = useState('email');
    const [email, setEmail] = useState('');
    const [otp, setOtp] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleEmailSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!email.endsWith('@bennett.edu.in')) {
            setError('Only @bennett.edu.in emails are allowed');
            return;
        }

        setLoading(true);
        try {
            const { error } = await supabase.auth.resetPasswordForEmail(email);
            if (error) throw error;
            setStep('otp');
        } catch (err) {
            setError(err.message || 'Failed to send code');
        } finally {
            setLoading(false);
        }
    };

    const handleOtpSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            const { data, error } = await supabase.auth.verifyOtp({
                email,
                token: otp,
                type: 'recovery'
            });
            if (error) throw error;
            if (data?.session) {
                setStep('password');
            }
        } catch {
            setError('Invalid or expired code');
        } finally {
            setLoading(false);
        }
    };

    const handlePasswordSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (newPassword !== confirmPassword) {
            setError('Passwords do not match');
            return;
        }

        if (newPassword.length < 6) {
            setError('Password must be at least 6 characters');
            return;
        }

        setLoading(true);
        try {
            await updatePassword(newPassword);
            setStep('success');
        } catch (err) {
            setError(err.message || 'Failed to update password');
        } finally {
            setLoading(false);
        }
    };

    const handleResendOtp = async () => {
        setError('');
        setLoading(true);
        try {
            await supabase.auth.resetPasswordForEmail(email);
        } catch {
            setError('Failed to resend code');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-container">
            <div className="auth-card">
                <div className="bento-card" style={{ padding: '24px' }}>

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
                            <h2 style={{ fontSize: '1.25rem', marginBottom: '4px' }}>Reset Password</h2>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '20px' }}>
                                Enter your email to get a verification code
                            </p>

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

                                <div style={{ display: 'flex', gap: '10px' }}>
                                    <button type="button" onClick={() => navigate('/login')} className="btn-secondary">
                                        <ArrowLeft size={16} />
                                    </button>
                                    <button type="submit" className="btn-primary" disabled={loading} style={{ flex: 1 }}>
                                        {loading ? <Loader2 size={18} className="animate-spin" /> : <>Send Code <ArrowRight size={16} /></>}
                                    </button>
                                </div>
                            </form>
                        </>
                    )}

                    {/* Step: OTP */}
                    {step === 'otp' && (
                        <>
                            <h2 style={{ fontSize: '1.25rem', marginBottom: '4px' }}>Enter Code</h2>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '20px' }}>
                                Check {email} for the code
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
                                    <button type="button" onClick={() => setStep('email')} className="btn-secondary">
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
                                        background: 'none',
                                        border: 'none',
                                        color: 'var(--text-secondary)',
                                        fontSize: '0.8rem',
                                        cursor: 'pointer',
                                        marginTop: '16px',
                                        width: '100%'
                                    }}
                                >
                                    Didn't receive it? <span style={{ color: 'var(--color-primary)' }}>Resend</span>
                                </button>
                            </form>
                        </>
                    )}

                    {/* Step: New Password */}
                    {step === 'password' && (
                        <>
                            <h2 style={{ fontSize: '1.25rem', marginBottom: '4px' }}>New Password</h2>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '20px' }}>
                                Choose a strong password
                            </p>

                            <form onSubmit={handlePasswordSubmit}>
                                <div className="input-group">
                                    <Lock size={16} style={{ position: 'absolute', top: '50%', left: '12px', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
                                    <input
                                        type="password"
                                        placeholder="New password"
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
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
                                        minLength={6}
                                    />
                                </div>

                                <button type="submit" className="btn-primary" disabled={loading} style={{ width: '100%' }}>
                                    {loading ? <Loader2 size={18} className="animate-spin" /> : 'Update Password'}
                                </button>
                            </form>
                        </>
                    )}

                    {/* Step: Success */}
                    {step === 'success' && (
                        <div style={{ textAlign: 'center', padding: '20px 0' }}>
                            <CheckCircle size={40} style={{ color: 'var(--color-primary)', marginBottom: '16px' }} />
                            <h2 style={{ fontSize: '1.25rem', marginBottom: '8px' }}>Password Updated</h2>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '20px' }}>
                                You can now login with your new password
                            </p>
                            <button onClick={() => navigate('/login')} className="btn-primary" style={{ width: '100%' }}>
                                Back to Login
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ResetPasswordPage;
