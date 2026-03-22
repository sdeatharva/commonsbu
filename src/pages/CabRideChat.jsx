import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import {
    ChevronLeft, Send, MapPin, Clock, Users, IndianRupee,
    User, ArrowRight, Loader2, MoreVertical, X
} from 'lucide-react';
import OptimizedImage from '../components/Common/OptimizedImage';
import './CabRideChat.css';

// Location helper
const LOCATIONS = [
    { id: 'campus', label: 'Campus' },
    { id: 'ndls_station', label: 'NDLS Railway Station' },
    { id: 'anand_vihar', label: 'Anand Vihar ISBT' },
    { id: 'igi_airport', label: 'IGI Airport' },
    { id: 'greater_noida', label: 'Greater Noida' },
    { id: 'noida', label: 'Noida Sector 18' },
    { id: 'other', label: 'Other' },
];

const getLocationLabel = (id, customText) => {
    if (id === 'other' && customText) return customText;
    return LOCATIONS.find(l => l.id === id)?.label || id;
};

const CabRideChat = () => {
    const { rideId } = useParams();
    const { user } = useAuth();
    const navigate = useNavigate();
    const messagesEndRef = useRef(null);

    // State
    const [ride, setRide] = useState(null);
    const [participants, setParticipants] = useState([]);
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [showInfo, setShowInfo] = useState(false);

    // Fetch ride details
    const fetchRide = useCallback(async () => {
        try {
            const { data: rideData, error } = await supabase
                .from('cab_rides')
                .select('*')
                .eq('id', rideId)
                .single();
            if (error) throw error;

            // Get creator profile
            const { data: creatorProfile } = await supabase
                .from('profiles')
                .select('id, full_name, username, avatar_url, course, year')
                .eq('id', rideData.creator_id)
                .single();

            setRide({ ...rideData, creator: creatorProfile });
        } catch (error) {
            console.error('Error fetching ride:', error);
            navigate('/cabs');
        }
    }, [rideId, navigate]);

    // Fetch participants
    const fetchParticipants = useCallback(async () => {
        try {
            const { data: passengerData } = await supabase
                .from('cab_ride_passengers')
                .select('user_id')
                .eq('ride_id', rideId);

            if (!passengerData?.length) {
                setParticipants([]);
                return;
            }

            const userIds = passengerData.map(p => p.user_id);
            const { data: profiles } = await supabase
                .from('profiles')
                .select('id, full_name, username, avatar_url')
                .in('id', userIds);

            setParticipants(profiles || []);
        } catch (error) {
            console.error('Error fetching participants:', error);
        }
    }, [rideId]);

    // Fetch messages
    const fetchMessages = useCallback(async () => {
        try {
            const { data, error } = await supabase
                .from('cab_ride_messages')
                .select('*')
                .eq('ride_id', rideId)
                .order('created_at', { ascending: true });

            if (error) throw error;

            // Get sender profiles
            const senderIds = [...new Set(data.map(m => m.sender_id))];
            const { data: profiles } = await supabase
                .from('profiles')
                .select('id, full_name, avatar_url')
                .in('id', senderIds);

            const profilesMap = {};
            profiles?.forEach(p => { profilesMap[p.id] = p; });

            const messagesWithSenders = data.map(m => ({
                ...m,
                sender: profilesMap[m.sender_id] || { full_name: 'Unknown' }
            }));

            setMessages(messagesWithSenders);
        } catch (error) {
            console.error('Error fetching messages:', error);
        }
    }, [rideId]);

    // Initial load
    useEffect(() => {
        const loadData = async () => {
            setLoading(true);
            await Promise.all([fetchRide(), fetchParticipants(), fetchMessages()]);
            setLoading(false);
        };
        if (user) loadData();
    }, [user, fetchRide, fetchParticipants, fetchMessages]);

    // Real-time subscription for messages
    useEffect(() => {
        if (!user || !rideId) return;

        const channel = supabase
            .channel(`cab-ride-${rideId}`)
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'cab_ride_messages',
                filter: `ride_id=eq.${rideId}`
            }, async (payload) => {
                // Get sender profile
                const { data: sender } = await supabase
                    .from('profiles')
                    .select('id, full_name, avatar_url')
                    .eq('id', payload.new.sender_id)
                    .single();

                setMessages(prev => [...prev, {
                    ...payload.new,
                    sender: sender || { full_name: 'Unknown' }
                }]);
            })
            .subscribe();

        return () => supabase.removeChannel(channel);
    }, [user, rideId]);

    // Scroll to bottom on new messages
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // Send message
    const handleSend = async () => {
        if (!newMessage.trim() || sending) return;

        setSending(true);
        try {
            const { error } = await supabase
                .from('cab_ride_messages')
                .insert({
                    ride_id: rideId,
                    sender_id: user.id,
                    content: newMessage.trim()
                });
            if (error) throw error;
            setNewMessage('');
        } catch (error) {
            alert('Failed to send: ' + error.message);
        } finally {
            setSending(false);
        }
    };

    // Format time
    const formatMessageTime = (ts) => {
        const d = new Date(ts);
        return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    };

    const formatRideTime = (ts) => {
        const d = new Date(ts);
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
        if (d.toDateString() === today.toDateString()) return `Today, ${time}`;
        if (d.toDateString() === tomorrow.toDateString()) return `Tomorrow, ${time}`;
        return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) + `, ${time}`;
    };

    if (loading) {
        return (
            <div className="cab-chat-loading">
                <Loader2 size={32} className="animate-spin" />
            </div>
        );
    }

    if (!ride) return null;

    const costPerPerson = Math.ceil(ride.estimated_cost / (ride.current_passengers + 1));

    return (
        <div className="cab-chat-page">
            {/* Header */}
            <header className="chat-header">
                <button onClick={() => navigate('/cabs')} className="back-btn">
                    <ChevronLeft size={24} />
                </button>
                <div className="header-info" onClick={() => setShowInfo(true)}>
                    <div className="route-preview">
                        <span>{getLocationLabel(ride.source, ride.source_custom)}</span>
                        <ArrowRight size={14} />
                        <span>{getLocationLabel(ride.destination, ride.destination_custom)}</span>
                    </div>
                    <div className="header-meta">
                        <Clock size={12} />
                        <span>{formatRideTime(ride.departure_time)}</span>
                        <span>•</span>
                        <Users size={12} />
                        <span>{ride.current_passengers}/{ride.max_passengers}</span>
                    </div>
                </div>
                <button onClick={() => setShowInfo(!showInfo)} className="info-btn">
                    <MoreVertical size={20} />
                </button>
            </header>

            {/* Messages */}
            <div className="messages-container">
                {messages.length === 0 ? (
                    <div className="empty-messages">
                        <p>No messages yet. Say hi to your co-passengers! 👋</p>
                    </div>
                ) : (
                    messages.map(msg => {
                        const isOwn = msg.sender_id === user.id;
                        return (
                            <div key={msg.id} className={`message ${isOwn ? 'own' : ''}`}>
                                {!isOwn && (
                                    <div className="message-avatar">
                                        {msg.sender.avatar_url ? (
                                            <OptimizedImage src={msg.sender.avatar_url} alt="" />
                                        ) : (
                                            <User size={16} />
                                        )}
                                    </div>
                                )}
                                <div className="message-content">
                                    {!isOwn && <span className="sender-name">{msg.sender.full_name}</span>}
                                    <p>{msg.content}</p>
                                    <span className="message-time">{formatMessageTime(msg.created_at)}</span>
                                </div>
                            </div>
                        );
                    })
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="message-input-container">
                <input
                    type="text"
                    placeholder="Type a message..."
                    value={newMessage}
                    onChange={e => setNewMessage(e.target.value)}
                    onKeyPress={e => e.key === 'Enter' && handleSend()}
                />
                <button onClick={handleSend} disabled={sending || !newMessage.trim()} className="send-btn">
                    {sending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                </button>
            </div>

            {/* Ride Info Modal */}
            {showInfo && (
                <div className="modal-bg" onClick={() => setShowInfo(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-head">
                            <h3>Ride Details</h3>
                            <button onClick={() => setShowInfo(false)}><X size={20} /></button>
                        </div>

                        {/* Route */}
                        <div className="route-full">
                            <div className="location">
                                <MapPin size={16} />
                                <span>{getLocationLabel(ride.source, ride.source_custom)}</span>
                            </div>
                            <div className="arrow">↓</div>
                            <div className="location">
                                <MapPin size={16} />
                                <span>{getLocationLabel(ride.destination, ride.destination_custom)}</span>
                            </div>
                        </div>

                        {/* Stats */}
                        <div className="info-stats">
                            <div className="stat">
                                <Clock size={16} />
                                <span>{formatRideTime(ride.departure_time)}</span>
                            </div>
                            <div className="stat">
                                <IndianRupee size={16} />
                                <span>₹{costPerPerson}/person</span>
                            </div>
                            <div className="stat">
                                <Users size={16} />
                                <span>{ride.current_passengers}/{ride.max_passengers} passengers</span>
                            </div>
                        </div>

                        {ride.notes && (
                            <div className="info-notes">
                                <p>{ride.notes}</p>
                            </div>
                        )}

                        {/* Participants */}
                        <div className="info-section">
                            <label>Passengers</label>
                            <div className="participants-list">
                                {/* Creator first */}
                                <div
                                    className="participant"
                                    onClick={() => navigate(`/profile/${ride.creator.username || ride.creator_id}`)}
                                >
                                    <div className="avatar">
                                        {ride.creator.avatar_url ? (
                                            <OptimizedImage src={ride.creator.avatar_url} alt="" />
                                        ) : (
                                            <User size={16} />
                                        )}
                                    </div>
                                    <span>{ride.creator.full_name}</span>
                                    <span className="creator-badge">Creator</span>
                                </div>
                                {/* Other participants */}
                                {participants.filter(p => p.id !== ride.creator_id).map(p => (
                                    <div
                                        key={p.id}
                                        className="participant"
                                        onClick={() => navigate(`/profile/${p.username || p.id}`)}
                                    >
                                        <div className="avatar">
                                            {p.avatar_url ? (
                                                <OptimizedImage src={p.avatar_url} alt="" />
                                            ) : (
                                                <User size={16} />
                                            )}
                                        </div>
                                        <span>{p.full_name}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CabRideChat;
