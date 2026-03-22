import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { supabase } from '../lib/supabaseClient';
import './Home.css';
import {
    User, Plus, ChevronDown, ChevronUp, Search, Bell,
    MessageCircle, Users, Car, Package, Trophy,
    Activity, Dumbbell, Coffee, Utensils, BookOpen,
    ArrowRight
} from 'lucide-react';
import OptimizedImage from '../components/Common/OptimizedImage';

// Proper SVG icons for each activity (same as PartnerFinder)
const ActivityIcons = {
    badminton: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><ellipse cx="12" cy="7" rx="5" ry="6" /><path d="M12 13v9" /><path d="M7 7h10M9 4v6M12 3v8M15 4v6" /><path d="M8 5h8M8 9h8" /></svg>,
    basketball: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="10" /><path d="M12 2v20M2 12h20" /><path d="M4.5 4.5c3.5 3 3.5 11 0 15M19.5 4.5c-3.5 3-3.5 11 0 15" /></svg>,
    gym: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M6.5 6.5h-2a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h2M17.5 6.5h2a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-2M6.5 12h11" /><rect x="6.5" y="5" width="2" height="14" rx="0.5" /><rect x="15.5" y="5" width="2" height="14" rx="0.5" /></svg>,
    coffee: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M17 8h1a4 4 0 0 1 0 8h-1M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8z" /><path d="M6 1v3M10 1v3M14 1v3" /></svg>,
    study: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /><path d="M8 7h8M8 11h6" /></svg>,
    roaming: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="5" r="2" /><path d="M12 7v4M8 21l2-6M16 21l-2-6M10 11l-2 4M14 11l2 4" /></svg>,
    food: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7" /></svg>,
    mess: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7" /></svg>,
    running: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="16" cy="4" r="2" /><path d="M5 21l3-6 4 2 4-8M18 9l-2 4M9 17l-2 4" /></svg>,
    swimming: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M2 20c.6-.3 1.2-.5 1.8-.5s1.2.2 1.7.5c.6.3 1.2.5 1.8.5s1.2-.2 1.7-.5c.6-.3 1.2-.5 1.8-.5s1.2.2 1.7.5c.6.3 1.2.5 1.8.5s1.2-.2 1.7-.5c.6-.3 1.2-.5 1.8-.5s1.2.2 1.7.5" /><circle cx="9" cy="6" r="2" /><path d="M9 8v3l3 3 4-4" /></svg>,
    boxing: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M5 8c0-2 1.5-4 4-4h5c2 0 3 2 3 4v6c0 2.5-1.5 4-4 4H8c-2 0-3-1.5-3-3.5V8z" /><path d="M8 4V2M11 4V2" /><rect x="5" y="14" width="12" height="3" rx="1" /><path d="M5 10c-1.5 0-2.5 1-2.5 2.5S3.5 15 5 15" /></svg>,
    padel: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><ellipse cx="12" cy="9" rx="7" ry="8" /><path d="M12 17v5M10 22h4" /><circle cx="9" cy="6" r="0.5" fill="currentColor" /><circle cx="12" cy="6" r="0.5" fill="currentColor" /><circle cx="15" cy="6" r="0.5" fill="currentColor" /><circle cx="9" cy="9" r="0.5" fill="currentColor" /><circle cx="12" cy="9" r="0.5" fill="currentColor" /><circle cx="15" cy="9" r="0.5" fill="currentColor" /><circle cx="9" cy="12" r="0.5" fill="currentColor" /><circle cx="12" cy="12" r="0.5" fill="currentColor" /><circle cx="15" cy="12" r="0.5" fill="currentColor" /></svg>,
    tennis: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><ellipse cx="10" cy="8" rx="6" ry="7" /><path d="M10 15v7" /><line x1="6" y1="4" x2="14" y2="12" /><line x1="14" y1="4" x2="6" y2="12" /><line x1="4" y1="8" x2="16" y2="8" /><circle cx="19" cy="18" r="3" /><path d="M17 16l4 4M21 16l-4 4" /></svg>,
    pickleball: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="6" y="2" width="10" height="14" rx="5" /><path d="M11 16v6" /><circle cx="9" cy="7" r="0.8" fill="currentColor" /><circle cx="13" cy="7" r="0.8" fill="currentColor" /><circle cx="9" cy="10" r="0.8" fill="currentColor" /><circle cx="13" cy="10" r="0.8" fill="currentColor" /><circle cx="11" cy="13" r="0.8" fill="currentColor" /><circle cx="19" cy="6" r="3" /><circle cx="19" cy="6" r="1" fill="currentColor" /></svg>,
};

const ACTIVITY_LABELS = {
    badminton: 'Badminton',
    basketball: 'Basketball',
    tennis: 'Tennis',
    gym: 'Gym',
    coffee: 'Coffee',
    study: 'Study',
    roaming: 'Roaming',
    food: 'Food',
    mess: 'Mess',
    running: 'Running',
    swimming: 'Swimming',
    boxing: 'Boxing',
    padel: 'Padel',
    pickleball: 'Pickleball'
};

const Home = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [menuOpen, setMenuOpen] = useState(false);
    const [voteOpen, setVoteOpen] = useState(false);
    const [openFaq, setOpenFaq] = useState(null);
    const [selectedAction, setSelectedAction] = useState(null);
    const menuRef = useRef(null);
    const voteRef = useRef(null);

    // Live data state
    const [liveStats, setLiveStats] = useState({ online: 0, confessions: 0, cabs: 3 }); // cabs mock
    const [activityPulse, setActivityPulse] = useState([]);
    const [campusMood, setCampusMood] = useState({ happy: 0, sad: 0 });
    const [hasVotedMood, setHasVotedMood] = useState(false);
    const [dailyPoll, setDailyPoll] = useState({ id: null, question: 'Mess food good today?', yes: 0, no: 0 });
    const [messVote, setMessVote] = useState(null);
    const [hasVotedPoll, setHasVotedPoll] = useState(false);
    const [topUsers, setTopUsers] = useState([]);
    const [allUsers, setAllUsers] = useState([]);
    const [leaderboardExpanded, setLeaderboardExpanded] = useState(false);
    const [animatedMoodPercent, setAnimatedMoodPercent] = useState(50);
    const [activityUnreadCount, setActivityUnreadCount] = useState(0);

    // Helper: Get mood period date (resets at 4 AM IST)
    const getMoodPeriodDate = () => {
        const now = new Date();
        const istOffset = 5.5 * 60 * 60 * 1000; // IST is UTC+5:30
        const istTime = new Date(now.getTime() + istOffset);
        const istHour = istTime.getUTCHours();

        // If before 4 AM IST, use previous day
        if (istHour < 4) {
            const yesterday = new Date(istTime);
            yesterday.setUTCDate(yesterday.getUTCDate() - 1);
            return yesterday.toISOString().split('T')[0];
        }
        return istTime.toISOString().split('T')[0];
    };

    // Helper: Get meal period (Lunch: 12 PM - 8 PM, Dinner: 8 PM - 12 PM next day)
    const getMealPeriod = () => {
        const now = new Date();
        const istOffset = 5.5 * 60 * 60 * 1000;
        const istTime = new Date(now.getTime() + istOffset);
        const istHour = istTime.getUTCHours();

        // Lunch: 12 PM (12:00) to 7:59 PM
        // Dinner: 8 PM (20:00) to 11:59 AM next day
        if (istHour >= 12 && istHour < 20) {
            return {
                period: 'lunch',
                question: 'Lunch good today?',
                periodId: istTime.toISOString().split('T')[0] + '_lunch'
            };
        } else {
            // Dinner period spans midnight, use date when dinner started
            let dinnerDate = istTime.toISOString().split('T')[0];
            if (istHour < 12) {
                // Before noon means we're in previous day's dinner period
                const yesterday = new Date(istTime);
                yesterday.setUTCDate(yesterday.getUTCDate() - 1);
                dinnerDate = yesterday.toISOString().split('T')[0];
            }
            return {
                period: 'dinner',
                question: 'Dinner good today?',
                periodId: dinnerDate + '_dinner'
            };
        }
    };

    // Close menus when clicking outside
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) {
                setMenuOpen(false);
                setSelectedAction(null);
            }
            if (voteRef.current && !voteRef.current.contains(e.target)) {
                setVoteOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Real-time presence tracking for online users
    useEffect(() => {
        if (!user?.id) return;

        const presenceChannel = supabase.channel('online-users', {
            config: { presence: { key: user.id } }
        });

        presenceChannel
            .on('presence', { event: 'sync' }, () => {
                const state = presenceChannel.presenceState();
                const onlineCount = Object.keys(state).length;
                setLiveStats(prev => ({ ...prev, online: Math.max(onlineCount, 1) }));
            })
            .on('presence', { event: 'join' }, ({ newPresences }) => {
                console.log('User joined:', newPresences);
            })
            .on('presence', { event: 'leave' }, ({ leftPresences }) => {
                console.log('User left:', leftPresences);
            })
            .subscribe(async (status) => {
                if (status === 'SUBSCRIBED') {
                    await presenceChannel.track({
                        user_id: user.id,
                        online_at: new Date().toISOString()
                    });
                }
            });

        return () => {
            supabase.removeChannel(presenceChannel);
        };
    }, [user?.id]);

    // Fetch all homepage data
    useEffect(() => {
        fetchHomeData();
    }, [user]);

    // Fetch activity unread count and subscribe to updates
    useEffect(() => {
        if (!user?.id) return;

        const fetchActivityUnread = async () => {
            const { count } = await supabase
                .from('activity_feed')
                .select('*', { count: 'exact', head: true })
                .eq('user_id', user.id)
                .eq('is_read', false);
            setActivityUnreadCount(count || 0);
        };

        fetchActivityUnread();

        // Subscribe to new activities
        const activityChannel = supabase
            .channel('home-activity-badge')
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'activity_feed',
                filter: `user_id=eq.${user.id}`
            }, () => {
                setActivityUnreadCount(prev => prev + 1);
            })
            .on('postgres_changes', {
                event: 'UPDATE',
                schema: 'public',
                table: 'activity_feed',
                filter: `user_id=eq.${user.id}`
            }, (payload) => {
                // When activity marked as read, decrement
                if (payload.old?.is_read === false && payload.new?.is_read === true) {
                    setActivityUnreadCount(prev => Math.max(0, prev - 1));
                }
            })
            .subscribe();

        return () => supabase.removeChannel(activityChannel);
    }, [user?.id]);

    const fetchHomeData = async () => {
        try {
            await Promise.all([
                fetchLiveStats(),
                fetchActivityPulse(),
                fetchMoodStats(),
                fetchPollStats(),
                fetchLeaderboard()
            ]);
        } catch (error) {
            console.error('Error fetching home data:', error);
        }
    };

    // 1. Live Stats (confessions count only - online is handled by presence channel)
    const fetchLiveStats = async () => {
        const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

        // Count confessions from last 24h
        const { count: confessionCount } = await supabase
            .from('confessions')
            .select('*', { count: 'exact', head: true })
            .gte('created_at', oneDayAgo);

        setLiveStats(prev => ({
            ...prev,
            confessions: confessionCount || 0,
            cabs: 3 // Mock for now
        }));
    };

    // 2. Activity Pulse (Partner Finder) - Always show default activities
    const fetchActivityPulse = async () => {
        const now = new Date();

        // Default activities to always show
        const defaultActivities = ['badminton', 'gym', 'coffee', 'study', 'food', 'roaming', 'pickleball'];

        const { data: requests } = await supabase
            .from('partner_requests')
            .select('activity, created_at')
            .gte('activity_time', now.toISOString())
            .order('created_at', { ascending: false });

        // Group by activity
        const grouped = {};
        defaultActivities.forEach(act => {
            grouped[act] = { count: 0, latest: null };
        });

        requests?.forEach(r => {
            if (!grouped[r.activity]) {
                grouped[r.activity] = { count: 0, latest: r.created_at };
            }
            grouped[r.activity].count++;
            if (!grouped[r.activity].latest || r.created_at > grouped[r.activity].latest) {
                grouped[r.activity].latest = r.created_at;
            }
        });

        // Format and sort by count
        const pulse = Object.entries(grouped)
            .map(([activity, data]) => ({
                activity: activity,
                label: ACTIVITY_LABELS[activity] || activity,
                count: data.count,
                time: data.latest ? getRelativeTime(data.latest) : 'No requests'
            }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 10);

        setActivityPulse(pulse);
    };

    // 3. Campus Mood Stats
    const fetchMoodStats = async () => {
        // Cleanup old votes (older than 1 day)
        try {
            await supabase.rpc('cleanup_old_mood_votes');
        } catch { /* Cleanup function may not exist yet */ }

        const moodPeriod = getMoodPeriodDate();

        // Get this period's mood stats
        const { data: moods } = await supabase
            .from('campus_mood_votes')
            .select('mood')
            .eq('vote_date', moodPeriod);

        const happy = moods?.filter(m => m.mood === 'happy').length || 0;
        const sad = moods?.filter(m => m.mood === 'sad').length || 0;

        setCampusMood({ happy, sad });

        // Check if current user has voted this period
        if (user) {
            const { data: userVote } = await supabase
                .from('campus_mood_votes')
                .select('id')
                .eq('user_id', user.id)
                .eq('vote_date', moodPeriod)
                .maybeSingle();

            setHasVotedMood(!!userVote);
        }
    };

    // 4. Mess Poll Stats (resets at 12 PM and 8 PM)
    const fetchPollStats = async () => {
        // Cleanup old polls and votes (older than 1 day)
        try {
            await supabase.rpc('cleanup_old_poll_votes');
        } catch { /* Cleanup function may not exist yet */ }

        const { period, question, periodId } = getMealPeriod();
        const pollDate = periodId.split('_')[0]; // Extract date from '2026-01-01_lunch'
        const pollType = period; // 'lunch' or 'dinner'

        // Get or create poll for this period
        let { data: poll } = await supabase
            .from('daily_polls')
            .select('id, question')
            .eq('poll_type', pollType)
            .eq('poll_date', pollDate)
            .maybeSingle();

        // If no poll exists for this period, create one
        if (!poll) {
            const { data: newPoll, error } = await supabase
                .from('daily_polls')
                .insert({
                    poll_type: pollType,
                    poll_date: pollDate,
                    question: question
                })
                .select('id, question')
                .single();

            if (!error) poll = newPoll;
        }

        if (!poll) return;

        // Get vote counts
        const { data: votes } = await supabase
            .from('poll_votes')
            .select('vote')
            .eq('poll_id', poll.id);

        const yes = votes?.filter(v => v.vote === 'yes').length || 0;
        const no = votes?.filter(v => v.vote === 'no').length || 0;

        setDailyPoll({ id: poll.id, question: question, yes, no });

        // Check if user has voted this period
        if (user) {
            const { data: userVote } = await supabase
                .from('poll_votes')
                .select('vote')
                .eq('poll_id', poll.id)
                .eq('user_id', user.id)
                .maybeSingle();

            if (userVote) {
                setMessVote(userVote.vote);
                setHasVotedPoll(true);
            } else {
                setMessVote(null);
                setHasVotedPoll(false);
            }
        }
    };

    // 5. Leaderboard (fetch all for full-page view)
    const fetchLeaderboard = async () => {
        const { data } = await supabase
            .from('profiles')
            .select('id, full_name, avatar_url, xp, year')
            .not('full_name', 'is', null)
            .order('xp', { ascending: false, nullsFirst: false })
            .limit(50);

        if (data) {
            const formatted = data.map((u, i) => ({
                rank: i + 1,
                name: u.full_name,
                avatar: u.avatar_url,
                xp: u.xp || 0,
                year: u.year || null
            }));
            setTopUsers(formatted.slice(0, 3));
            setAllUsers(formatted);
        }
    };

    // Vote handlers
    const handleMoodVote = async (type) => {
        if (!user) {
            alert('Please login to vote');
            return;
        }
        if (hasVotedMood) {
            setVoteOpen(false);
            return;
        }

        const moodPeriod = getMoodPeriodDate();

        try {
            const { error } = await supabase
                .from('campus_mood_votes')
                .insert({
                    user_id: user.id,
                    mood: type,
                    vote_date: moodPeriod
                });

            if (error) {
                if (error.code === '23505') { // Unique violation
                    setHasVotedMood(true);
                }
                throw error;
            }

            setCampusMood(prev => ({
                ...prev,
                [type]: prev[type] + 1
            }));
            setHasVotedMood(true);
        } catch (error) {
            console.error('Error voting mood:', error);
        }
        setVoteOpen(false);
    };

    const handlePollVote = async (vote) => {
        if (!user) {
            alert('Please login to vote');
            return;
        }
        if (hasVotedPoll || !dailyPoll.id) return;

        try {
            const { error } = await supabase
                .from('poll_votes')
                .insert({
                    poll_id: dailyPoll.id,
                    user_id: user.id,
                    vote
                });

            if (error) {
                if (error.code === '23505') {
                    setHasVotedPoll(true);
                }
                throw error;
            }

            setDailyPoll(prev => ({
                ...prev,
                [vote]: prev[vote] + 1
            }));
            setMessVote(vote);
            setHasVotedPoll(true);
        } catch (error) {
            console.error('Error voting poll:', error);
        }
    };

    // Helper function
    const getRelativeTime = (dateStr) => {
        const diff = Date.now() - new Date(dateStr).getTime();
        const mins = Math.floor(diff / 60000);
        if (mins < 1) return 'just now';
        if (mins < 60) return `${mins}m ago`;
        const hrs = Math.floor(mins / 60);
        if (hrs < 24) return `${hrs}h ago`;
        return `${Math.floor(hrs / 24)}d ago`;
    };

    // Get current date
    const today = new Date();
    const dateString = today.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric'
    });

    const moodPercentage = campusMood.happy + campusMood.sad > 0
        ? Math.round((campusMood.happy / (campusMood.happy + campusMood.sad)) * 100)
        : 50;

    // Animate mood percentage changes
    useEffect(() => {
        // Smooth animation to new percentage
        const duration = 600;
        const startValue = animatedMoodPercent;
        const endValue = moodPercentage;
        const startTime = Date.now();

        const animate = () => {
            const elapsed = Date.now() - startTime;
            if (elapsed >= duration) {
                setAnimatedMoodPercent(endValue);
                return;
            }
            const progress = elapsed / duration;
            const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
            setAnimatedMoodPercent(Math.round(startValue + (endValue - startValue) * eased));
            requestAnimationFrame(animate);
        };
        animate();
    }, [moodPercentage]);

    const moodEmoji = animatedMoodPercent >= 70 ? '😊' : animatedMoodPercent >= 40 ? '😐' : '😔';

    // Calculate poll percentages for progress bars
    const totalPollVotes = dailyPoll.yes + dailyPoll.no;
    const yesPercent = totalPollVotes > 0 ? (dailyPoll.yes / totalPollVotes) * 100 : 50;
    const noPercent = totalPollVotes > 0 ? (dailyPoll.no / totalPollVotes) * 100 : 50;

    // Liquid Glass Styles
    const liquidGlass = {
        background: isDark
            ? 'rgba(255, 255, 255, 0.04)'
            : 'rgba(255, 255, 255, 0.85)',
        backdropFilter: 'blur(20px) saturate(180%)',
        WebkitBackdropFilter: 'blur(20px) saturate(180%)',
        border: isDark
            ? '1px solid rgba(255, 255, 255, 0.08)'
            : '1px solid rgba(0, 0, 0, 0.08)',
        boxShadow: isDark
            ? '0 8px 32px rgba(0, 0, 0, 0.3)'
            : '0 10px 40px rgba(0, 0, 0, 0.08)',
    };

    const liquidGlassSubtle = {
        background: isDark
            ? 'rgba(255, 255, 255, 0.08)'
            : 'rgba(0, 0, 0, 0.06)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        border: isDark
            ? '1px solid rgba(255, 255, 255, 0.1)'
            : '1px solid rgba(0, 0, 0, 0.08)',
    };

    const iconButton = {
        width: '40px',
        height: '40px',
        borderRadius: '50%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        ...liquidGlass,
    };

    const faqs = [
        { q: 'What is Commons?', a: 'Commons is your campus companion — share cabs, find activity partners, post anonymous confessions, and connect with your campus community.' },
        { q: 'How do confessions work?', a: 'Post anonymously. Your identity is never revealed. Upvote, downvote, and comment on confessions from fellow students.' },
        { q: 'How does cab pooling work?', a: 'Create a ride or join one. Share costs, reduce fare, and travel with fellow students heading the same way.' },
        { q: 'How to find activity partners?', a: 'Select an activity, see who\'s looking, and connect. Play badminton, hit the gym, or grab coffee together.' },
    ];

    const menuActions = [
        { icon: MessageCircle, label: 'Confess', path: '/confessions' },
        { icon: Users, label: 'Partner', path: '/partner' },
        { icon: Car, label: 'Cab', path: '/cabs' },
        { icon: Package, label: 'Delivery', path: '/delivery' },
    ];

    return (
        <div className="container home-container" style={{ paddingBottom: '140px' }}>
            {/* Header */}
            <header style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                marginBottom: '28px',
                paddingTop: '8px',
                position: 'relative'
            }}>
                {/* Left: Profile + Greeting */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div
                        onClick={() => navigate('/profile')}
                        style={{
                            width: '44px',
                            height: '44px',
                            borderRadius: '50%',
                            overflow: 'hidden',
                            ...liquidGlass,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer'
                        }}
                    >
                        {user?.avatar_url ? (
                            <OptimizedImage
                                src={user.avatar_url}
                                alt="Profile"
                                width="100%"
                                height="100%"
                            />
                        ) : (
                            <User size={20} color="var(--text-secondary)" />
                        )}
                    </div>
                    <div>
                        <h1 style={{ fontSize: '1.2rem', fontWeight: 600, margin: '0 0 2px' }}>
                            Hello, <span style={{ color: 'var(--color-primary)' }}>{user?.full_name?.split(' ')[0] || 'Friend'}</span>
                        </h1>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)', margin: 0 }}>
                            {dateString}
                        </p>
                    </div>
                </div>

                {/* Right: Bell + Search + Plus with Dropdown */}
                <div style={{ display: 'flex', gap: '10px', position: 'relative' }} ref={menuRef}>
                    {/* Activity/Notifications Bell */}
                    <div style={{ position: 'relative' }} onClick={() => navigate('/activity')}>
                        <div style={iconButton}>
                            <Bell size={18} color="var(--text-secondary)" />
                        </div>
                        {activityUnreadCount > 0 && (
                            <div style={{
                                position: 'absolute', top: '-2px', right: '-2px',
                                minWidth: '16px', height: '16px', borderRadius: '50%',
                                background: 'var(--color-primary)', color: 'white',
                                fontSize: '0.65rem', fontWeight: 600,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                padding: '0 4px'
                            }}>
                                {activityUnreadCount > 99 ? '99+' : activityUnreadCount}
                            </div>
                        )}
                    </div>
                    <div style={iconButton} onClick={() => navigate('/search')}>
                        <Search size={18} color="var(--text-secondary)" />
                    </div>
                    <div
                        onClick={() => { setMenuOpen(!menuOpen); setSelectedAction(null); }}
                        style={{
                            ...iconButton,
                            transform: menuOpen ? 'rotate(45deg)' : 'rotate(0deg)',
                            transition: 'transform 0.2s'
                        }}
                    >
                        <Plus size={20} color="var(--text-secondary)" />
                    </div>

                    {/* Dropdown Menu */}
                    {menuOpen && (
                        <div style={{
                            position: 'absolute',
                            top: '52px',
                            right: 0,
                            ...liquidGlass,
                            borderRadius: '20px',
                            padding: '12px',
                            display: 'grid',
                            gridTemplateColumns: 'repeat(4, 1fr)',
                            gap: '8px',
                            zIndex: 100,
                        }}>
                            {menuActions.map((action) => (
                                <div
                                    key={action.label}
                                    onClick={() => {
                                        setSelectedAction(action.label);
                                        setTimeout(() => {
                                            setMenuOpen(false);
                                            setSelectedAction(null);
                                            navigate(action.path);
                                        }, 150);
                                    }}
                                    style={{
                                        width: '44px',
                                        height: '44px',
                                        borderRadius: '12px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        cursor: 'pointer',
                                        transition: 'all 0.15s ease',
                                        ...(selectedAction === action.label ? liquidGlassSubtle : {})
                                    }}
                                >
                                    <action.icon size={22} color="var(--text-primary)" strokeWidth={1.5} />
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </header>

            {/* Live Count Capsule */}
            <div style={{
                ...liquidGlass,
                borderRadius: '20px',
                padding: '18px',
                marginBottom: '24px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
            }}>
                <StatItem value={liveStats.online} label="Online" showDot />
                <Divider isDark={isDark} />
                <StatItem value={liveStats.confessions} label="New Confessions" />
                <Divider isDark={isDark} />
                <StatItem value={liveStats.cabs} label="Rides" />
            </div>

            {/* Looking for Partners - Activity Pulse */}
            <div style={{ marginBottom: '24px' }}>
                <p style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', margin: '0 0 10px', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.05em', paddingLeft: '4px' }}>
                    Looking for Partners
                </p>
                <div className="activity-scroll-wrapper">
                    {activityPulse.map((item) => (
                        <div
                            key={item.label}
                            onClick={() => navigate('/partner')}
                            className="partner-card"
                            style={{
                                ...liquidGlass,
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'space-between',
                                cursor: 'pointer',
                                position: 'relative'
                            }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                <div style={{
                                    width: '40px',
                                    height: '40px',
                                    borderRadius: '12px',
                                    ...liquidGlassSubtle,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: 'var(--text-primary)'
                                }}>
                                    <div style={{ width: '22px', height: '22px' }}>
                                        {ActivityIcons[item.activity] ? ActivityIcons[item.activity]() : <Activity size={22} />}
                                    </div>
                                </div>
                                <span style={{
                                    fontSize: '0.75rem',
                                    fontWeight: 700,
                                    background: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)',
                                    padding: '6px 10px',
                                    borderRadius: '10px',
                                    color: item.count > 0 ? 'var(--text-primary)' : 'var(--text-tertiary)'
                                }}>
                                    {item.count}
                                </span>
                            </div>

                            <div>
                                <span style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', display: 'block', marginBottom: '4px' }}>
                                    {item.label}
                                </span>
                                <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>
                                    {item.time}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Bento Grid: Mood & Poll */}
            <div style={{ marginBottom: '24px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>

                    {/* Campus Mood Poll */}
                    <div
                        ref={voteRef}
                        className="bento-card"
                        style={{
                            ...liquidGlass,
                            position: 'relative',
                            overflow: 'visible',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '12px',
                            cursor: hasVotedMood ? 'default' : 'pointer'
                        }}
                        onClick={() => !hasVotedMood && setVoteOpen(!voteOpen)}
                    >
                        <div className="mood-wrapper" style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <svg className="mood-svg" viewBox="0 0 80 80" style={{ position: 'absolute', transform: 'rotate(-90deg)' }}>
                                <circle cx="40" cy="40" r="36" stroke={isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.05)"} strokeWidth="6" fill="transparent" />
                                <circle
                                    cx="40" cy="40" r="36"
                                    stroke={isDark ? "rgba(255,255,255,0.9)" : "#000"}
                                    strokeWidth="6" fill="transparent"
                                    strokeDasharray="226"
                                    strokeDashoffset={226 - (226 * animatedMoodPercent) / 100}
                                    strokeLinecap="round"
                                    style={{ transition: 'stroke-dashoffset 0.3s ease-out' }}
                                />
                            </svg>
                            <div className="mood-emoji">{moodEmoji}</div>
                        </div>

                        <div style={{ textAlign: 'center' }}>
                            <div className="mood-percent-text" style={{ fontWeight: 800, color: 'var(--text-primary)' }}>{animatedMoodPercent}%</div>
                            <div style={{ fontSize: '0.65rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Campus Mood</div>
                        </div>

                        {/* Subtle vote hint */}
                        {!hasVotedMood && !voteOpen && (
                            <div style={{
                                position: 'absolute',
                                bottom: '10px',
                                fontSize: '0.6rem',
                                color: 'var(--text-tertiary)',
                                opacity: 0.7
                            }}>
                                Tap to vote
                            </div>
                        )}

                        {voteOpen && (
                            <div style={{
                                position: 'absolute',
                                top: '50%',
                                left: '50%',
                                transform: 'translate(-50%, -50%)',
                                background: isDark ? 'rgba(20, 20, 20, 0.95)' : 'rgba(255, 255, 255, 0.95)',
                                backdropFilter: 'blur(20px)',
                                borderRadius: '24px',
                                padding: '12px',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '12px',
                                zIndex: 30,
                                boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
                                border: '1px solid var(--text-tertiary)'
                            }}
                                onClick={(e) => e.stopPropagation()}
                            >
                                <span style={{ fontSize: '0.7rem', textAlign: 'center', color: 'var(--text-secondary)' }}>How are you feeling?</span>
                                <div style={{ display: 'flex', gap: '12px' }}>
                                    <div onClick={() => handleMoodVote('happy')} style={{ fontSize: '1.8rem', cursor: 'pointer', padding: '4px' }}>😊</div>
                                    <div onClick={() => handleMoodVote('sad')} style={{ fontSize: '1.8rem', cursor: 'pointer', padding: '4px' }}>😔</div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Mess Poll */}
                    <div
                        className="bento-card"
                        style={{
                            ...liquidGlass,
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                        }}>
                        <div style={{ marginTop: '4px' }}>
                            <span style={{ fontSize: '0.65rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                Mess Poll
                            </span>
                            <p style={{ fontSize: '0.85rem', fontWeight: 600, lineHeight: 1.3, marginTop: '8px', color: 'var(--text-primary)' }}>
                                {dailyPoll.question}
                            </p>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: 'auto' }}>
                            <button
                                onClick={() => handlePollVote('yes')}
                                disabled={hasVotedPoll}
                                style={{
                                    position: 'relative',
                                    overflow: 'hidden',
                                    ...liquidGlassSubtle,
                                    border: messVote === 'yes' ? '1px solid var(--text-primary)' : liquidGlassSubtle.border,
                                    borderRadius: '16px',
                                    padding: '12px 16px',
                                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                    cursor: hasVotedPoll ? 'default' : 'pointer',
                                    transition: 'all 0.3s ease',
                                    opacity: hasVotedPoll && messVote !== 'yes' ? 0.6 : 1,
                                    background: 'transparent',
                                    minHeight: '48px'
                                }}
                            >
                                {/* Progress bar fill */}
                                <div style={{
                                    position: 'absolute',
                                    left: 0,
                                    top: 0,
                                    height: '100%',
                                    width: hasVotedPoll ? `${yesPercent}%` : '0%',
                                    background: isDark ? 'rgba(34, 197, 94, 0.15)' : 'rgba(34, 197, 94, 0.1)',
                                    transition: 'width 0.6s ease-out',
                                    zIndex: 0
                                }} />
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', zIndex: 1 }}>
                                    <span style={{ fontSize: '1.2rem' }}>👍</span>
                                    <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>Yes</span>
                                </div>
                                <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)', zIndex: 1 }}>
                                    {hasVotedPoll ? `${Math.round(yesPercent)}%` : dailyPoll.yes}
                                </span>
                            </button>
                            <button
                                onClick={() => handlePollVote('no')}
                                disabled={hasVotedPoll}
                                style={{
                                    position: 'relative',
                                    overflow: 'hidden',
                                    ...liquidGlassSubtle,
                                    border: messVote === 'no' ? '1px solid var(--text-primary)' : liquidGlassSubtle.border,
                                    borderRadius: '16px',
                                    padding: '12px 16px',
                                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                    cursor: hasVotedPoll ? 'default' : 'pointer',
                                    transition: 'all 0.3s ease',
                                    opacity: hasVotedPoll && messVote !== 'no' ? 0.6 : 1,
                                    background: 'transparent',
                                    minHeight: '48px'
                                }}
                            >
                                {/* Progress bar fill */}
                                <div style={{
                                    position: 'absolute',
                                    left: 0,
                                    top: 0,
                                    height: '100%',
                                    width: hasVotedPoll ? `${noPercent}%` : '0%',
                                    background: isDark ? 'rgba(239, 68, 68, 0.15)' : 'rgba(239, 68, 68, 0.1)',
                                    transition: 'width 0.6s ease-out',
                                    zIndex: 0
                                }} />
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', zIndex: 1 }}>
                                    <span style={{ fontSize: '1.2rem' }}>👎</span>
                                    <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>No</span>
                                </div>
                                <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)', zIndex: 1 }}>
                                    {hasVotedPoll ? `${Math.round(noPercent)}%` : dailyPoll.no}
                                </span>
                            </button>
                        </div>
                    </div>

                </div>
            </div>

            {/* Leaderboard Card */}
            {topUsers.length > 0 && (
                <div
                    onClick={() => setLeaderboardExpanded(true)}
                    className="glass-panel-card"
                    style={{
                        ...liquidGlass,
                        cursor: 'pointer'
                    }}
                >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Trophy size={18} color="var(--text-secondary)" />
                            <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>Top Contributors</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
                            <span>View all</span>
                            <ArrowRight size={14} />
                        </div>
                    </div>

                    {/* Top 3 Row */}
                    <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'flex-end' }}>
                        {topUsers.slice(0, 3).map((u, i) => (
                            <div key={u.rank} style={{ textAlign: 'center', flex: 1 }}>
                                <div style={{
                                    width: i === 0 ? '56px' : '44px',
                                    height: i === 0 ? '56px' : '44px',
                                    borderRadius: '50%',
                                    margin: '0 auto 8px',
                                    background: i === 0 ? 'linear-gradient(135deg, rgba(255,215,0,0.2), rgba(255,215,0,0.05))' : liquidGlassSubtle.background,
                                    border: i === 0 ? '2px solid #FFD700' : i === 1 ? '2px solid #C0C0C0' : '2px solid #CD7F32',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontSize: i === 0 ? '1.2rem' : '0.9rem',
                                    fontWeight: 600,
                                    color: i === 0 ? '#FFD700' : i === 1 ? '#C0C0C0' : '#CD7F32',
                                    overflow: 'hidden'
                                }}>
                                    {u.avatar ? (
                                        <img src={u.avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    ) : (
                                        u.name?.charAt(0)
                                    )}
                                </div>
                                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>
                                    {u.name?.split(' ')[0]}
                                </div>
                                <div style={{ fontSize: '0.65rem', color: i === 0 ? '#FFD700' : 'var(--text-tertiary)', fontWeight: 600 }}>
                                    {u.xp} XP
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Full Page Leaderboard Modal */}
            {leaderboardExpanded && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    background: 'var(--background)',
                    zIndex: 1000,
                    overflowY: 'auto',
                    padding: '16px'
                }}>
                    {/* Header */}
                    <div style={{
                        ...liquidGlass,
                        borderRadius: '20px',
                        padding: '16px 20px',
                        marginBottom: '16px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <Trophy size={20} color="#FFD700" />
                            <span style={{ fontWeight: 700, fontSize: '1rem' }}>Leaderboard</span>
                        </div>
                        <div
                            onClick={() => setLeaderboardExpanded(false)}
                            style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '50%',
                                ...liquidGlassSubtle,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                fontSize: '0.9rem'
                            }}
                        >
                            ✕
                        </div>
                    </div>

                    {/* Users List */}
                    <div style={{ ...liquidGlass, borderRadius: '20px', padding: '8px 0', overflow: 'hidden' }}>
                        {allUsers.map((u, index) => (
                            <div key={u.rank} style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '12px 16px',
                                borderTop: index > 0 ? (isDark ? '1px solid rgba(255,255,255,0.05)' : '1px solid rgba(0,0,0,0.05)') : 'none'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    {/* Rank */}
                                    <span style={{
                                        fontWeight: 700,
                                        fontSize: '0.85rem',
                                        color: u.rank === 1 ? '#FFD700' : u.rank === 2 ? '#C0C0C0' : u.rank === 3 ? '#CD7F32' : 'var(--text-tertiary)',
                                        width: '24px',
                                        textAlign: 'center'
                                    }}>
                                        {u.rank}
                                    </span>

                                    {/* Avatar */}
                                    <div style={{
                                        width: '36px',
                                        height: '36px',
                                        borderRadius: '50%',
                                        background: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontSize: '0.85rem',
                                        fontWeight: 600,
                                        color: 'var(--text-secondary)',
                                        overflow: 'hidden',
                                        border: u.rank <= 3 ? `2px solid ${u.rank === 1 ? '#FFD700' : u.rank === 2 ? '#C0C0C0' : '#CD7F32'}` : 'none'
                                    }}>
                                        {u.avatar ? (
                                            <img src={u.avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                        ) : (
                                            u.name?.charAt(0)
                                        )}
                                    </div>

                                    {/* Name + Year */}
                                    <div>
                                        <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)', display: 'block' }}>
                                            {u.name}
                                        </span>
                                        {u.year && (
                                            <span style={{ fontSize: '0.65rem', color: 'var(--text-tertiary)', opacity: 0.7 }}>
                                                {u.year}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <span style={{
                                    fontSize: '0.8rem',
                                    fontWeight: 700,
                                    color: u.rank <= 3 ? '#FFD700' : 'var(--text-secondary)'
                                }}>
                                    {u.xp} XP
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* FAQ Accordion */}
            <div style={{ marginBottom: '24px' }}>
                <p style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', margin: '0 0 10px', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.05em', paddingLeft: '4px' }}>
                    FAQs
                </p>
                {faqs.map((faq, i) => (
                    <div
                        key={i}
                        style={{
                            ...liquidGlass,
                            borderRadius: '14px',
                            marginBottom: '6px',
                            overflow: 'hidden'
                        }}
                    >
                        <div
                            onClick={() => setOpenFaq(openFaq === i ? null : i)}
                            style={{
                                padding: '14px 16px',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                cursor: 'pointer'
                            }}
                        >
                            <span style={{ fontSize: '0.85rem', fontWeight: 500 }}>{faq.q}</span>
                            {openFaq === i ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                        </div>
                        {openFaq === i && (
                            <div style={{
                                padding: '0 16px 14px',
                                fontSize: '0.8rem',
                                color: 'var(--text-secondary)',
                                lineHeight: 1.6
                            }}>
                                {faq.a}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
};

// Helper Components
const StatItem = ({ value, label, showDot }) => (
    <div style={{ textAlign: 'center', flex: 1 }}>
        <div style={{
            fontSize: '1.4rem',
            fontWeight: 700,
            color: 'var(--text-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '5px'
        }}>
            {showDot && (
                <span style={{
                    width: '7px',
                    height: '7px',
                    borderRadius: '50%',
                    background: 'var(--text-secondary)'
                }} />
            )}
            {value}
        </div>
        <div style={{ fontSize: '0.65rem', color: 'var(--text-tertiary)', marginTop: '3px', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
            {label}
        </div>
    </div>
);

const Divider = ({ isDark }) => (
    <div style={{ width: '1px', height: '36px', background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)' }} />
);

export default Home;
