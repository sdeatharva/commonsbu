import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [session, setSession] = useState(null);
    const [loading, setLoading] = useState(true);
    const [profileChecked, setProfileChecked] = useState(false);

    useEffect(() => {
        // 1. Check active session
        supabase.auth.getSession().then(({ data: { session } }) => {
            setSession(session);
            if (session) handleUserSession(session);
            else setLoading(false);
        });

        // 2. Listen for changes (Login/Logout)
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
            if (event === 'SIGNED_IN') {
                setLoading(true);
            }

            setSession(session);
            if (session) handleUserSession(session);
            else {
                setUser(null);
                setLoading(false);
                setProfileChecked(false);
            }
        });

        return () => subscription.unsubscribe();
    }, []);

    const handleUserSession = async (session) => {
        const email = session.user.email;

        // Enforce Bennett Email for ALL login methods
        if (!email.endsWith('@bennett.edu.in')) {
            await logout();
            alert("Only @bennett.edu.in emails are allowed.");
            return;
        }

        await fetchProfile(session.user.id);
    };

    const fetchProfile = async (userId) => {
        try {
            const { data } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', userId)
                .maybeSingle();

            if (data) {
                // Profile exists - user is fully set up
                setUser({
                    ...data,
                    is_verified: true // If they have a profile, they're verified
                });
            } else {
                // Profile doesn't exist - user needs to create it
                // Set partial user data so UI knows there's a session but no profile
                setUser(null);
            }
        } catch (error) {
            console.error('Unexpected error fetching profile:', error);
        } finally {
            setProfileChecked(true);
            setLoading(false);
        }
    };

    // Check if a user exists by email (for email-first login flow)
    const checkUserExists = async (email) => {
        try {
            const { data } = await supabase
                .from('profiles')
                .select('id, email')
                .eq('email', email.toLowerCase().trim())
                .maybeSingle();

            return { exists: !!data, profile: data };
        } catch (error) {
            console.error('Error checking user:', error);
            return { exists: false, profile: null };
        }
    };

    const login = async ({ email, password }) => {
        // Validate Bennett email before attempting login
        if (!email.endsWith('@bennett.edu.in')) {
            throw new Error('Only @bennett.edu.in emails are allowed');
        }

        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        return data;
    };

    const loginWithMicrosoft = async () => {
        const { error } = await supabase.auth.signInWithOAuth({
            provider: 'azure',
            options: {
                scopes: 'email',
                redirectTo: `${window.location.origin}/`,
            },
        });
        if (error) console.error('Microsoft Login Error:', error);
    };

    // Send OTP for new user signup
    const sendSignupOtp = async (email) => {
        // Validate Bennett email
        if (!email.endsWith('@bennett.edu.in')) {
            throw new Error('Only @bennett.edu.in emails are allowed');
        }

        const { data, error } = await supabase.auth.signInWithOtp({
            email: email.trim(),
            options: {
                shouldCreateUser: true,
                // This sends an OTP code, not a magic link (when configured in Supabase)
            }
        });
        if (error) throw error;
        return data;
    };

    const signup = async (email, password, metadata = {}) => {
        // Validate Bennett email
        if (!email.endsWith('@bennett.edu.in')) {
            throw new Error('Only @bennett.edu.in emails are allowed');
        }

        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: { data: metadata }
        });
        if (error) throw error;
        return data;
    };

    const verifyOtp = async ({ email, token, type = 'signup' }) => {
        const { data, error } = await supabase.auth.verifyOtp({
            email,
            token,
            type,
        });
        if (error) throw error;
        return data;
    };

    const sendPasswordResetOtp = async (email) => {
        // Validate Bennett email
        if (!email.endsWith('@bennett.edu.in')) {
            throw new Error('Only @bennett.edu.in emails are allowed');
        }

        const { error } = await supabase.auth.resetPasswordForEmail(email);
        if (error) throw error;
    };

    const logout = async () => {
        try {
            const { error } = await supabase.auth.signOut();
            if (error) console.warn('Supabase signout error:', error);
        } catch (err) {
            console.error('Logout exception:', err);
        } finally {
            // Always clear local state to ensure UI updates
            setUser(null);
            setSession(null);
            setProfileChecked(false);
            // Optional: window.location.href = '/login';
        }
    };

    const updateProfile = async (updates) => {
        try {
            if (!session?.user?.id) throw new Error("No active session");

            // Only include fields that exist in the profiles table
            const profileData = {
                ...updates,
                id: session.user.id,
                email: session.user.email.toLowerCase(),
                is_verified: true,
            };

            const { error } = await supabase
                .from('profiles')
                .upsert(profileData);

            if (error) {
                if (error.code === '23503') {
                    console.error("Ghost session detected. Logging out...");
                    await logout();
                    window.location.href = '/login';
                    return;
                }
                throw error;
            }

            // Refresh local user state
            const { data: updatedProfile } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', session.user.id)
                .maybeSingle();

            setUser(updatedProfile);
        } catch (error) {
            console.error('Error updating profile:', error);
            throw error;
        }
    };

    const updatePassword = async (newPassword) => {
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        if (error) throw error;
    };

    // Delete user account and all associated data
    const deleteAccount = async () => {
        try {
            // Delete avatar from storage if exists
            if (user?.avatar_url) {
                const match = user.avatar_url.match(/\/avatars\/(.+?)(?:\?|$)/);
                if (match && match[1]) {
                    await supabase.storage.from('avatars').remove([match[1]]);
                }
            }

            // Call the database function to delete all user data
            const { error } = await supabase.rpc('delete_user');
            if (error) throw error;

            // Sign out
            await supabase.auth.signOut();
            setSession(null);
            setUser(null);

            return { success: true };
        } catch (error) {
            console.error('Error deleting account:', error);
            throw error;
        }
    };

    const isAuthenticated = !!session;
    // Profile is complete if we have a user object with necessary fields
    const isProfileComplete = !!(user?.course && user?.year && user?.phone && user?.full_name && user?.username);

    return (
        <AuthContext.Provider value={{
            user,
            session,
            login,
            loginWithMicrosoft,
            signup,
            logout,
            verifyOtp,
            sendSignupOtp,
            sendPasswordResetOtp,
            updatePassword,
            updateProfile,
            deleteAccount,
            checkUserExists,
            loading,
            isAuthenticated,
            isProfileComplete,
            profileChecked
        }}>
            {!loading && children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
