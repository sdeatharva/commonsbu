import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useFriends } from '../context/FriendsContext';
import { User, Plus, X, Clock, MessageCircle, Users, LogOut, UserPlus, UserCheck } from 'lucide-react';
import AdCard from '../components/Ad/AdCard';
import CapsuleToggle from '../components/CapsuleToggle';
import './PartnerFinder.css';

// Proper SVG icons for each activity
const Icons = {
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

const ACTIVITIES = [
    { id: 'badminton', label: 'Badminton' },
    { id: 'basketball', label: 'Basketball' },
    { id: 'gym', label: 'Gym' },
    { id: 'coffee', label: 'Coffee Date' },
    { id: 'study', label: 'Study Mate' },
    { id: 'roaming', label: 'Roaming' },
    { id: 'food', label: 'Food Date' },
    { id: 'mess', label: 'Mess Food' },
    { id: 'running', label: 'Running' },
    { id: 'swimming', label: 'Swimming' },
    { id: 'boxing', label: 'Boxing' },
    { id: 'padel', label: 'Padel' },
    { id: 'tennis', label: 'Tennis' },
    { id: 'pickleball', label: 'Pickleball' },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const YEARS = Array.from({ length: 2 }, (_, i) => new Date().getFullYear() + i);

const PartnerFinder = () => {
    const { user } = useAuth();
    const { getFriendshipStatus, sendFriendRequest } = useFriends();
    const navigate = useNavigate();
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedActivity, setSelectedActivity] = useState(null);
    const [showCreateModal, setShowCreateModal] = useState(false);

    // Handle toggle navigation
    const handleViewToggle = (option) => {
        if (option === 'Community') {
            navigate('/community');
        }
    };

    useEffect(() => {
        fetchRequests();
    }, [selectedActivity, user]);

    const fetchRequests = async () => {
        setLoading(true);
        try {
            let query = supabase.from('partner_requests').select('*').gt('activity_time', new Date().toISOString()).order('created_at', { ascending: false });
            if (selectedActivity) query = query.eq('activity', selectedActivity);

            const { data: requestsData, error } = await query;
            if (error) throw error;

            if (!requestsData?.length) { setRequests([]); setLoading(false); return; }

            const userIds = [...new Set(requestsData.map(r => r.user_id))];
            const { data: profiles } = await supabase.from('profiles').select('id, full_name, course, year, gender, avatar_url').in('id', userIds);
            const profilesMap = {};
            profiles?.forEach(p => { profilesMap[p.id] = p; });

            const requestIds = requestsData.map(r => r.id);
            const { data: connections } = await supabase.from('partner_connections').select('request_id, connected_user_id').in('request_id', requestIds);
            const connectionsMap = {};
            connections?.forEach(c => { connectionsMap[c.request_id] = c.connected_user_id; });

            let formatted = requestsData.map(req => ({
                ...req,
                profile: profilesMap[req.user_id] || {},
                isOwn: user?.id === req.user_id,
                connectedUserId: connectionsMap[req.id] || null,
                isConnected: connectionsMap[req.id] === user?.id,
                isTaken: !!connectionsMap[req.id] && connectionsMap[req.id] !== user?.id
            }));

            const userGender = user?.gender?.toLowerCase();
            setRequests(sortByGender(formatted, userGender));
        } catch (error) {
            console.error('Error:', error);
        } finally {
            setLoading(false);
        }
    };

    const sortByGender = (requests, userGender) => {
        return requests.sort((a, b) => {
            const aOpp = isOpposite(a.profile.gender, userGender);
            const bOpp = isOpposite(b.profile.gender, userGender);
            if (aOpp && !bOpp) return -1;
            if (!aOpp && bOpp) return 1;
            return new Date(b.created_at) - new Date(a.created_at);
        });
    };

    const isOpposite = (rg, ug) => {
        const r = rg?.toLowerCase(), u = ug?.toLowerCase();
        if (u === 'male' || u === 'm') return r === 'female' || r === 'f';
        if (u === 'female' || u === 'f') return r === 'male' || r === 'm';
        return false;
    };

    const handleCreate = async (data) => {
        if (!user) return;
        const { error } = await supabase.from('partner_requests').insert({ user_id: user.id, activity: data.activity, activity_time: data.activityTime, note: data.note || null });
        if (error) { alert('Failed: ' + error.message); return; }
        setShowCreateModal(false);
        fetchRequests();
    };

    const handleConnect = async (id) => {
        const { error } = await supabase.from('partner_connections').insert({ request_id: id, connected_user_id: user.id });
        if (error) { alert('Failed: ' + error.message); return; }
        fetchRequests();
    };

    const handleDisconnect = async (id) => {
        await supabase.from('partner_connections').delete().eq('request_id', id);
        fetchRequests();
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this request?')) return;
        await supabase.from('partner_requests').delete().eq('id', id);
        fetchRequests();
    };

    const openChat = () => navigate('/confessions?view=Chats');

    const getLabel = (id) => ACTIVITIES.find(a => a.id === id)?.label || id;
    const getIcon = (id) => {
        const IconComponent = Icons[id];
        return IconComponent ? <IconComponent /> : null;
    };

    const formatTime = (ts) => {
        const d = new Date(ts), today = new Date(), tmr = new Date(today);
        tmr.setDate(tmr.getDate() + 1);
        const t = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
        if (d.toDateString() === today.toDateString()) return `Today, ${t}`;
        if (d.toDateString() === tmr.toDateString()) return `Tomorrow, ${t}`;
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + `, ${t}`;
    };

    return (
        <div className="partner-page container">
            <header className="partner-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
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
                <h1 className="title-display" style={{ margin: 0 }}>People</h1>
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
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                </button>
            </header>
            <CapsuleToggle options={['People', 'Community']} activeOption={'People'} onToggle={handleViewToggle} />

            <>
                <div className="activity-filter">
                    <div className="activity-grid">
                        {ACTIVITIES.map(({ id, label }) => (
                            <button key={id} onClick={() => setSelectedActivity(selectedActivity === id ? null : id)} className={`activity-btn ${selectedActivity === id ? 'active' : ''}`}>
                                {getIcon(id)}
                                <span>{label}</span>
                            </button>
                        ))}
                    </div>
                </div>

                <button onClick={() => setShowCreateModal(true)} className="create-btn">
                    <Plus size={18} />
                    <span>Find Partner</span>
                </button>

                {loading ? (
                    <p className="loading-text">Loading...</p>
                ) : requests.length === 0 ? (
                    <div className="empty-state">
                        <Users size={40} />
                        <p>No partner requests yet.</p>
                    </div>
                ) : (
                    <div className="requests-list">
                        {requests.map((req, i) => (
                            <React.Fragment key={req.id}>
                                <RequestCard r={req} onConnect={() => handleConnect(req.id)} onDisconnect={() => handleDisconnect(req.id)} onDelete={() => handleDelete(req.id)} onChat={openChat} formatTime={formatTime} getLabel={getLabel} getIcon={getIcon} getFriendshipStatus={getFriendshipStatus} sendFriendRequest={sendFriendRequest} navigate={navigate} />
                                {(i + 1) % 3 === 0 && <AdCard variant="feed" />}
                            </React.Fragment>
                        ))}
                    </div>
                )}
            </>

            {showCreateModal && <CreateModal activities={ACTIVITIES} getIcon={getIcon} onSubmit={handleCreate} onClose={() => setShowCreateModal(false)} />}
        </div >
    );
};

const RequestCard = ({ r, onConnect, onDisconnect, onDelete, onChat, formatTime, getLabel, getIcon, getFriendshipStatus, sendFriendRequest, navigate }) => {
    const { profile, isOwn, isConnected, isTaken, connectedUserId } = r;
    const friendStatus = getFriendshipStatus ? getFriendshipStatus(r.user_id) : 'none';

    const handleAddFriend = (e) => {
        e.stopPropagation();
        if (sendFriendRequest) sendFriendRequest(r.user_id);
    };

    return (
        <div className={`request-card ${isOwn ? 'own' : ''}`}>
            <div className="card-top">
                <div className="user-row" onClick={() => navigate && navigate(`/profile/${profile.username || r.user_id}`)} style={{ cursor: 'pointer' }}>
                    <div className="avatar">{profile.avatar_url ? <img src={profile.avatar_url} alt="" /> : <User size={20} />}</div>
                    <div className="user-info">
                        <span className="name">{profile.full_name || 'Anonymous'}</span>
                        <span className="meta">{profile.course} • {profile.year}</span>
                    </div>
                </div>
                <div className="activity-tag">{getIcon(r.activity)}<span>{getLabel(r.activity)}</span></div>
            </div>

            {r.note && <p className="note">{r.note}</p>}

            <div className="card-bottom">
                <div className="time"><Clock size={14} /><span>{formatTime(r.activity_time)}</span></div>
                <div className="actions">
                    {/* Friend button for non-own requests */}
                    {!isOwn && friendStatus !== 'friends' && (
                        <button
                            onClick={handleAddFriend}
                            className={`btn-icon ${friendStatus === 'pending_sent' ? 'pending' : ''}`}
                            title={friendStatus === 'pending_sent' ? 'Request sent' : 'Add friend'}
                            disabled={friendStatus === 'pending_sent'}
                            style={{ marginRight: '4px', opacity: friendStatus === 'pending_sent' ? 0.6 : 1 }}
                        >
                            {friendStatus === 'pending_sent' ? <UserCheck size={14} /> : <UserPlus size={14} />}
                        </button>
                    )}
                    {isOwn ? (
                        <>
                            {connectedUserId && <button onClick={onChat} className="btn-chat"><MessageCircle size={14} />Chat</button>}
                            <button onClick={onDelete} className="btn-icon danger"><X size={16} /></button>
                        </>
                    ) : isConnected ? (
                        <>
                            <button onClick={onChat} className="btn-chat"><MessageCircle size={14} />Chat</button>
                            <button onClick={onDisconnect} className="btn-icon danger"><LogOut size={14} /></button>
                        </>
                    ) : isTaken ? (
                        <span className="taken">Taken</span>
                    ) : (
                        <button onClick={onConnect} className="btn-primary-sm">Connect</button>
                    )}
                </div>
            </div>
        </div>
    );
};

const CreateModal = ({ activities, getIcon, onSubmit, onClose }) => {
    const [activity, setActivity] = useState('');
    const [date, setDate] = useState(null);
    const [hour, setHour] = useState(12);
    const [minute, setMinute] = useState('00');
    const [period, setPeriod] = useState('PM');
    const [note, setNote] = useState('');
    const [showCal, setShowCal] = useState(false);
    const [showTime, setShowTime] = useState(false);
    const [month, setMonth] = useState(new Date().getMonth());
    const [year, setYear] = useState(new Date().getFullYear());

    const submit = (e) => {
        e.preventDefault();
        if (!activity || !date) return;
        let h = hour;
        if (period === 'PM' && h !== 12) h += 12;
        if (period === 'AM' && h === 12) h = 0;
        const dt = new Date(date);
        dt.setHours(h, parseInt(minute), 0, 0);
        if (dt <= new Date()) { alert('Select future time'); return; }
        onSubmit({ activity, activityTime: dt.toISOString(), note });
    };

    const days = () => {
        const first = new Date(year, month, 1).getDay();
        const count = new Date(year, month + 1, 0).getDate();
        const arr = [];
        for (let i = 0; i < first; i++) arr.push(null);
        for (let i = 1; i <= count; i++) arr.push(i);
        return arr;
    };

    const isPast = (d) => { if (!d) return false; const dt = new Date(year, month, d), td = new Date(); td.setHours(0, 0, 0, 0); return dt < td; };
    const isToday = (d) => { const t = new Date(); return t.getDate() === d && t.getMonth() === month && t.getFullYear() === year; };
    const isSel = (d) => date?.getDate() === d && date?.getMonth() === month && date?.getFullYear() === year;

    return (
        <div className="modal-bg" onClick={onClose}>
            <div className="modal" onClick={e => e.stopPropagation()}>
                <div className="modal-head"><h3>Find a Partner</h3><button onClick={onClose}><X size={20} /></button></div>

                <form onSubmit={submit}>
                    <label>Activity</label>
                    <div className="activity-select">
                        {activities.map(({ id, label }) => (
                            <button key={id} type="button" onClick={() => setActivity(id)} className={activity === id ? 'sel' : ''}>{getIcon(id)}<span>{label}</span></button>
                        ))}
                    </div>

                    <label>When</label>
                    <div className="dt-row">
                        <button type="button" onClick={() => { setShowCal(!showCal); setShowTime(false); }} className="dt-btn">{date ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Select Date'}</button>
                        <button type="button" onClick={() => { setShowTime(!showTime); setShowCal(false); }} className="dt-btn">{hour}:{minute} {period}</button>
                    </div>

                    {showCal && (
                        <div className="calendar">
                            <div className="cal-head">
                                <select value={month} onChange={e => setMonth(+e.target.value)}>{MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}</select>
                                <select value={year} onChange={e => setYear(+e.target.value)}>{YEARS.map(y => <option key={y} value={y}>{y}</option>)}</select>
                                <button type="button" onClick={() => setShowCal(false)}><X size={14} /></button>
                            </div>
                            <div className="cal-grid">
                                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i} className="cal-hdr">{d}</span>)}
                                {days().map((d, i) => <button key={i} type="button" disabled={!d || isPast(d)} onClick={() => { setDate(new Date(year, month, d)); setShowCal(false); }} className={`cal-day ${!d ? 'empty' : ''} ${isPast(d) ? 'past' : ''} ${isToday(d) ? 'today' : ''} ${isSel(d) ? 'sel' : ''}`}>{d || ''}</button>)}
                            </div>
                        </div>
                    )}

                    {showTime && (
                        <div className="time-picker">
                            <div className="time-cols">
                                <div className="time-col"><span>Hr</span><div className="time-opts">{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(h => <button key={h} type="button" onClick={() => setHour(h)} className={hour === h ? 'sel' : ''}>{h}</button>)}</div></div>
                                <div className="time-col"><span>Min</span><div className="time-opts">{['00', '15', '30', '45'].map(m => <button key={m} type="button" onClick={() => setMinute(m)} className={minute === m ? 'sel' : ''}>{m}</button>)}</div></div>
                                <div className="time-col"><span>Period</span><div className="time-opts">{['AM', 'PM'].map(p => <button key={p} type="button" onClick={() => setPeriod(p)} className={period === p ? 'sel' : ''}>{p}</button>)}</div></div>
                            </div>
                            <button type="button" onClick={() => setShowTime(false)} className="time-done">Done</button>
                        </div>
                    )}

                    <label>Note (optional)</label>
                    <textarea value={note} onChange={e => setNote(e.target.value.slice(0, 200))} placeholder="Any details..." rows={2} />
                    <span className="char">{note.length}/200</span>

                    <button type="submit" className="submit-btn" disabled={!activity || !date}>Create Request</button>
                </form>
            </div>
        </div>
    );
};

export default PartnerFinder;
