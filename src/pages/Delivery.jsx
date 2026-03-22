import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useFriends } from '../context/FriendsContext';
import { Package, Utensils, FileText, Box, Plus, X, Clock, MessageCircle, User, LogOut, MapPin, ChevronDown, UserPlus, UserCheck } from 'lucide-react';
import AdCard from '../components/Ad/AdCard';
import CapsuleToggle from '../components/CapsuleToggle';
import './Delivery.css';

const CATEGORIES = [
    { id: 'food_pickup', label: 'Food Pickup', icon: Utensils },
    { id: 'food_order', label: 'Food Order', icon: Utensils },
    { id: 'parcel_pickup', label: 'Parcel', icon: Package },
    { id: 'document_pickup', label: 'Document', icon: FileText },
];

const LOCATIONS = [
    { id: 'gate_2', label: 'Gate No. 2' },
    { id: 'gate_3', label: 'Gate No. 3' },
    { id: 'food_outlet', label: 'Food Outlet / Vending' },
];

const REWARD_SECTIONS = [0, 100, 200, 300, 400];

const getCategoryIcon = (id, size = 18) => {
    const category = CATEGORIES.find((c) => c.id === id);
    const IconComponent = category?.icon;
    return IconComponent ? <IconComponent size={size} /> : null;
};

const Delivery = () => {
    const { user } = useAuth();
    const { getFriendshipStatus, sendFriendRequest } = useFriends();
    const navigate = useNavigate();
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedCategory, setSelectedCategory] = useState(null);
    const [showCreateModal, setShowCreateModal] = useState(false);

    // Handle toggle navigation
    const handleViewToggle = (option) => {
        if (option === 'Marketplace') {
            navigate('/marketplace');
        }
    };

    useEffect(() => {
        fetchRequests();
    }, [selectedCategory, user]);

    const fetchRequests = async () => {
        setLoading(true);
        try {
            let query = supabase
                .from('delivery_requests')
                .select('*')
                .gt('delivery_time', new Date().toISOString())
                .order('created_at', { ascending: false });

            if (selectedCategory) query = query.eq('category', selectedCategory);

            const { data: requestsData, error } = await query;
            if (error) throw error;

            if (!requestsData?.length) { setRequests([]); setLoading(false); return; }

            const userIds = [...new Set(requestsData.map(r => r.user_id))];
            const { data: profiles } = await supabase
                .from('profiles')
                .select('id, full_name, course, year, gender, avatar_url')
                .in('id', userIds);
            const profilesMap = {};
            profiles?.forEach(p => { profilesMap[p.id] = p; });

            const requestIds = requestsData.map(r => r.id);
            const { data: connections } = await supabase
                .from('delivery_connections')
                .select('request_id, connected_user_id')
                .in('request_id', requestIds);
            const connectionsMap = {};
            connections?.forEach(c => { connectionsMap[c.request_id] = c.connected_user_id; });

            const formatted = requestsData.map(req => ({
                ...req,
                profile: profilesMap[req.user_id] || {},
                isOwn: user?.id === req.user_id,
                connectedUserId: connectionsMap[req.id] || null,
                isConnected: connectionsMap[req.id] === user?.id,
                isTaken: !!connectionsMap[req.id] && connectionsMap[req.id] !== user?.id
            }));

            setRequests(formatted);
        } catch (error) {
            console.error('Error:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleCreate = async (data) => {
        if (!user) return;
        const { error } = await supabase.from('delivery_requests').insert({
            user_id: user.id,
            category: data.category,
            pickup_location: data.location,
            item_description: data.item,
            reward_amount: data.reward,
            note: data.note || null,
            delivery_time: data.deliveryTime
        });
        if (error) {
            if (error.message.includes('Daily limit')) {
                alert('You can only post 5 delivery requests per day.');
            } else {
                alert('Failed: ' + error.message);
            }
            return;
        }
        setShowCreateModal(false);
        fetchRequests();
    };

    const handleConnect = async (id) => {
        const { error } = await supabase.from('delivery_connections').insert({
            request_id: id,
            connected_user_id: user.id
        });
        if (error) { alert('Failed: ' + error.message); return; }
        fetchRequests();
    };

    const handleDisconnect = async (id) => {
        await supabase.from('delivery_connections').delete().eq('request_id', id);
        fetchRequests();
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this request?')) return;
        await supabase.from('delivery_requests').delete().eq('id', id);
        fetchRequests();
    };

    const openChat = () => navigate('/confessions?view=Chats');

    const getCategoryLabel = (id) => CATEGORIES.find(c => c.id === id)?.label || id;
    const getLocationLabel = (id) => LOCATIONS.find(l => l.id === id)?.label || id;

    const formatTime = (ts) => {
        const d = new Date(ts);
        return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    };

    return (
        <div className="delivery-page container">
            <header className="delivery-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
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
                <h1 className="title-display" style={{ margin: 0 }}>Market</h1>
                <div style={{ width: '40px' }}></div>
            </header>
            <CapsuleToggle options={['Delivery', 'Marketplace']} activeOption={'Delivery'} onToggle={handleViewToggle} />

            <>
                <div className="category-filter">
                    {CATEGORIES.map(({ id, label }) => (
                        <button
                            key={id}
                            onClick={() => setSelectedCategory(selectedCategory === id ? null : id)}
                            className={`category-btn ${selectedCategory === id ? 'active' : ''}`}
                        >
                            {getCategoryIcon(id)}
                            <span>{label}</span>
                        </button>
                    ))}
                </div>

                <button onClick={() => setShowCreateModal(true)} className="create-btn">
                    <Plus size={18} />
                    <span>New Request</span>
                </button>

                {loading ? (
                    <p className="loading-text">Loading...</p>
                ) : requests.length === 0 ? (
                    <div className="empty-state">
                        <Package size={40} />
                        <p>No delivery requests yet.</p>
                    </div>
                ) : (
                    <div className="requests-list">
                        {requests.map((req, i) => (
                            <React.Fragment key={req.id}>
                                <RequestCard
                                    r={req}
                                    getCategoryLabel={getCategoryLabel}
                                    getLocationLabel={getLocationLabel}
                                    formatTime={formatTime}
                                    onConnect={() => handleConnect(req.id)}
                                    onDisconnect={() => handleDisconnect(req.id)}
                                    onDelete={() => handleDelete(req.id)}
                                    onChat={openChat}
                                    getFriendshipStatus={getFriendshipStatus}
                                    sendFriendRequest={sendFriendRequest}
                                    navigate={navigate}
                                />
                                {(i + 1) % 3 === 0 && <AdCard variant="feed" />}
                            </React.Fragment>
                        ))}
                    </div>
                )}
            </>

            {showCreateModal && (
                <CreateModal
                    onSubmit={handleCreate}
                    onClose={() => setShowCreateModal(false)}
                />
            )}
        </div>
    );
};

const RequestCard = ({ r, getCategoryLabel, getLocationLabel, formatTime, onConnect, onDisconnect, onDelete, onChat, getFriendshipStatus, sendFriendRequest, navigate }) => {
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
                    <div className="avatar">
                        {profile.avatar_url ? <img src={profile.avatar_url} alt="" /> : <User size={20} />}
                    </div>
                    <div className="user-info">
                        <span className="name">{profile.full_name || 'Anonymous'}</span>
                        <span className="meta">{profile.course} • {profile.year}</span>
                    </div>
                </div>
                <div className="category-tag">
                    <span>{getCategoryLabel(r.category)}</span>
                </div>
            </div>

            <h3 className="item-desc">{r.item_description}</h3>

            <div className="location-row">
                <MapPin size={14} />
                <span>{getLocationLabel(r.pickup_location)}</span>
            </div>

            {r.note && <p className="note">{r.note}</p>}

            <div className="card-bottom">
                <div className="card-meta">
                    <span className="reward">₹{r.reward_amount}</span>
                    <span className="time"><Clock size={14} />{formatTime(r.delivery_time)}</span>
                </div>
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
                        <button onClick={onConnect} className="btn-primary-sm">Accept</button>
                    )}
                </div>
            </div>
        </div>
    );
};

const CreateModal = ({ onSubmit, onClose }) => {
    const [category, setCategory] = useState('');
    const [location, setLocation] = useState('');
    const [item, setItem] = useState('');
    const [note, setNote] = useState('');
    const [hour, setHour] = useState(12);
    const [minute, setMinute] = useState(0);
    const [period, setPeriod] = useState('PM');
    const [showTime, setShowTime] = useState(false);

    // Reward slider
    const [rewardSection, setRewardSection] = useState(0);
    const [rewardValue, setRewardValue] = useState(0);

    const submit = (e) => {
        e.preventDefault();
        if (!category || !location || !item.trim()) return;

        // Build delivery time for today
        const today = new Date();
        let h = hour;
        if (period === 'PM' && h !== 12) h += 12;
        if (period === 'AM' && h === 12) h = 0;
        today.setHours(h, minute, 0, 0);

        if (today <= new Date()) {
            alert('Please select a future time');
            return;
        }

        onSubmit({
            category,
            location,
            item: item.trim(),
            note: note.trim() || null,
            reward: rewardValue,
            deliveryTime: today.toISOString()
        });
    };

    return (
        <div className="modal-bg" onClick={onClose}>
            <div className="modal" onClick={e => e.stopPropagation()}>
                <div className="modal-head">
                    <h3>New Delivery Request</h3>
                    <button onClick={onClose}><X size={20} /></button>
                </div>

                <form onSubmit={submit}>
                    <label>Category</label>
                    <div className="category-select">
                        {CATEGORIES.map(({ id, label }) => (
                            <button
                                key={id}
                                type="button"
                                onClick={() => setCategory(id)}
                                className={category === id ? 'sel' : ''}
                            >
                                {getCategoryIcon(id)}
                                <span>{label}</span>
                            </button>
                        ))}
                    </div>

                    <label>Pickup Location</label>
                    <div className="dropdown-wrap">
                        <select
                            value={location}
                            onChange={e => setLocation(e.target.value)}
                            className="location-dropdown"
                            required
                        >
                            <option value="">Select location...</option>
                            {LOCATIONS.map(({ id, label }) => (
                                <option key={id} value={id}>{label}</option>
                            ))}
                        </select>
                        <ChevronDown size={16} className="dropdown-icon" />
                    </div>

                    <label>Item Description</label>
                    <textarea
                        value={item}
                        onChange={e => setItem(e.target.value.slice(0, 200))}
                        placeholder="What do you need picked up?"
                        rows={2}
                        required
                    />
                    <span className="char">{item.length}/200</span>

                    <label>Pickup Time (Today)</label>
                    <button
                        type="button"
                        onClick={() => setShowTime(!showTime)}
                        className="dt-btn"
                    >
                        {hour}:{minute.toString().padStart(2, '0')} {period}
                    </button>

                    {showTime && (
                        <div className="time-picker">
                            <div className="time-cols">
                                <div className="time-col">
                                    <span>Hour</span>
                                    <div className="time-opts">
                                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(h => (
                                            <button key={h} type="button" onClick={() => setHour(h)} className={hour === h ? 'sel' : ''}>{h}</button>
                                        ))}
                                    </div>
                                </div>
                                <div className="time-col">
                                    <span>Min</span>
                                    <div className="time-opts minute-opts">
                                        {Array.from({ length: 60 }, (_, i) => (
                                            <button
                                                key={i}
                                                type="button"
                                                onClick={() => setMinute(i)}
                                                className={minute === i ? 'sel' : ''}
                                            >
                                                {i.toString().padStart(2, '0')}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div className="time-col">
                                    <span>AM/PM</span>
                                    <div className="time-opts">
                                        {['AM', 'PM'].map(p => (
                                            <button key={p} type="button" onClick={() => setPeriod(p)} className={period === p ? 'sel' : ''}>{p}</button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                            <button type="button" onClick={() => setShowTime(false)} className="time-done">Done</button>
                        </div>
                    )}

                    <label>Reward</label>
                    <div className="reward-section-btns">
                        {REWARD_SECTIONS.map(s => (
                            <button
                                key={s}
                                type="button"
                                onClick={() => { setRewardSection(s); setRewardValue(s); }}
                                className={rewardSection === s ? 'sel' : ''}
                            >
                                ₹{s}-{s + 100}
                            </button>
                        ))}
                    </div>
                    <div className="reward-slider">
                        <input
                            type="range"
                            min={rewardSection}
                            max={Math.min(rewardSection + 100, 500)}
                            step={10}
                            value={rewardValue}
                            onChange={e => setRewardValue(parseInt(e.target.value))}
                        />
                        <span className="reward-value">₹{rewardValue}</span>
                    </div>

                    <label>Note (optional)</label>
                    <textarea
                        value={note}
                        onChange={e => setNote(e.target.value.slice(0, 200))}
                        placeholder="Any additional details..."
                        rows={2}
                    />
                    <span className="char">{note.length}/200</span>

                    <button type="submit" className="submit-btn" disabled={!category || !location || !item.trim()}>
                        Post Request
                    </button>
                </form>
            </div>
        </div>
    );
};

export default Delivery;
