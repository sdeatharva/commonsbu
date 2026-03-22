import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useFriends } from '../context/FriendsContext';
import {
    Car, Plus, X, Clock, MessageCircle, Users, MapPin,
    ChevronLeft, Search, User, IndianRupee, UserPlus, UserCheck,
    Calendar, ArrowRight, Loader2
} from 'lucide-react';
import CapsuleToggle from '../components/CapsuleToggle';
import OptimizedImage from '../components/Common/OptimizedImage';
import './CabSharing.css';

// Predefined locations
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

const CabSharing = () => {
    const { user } = useAuth();
    const { getFriendshipStatus, sendFriendRequest } = useFriends();
    const navigate = useNavigate();

    // State
    const [rides, setRides] = useState([]);
    const [loading, setLoading] = useState(true);
    const [view, setView] = useState('Rides'); // Rides or My Rides
    const [filterLocation, setFilterLocation] = useState(null);
    const [showCreateModal, setShowCreateModal] = useState(false);

    // Fetch rides
    const fetchRides = useCallback(async () => {
        setLoading(true);
        try {
            let query = supabase
                .from('cab_rides')
                .select('*')
                .in('status', ['open', 'full'])
                .gt('departure_time', new Date().toISOString())
                .order('departure_time', { ascending: true });

            // Filter by location
            if (filterLocation) {
                query = query.or(`source.eq.${filterLocation},destination.eq.${filterLocation}`);
            }

            // My Rides view
            if (view === 'My Rides') {
                // Get rides user created or joined
                const { data: passengerRides } = await supabase
                    .from('cab_ride_passengers')
                    .select('ride_id')
                    .eq('user_id', user.id);

                const joinedRideIds = passengerRides?.map(p => p.ride_id) || [];

                query = supabase
                    .from('cab_rides')
                    .select('*')
                    .or(`creator_id.eq.${user.id}${joinedRideIds.length ? `,id.in.(${joinedRideIds.join(',')})` : ''}`)
                    .in('status', ['open', 'full', 'locked', 'in_progress'])
                    .order('departure_time', { ascending: true });
            }

            const { data: ridesData, error } = await query;
            if (error) throw error;

            if (!ridesData?.length) {
                setRides([]);
                setLoading(false);
                return;
            }

            // Get creator profiles
            const creatorIds = [...new Set(ridesData.map(r => r.creator_id))];
            const { data: profiles } = await supabase
                .from('profiles')
                .select('id, full_name, username, course, year, avatar_url')
                .in('id', creatorIds);
            const profilesMap = {};
            profiles?.forEach(p => { profilesMap[p.id] = p; });

            // Get passengers for each ride
            const rideIds = ridesData.map(r => r.id);
            const { data: passengers } = await supabase
                .from('cab_ride_passengers')
                .select('ride_id, user_id')
                .in('ride_id', rideIds);

            const passengersMap = {};
            passengers?.forEach(p => {
                if (!passengersMap[p.ride_id]) passengersMap[p.ride_id] = [];
                passengersMap[p.ride_id].push(p.user_id);
            });

            // Format rides
            const formatted = ridesData.map(ride => ({
                ...ride,
                creator: profilesMap[ride.creator_id] || {},
                passengers: passengersMap[ride.id] || [],
                isOwn: user?.id === ride.creator_id,
                isJoined: passengersMap[ride.id]?.includes(user?.id) || false,
                costPerPerson: Math.ceil(ride.estimated_cost / (ride.current_passengers + 1))
            }));

            setRides(formatted);
        } catch (error) {
            console.error('Error fetching rides:', error);
        } finally {
            setLoading(false);
        }
    }, [user, view, filterLocation]);

    useEffect(() => {
        if (user) fetchRides();
    }, [user, fetchRides]);

    // Real-time subscription
    useEffect(() => {
        if (!user) return;

        const channel = supabase
            .channel('cab-rides-updates')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'cab_rides'
            }, () => fetchRides())
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'cab_ride_passengers'
            }, () => fetchRides())
            .subscribe();

        return () => supabase.removeChannel(channel);
    }, [user, fetchRides]);

    // Join ride
    const handleJoin = async (rideId) => {
        try {
            const { error } = await supabase
                .from('cab_ride_passengers')
                .insert({ ride_id: rideId, user_id: user.id });
            if (error) throw error;
            fetchRides();
        } catch (error) {
            alert('Failed to join: ' + error.message);
        }
    };

    // Leave ride
    const handleLeave = async (rideId) => {
        try {
            await supabase
                .from('cab_ride_passengers')
                .delete()
                .eq('ride_id', rideId)
                .eq('user_id', user.id);
            fetchRides();
        } catch (error) {
            alert('Failed to leave: ' + error.message);
        }
    };

    // Cancel ride (creator only)
    const handleCancel = async (rideId) => {
        if (!window.confirm('Cancel this ride?')) return;
        try {
            await supabase
                .from('cab_rides')
                .update({ status: 'cancelled' })
                .eq('id', rideId);
            fetchRides();
        } catch (error) {
            alert('Failed to cancel: ' + error.message);
        }
    };

    // Create ride
    const handleCreate = async (data) => {
        try {
            const { data: ride, error } = await supabase
                .from('cab_rides')
                .insert({
                    creator_id: user.id,
                    source: data.source,
                    source_custom: data.sourceCustom || null,
                    destination: data.destination,
                    destination_custom: data.destinationCustom || null,
                    departure_time: data.departureTime,
                    estimated_cost: data.cost,
                    max_passengers: data.maxPassengers,
                    notes: data.notes || null
                })
                .select()
                .single();

            if (error) throw error;

            // Auto-add creator as first passenger
            await supabase
                .from('cab_ride_passengers')
                .insert({ ride_id: ride.id, user_id: user.id });

            setShowCreateModal(false);
            fetchRides();
        } catch (error) {
            alert('Failed to create ride: ' + error.message);
        }
    };

    // Format time
    const formatTime = (ts) => {
        const d = new Date(ts);
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
        const date = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

        if (d.toDateString() === today.toDateString()) return `Today, ${time}`;
        if (d.toDateString() === tomorrow.toDateString()) return `Tomorrow, ${time}`;
        return `${date}, ${time}`;
    };

    // Open chat
    const openChat = (rideId) => {
        navigate(`/cab/${rideId}`);
    };

    // Handle view toggle
    const handleViewToggle = (option) => {
        setView(option);
    };

    return (
        <div className="cab-page container">
            {/* Header */}
            <header className="cab-header">
                <button onClick={() => navigate(-1)} className="back-btn" aria-label="Go back">
                    <ChevronLeft size={24} />
                </button>
                <h1 className="title-display">Cabs</h1>
                <button onClick={() => navigate('/search')} className="search-btn" aria-label="Search">
                    <Search size={22} />
                </button>
            </header>

            {/* View Toggle */}
            <CapsuleToggle
                options={['Rides', 'My Rides']}
                activeOption={view}
                onToggle={handleViewToggle}
            />

            {/* Location Filters */}
            <div className="location-filters">
                <button
                    className={`filter-chip ${!filterLocation ? 'active' : ''}`}
                    onClick={() => setFilterLocation(null)}
                >
                    All
                </button>
                {LOCATIONS.filter(l => l.id !== 'other').map(loc => (
                    <button
                        key={loc.id}
                        className={`filter-chip ${filterLocation === loc.id ? 'active' : ''}`}
                        onClick={() => setFilterLocation(filterLocation === loc.id ? null : loc.id)}
                    >
                        {loc.label}
                    </button>
                ))}
            </div>

            {/* Create Ride Button */}
            <button onClick={() => setShowCreateModal(true)} className="create-btn">
                <Plus size={18} />
                <span>Create Ride</span>
            </button>

            {/* Rides List */}
            {loading ? (
                <div className="loading-state">
                    <Loader2 size={32} className="animate-spin" />
                </div>
            ) : rides.length === 0 ? (
                <div className="empty-state">
                    <Car size={48} />
                    <h3>No rides available</h3>
                    <p>{view === 'My Rides' ? "You haven't created or joined any rides yet." : "Be the first to create a ride!"}</p>
                </div>
            ) : (
                <div className="rides-list">
                    {rides.map(ride => (
                        <RideCard
                            key={ride.id}
                            ride={ride}
                            onJoin={() => handleJoin(ride.id)}
                            onLeave={() => handleLeave(ride.id)}
                            onCancel={() => handleCancel(ride.id)}
                            onChat={() => openChat(ride.id)}
                            formatTime={formatTime}
                            navigate={navigate}
                            getFriendshipStatus={getFriendshipStatus}
                            sendFriendRequest={sendFriendRequest}
                        />
                    ))}
                </div>
            )}

            {/* Create Modal */}
            {showCreateModal && (
                <CreateRideModal
                    onSubmit={handleCreate}
                    onClose={() => setShowCreateModal(false)}
                />
            )}
        </div>
    );
};

// Ride Card Component
const RideCard = ({
    ride, onJoin, onLeave, onCancel, onChat, formatTime,
    navigate, getFriendshipStatus, sendFriendRequest
}) => {
    const { creator, isOwn, isJoined, costPerPerson, current_passengers, max_passengers } = ride;
    const isFull = current_passengers >= max_passengers;
    const friendStatus = getFriendshipStatus ? getFriendshipStatus(ride.creator_id) : 'none';

    const handleAddFriend = (e) => {
        e.stopPropagation();
        if (sendFriendRequest) sendFriendRequest(ride.creator_id);
    };

    return (
        <div className={`ride-card ${isOwn ? 'own' : ''}`}>
            {/* Creator Info */}
            <div className="ride-header">
                <div
                    className="creator-info"
                    onClick={() => navigate(`/profile/${creator.username || ride.creator_id}`)}
                >
                    <div className="avatar">
                        {creator.avatar_url ? (
                            <OptimizedImage src={creator.avatar_url} alt="" />
                        ) : (
                            <User size={20} />
                        )}
                    </div>
                    <div className="creator-details">
                        <span className="name">{creator.full_name || 'Anonymous'}</span>
                        <span className="meta">{creator.course} • {creator.year}</span>
                    </div>
                </div>
                {!isOwn && friendStatus !== 'friends' && (
                    <button
                        onClick={handleAddFriend}
                        className={`friend-btn ${friendStatus === 'pending_sent' ? 'pending' : ''}`}
                        disabled={friendStatus === 'pending_sent'}
                    >
                        {friendStatus === 'pending_sent' ? <UserCheck size={16} /> : <UserPlus size={16} />}
                    </button>
                )}
            </div>

            {/* Route */}
            <div className="ride-route">
                <div className="location source">
                    <MapPin size={16} />
                    <span>{getLocationLabel(ride.source, ride.source_custom)}</span>
                </div>
                <ArrowRight size={16} className="arrow" />
                <div className="location destination">
                    <MapPin size={16} />
                    <span>{getLocationLabel(ride.destination, ride.destination_custom)}</span>
                </div>
            </div>

            {/* Time */}
            <div className="ride-time">
                <Clock size={14} />
                <span>{formatTime(ride.departure_time)}</span>
            </div>

            {/* Notes */}
            {ride.notes && <p className="ride-notes">{ride.notes}</p>}

            {/* Stats & Actions */}
            <div className="ride-footer">
                <div className="ride-stats">
                    <div className="stat cost">
                        <IndianRupee size={14} />
                        <span>₹{costPerPerson}/person</span>
                    </div>
                    <div className="stat seats">
                        <Users size={14} />
                        <span>{current_passengers}/{max_passengers} seats</span>
                    </div>
                </div>
                <div className="ride-actions">
                    {isOwn ? (
                        <>
                            {(isJoined || current_passengers > 0) && (
                                <button onClick={onChat} className="btn-chat">
                                    <MessageCircle size={14} /> Chat
                                </button>
                            )}
                            <button onClick={onCancel} className="btn-cancel">
                                <X size={16} />
                            </button>
                        </>
                    ) : isJoined ? (
                        <>
                            <button onClick={onChat} className="btn-chat">
                                <MessageCircle size={14} /> Chat
                            </button>
                            <button onClick={onLeave} className="btn-leave">
                                Leave
                            </button>
                        </>
                    ) : isFull ? (
                        <span className="full-badge">Full</span>
                    ) : (
                        <button onClick={onJoin} className="btn-join">
                            Join Ride
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

// Create Ride Modal
const CreateRideModal = ({ onSubmit, onClose }) => {
    const [source, setSource] = useState('');
    const [sourceCustom, setSourceCustom] = useState('');
    const [destination, setDestination] = useState('');
    const [destinationCustom, setDestinationCustom] = useState('');
    const [date, setDate] = useState('');
    const [time, setTime] = useState('');
    const [cost, setCost] = useState('');
    const [maxPassengers, setMaxPassengers] = useState(3);
    const [notes, setNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!source || !destination || !date || !time || !cost) {
            alert('Please fill all required fields');
            return;
        }
        if (source === destination && source !== 'other') {
            alert('Source and destination cannot be the same');
            return;
        }

        const departureTime = new Date(`${date}T${time}`).toISOString();
        if (new Date(departureTime) <= new Date()) {
            alert('Departure time must be in the future');
            return;
        }

        setSubmitting(true);
        await onSubmit({
            source,
            sourceCustom: source === 'other' ? sourceCustom : null,
            destination,
            destinationCustom: destination === 'other' ? destinationCustom : null,
            departureTime,
            cost: parseInt(cost),
            maxPassengers,
            notes
        });
        setSubmitting(false);
    };

    // Set min date to today
    const today = new Date().toISOString().split('T')[0];

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h2>Create Ride</h2>
                    <button onClick={onClose} className="close-btn"><X size={20} /></button>
                </div>

                <form onSubmit={handleSubmit} className="create-form">
                    {/* Source */}
                    <div className="form-group">
                        <label>From *</label>
                        <select value={source} onChange={e => setSource(e.target.value)} required>
                            <option value="">Select pickup location</option>
                            {LOCATIONS.map(l => (
                                <option key={l.id} value={l.id}>{l.label}</option>
                            ))}
                        </select>
                        {source === 'other' && (
                            <input
                                type="text"
                                placeholder="Enter location"
                                value={sourceCustom}
                                onChange={e => setSourceCustom(e.target.value)}
                                required
                            />
                        )}
                    </div>

                    {/* Destination */}
                    <div className="form-group">
                        <label>To *</label>
                        <select value={destination} onChange={e => setDestination(e.target.value)} required>
                            <option value="">Select drop location</option>
                            {LOCATIONS.map(l => (
                                <option key={l.id} value={l.id}>{l.label}</option>
                            ))}
                        </select>
                        {destination === 'other' && (
                            <input
                                type="text"
                                placeholder="Enter location"
                                value={destinationCustom}
                                onChange={e => setDestinationCustom(e.target.value)}
                                required
                            />
                        )}
                    </div>

                    {/* Date & Time */}
                    <div className="form-row">
                        <div className="form-group">
                            <label>Date *</label>
                            <input
                                type="date"
                                value={date}
                                onChange={e => setDate(e.target.value)}
                                min={today}
                                required
                            />
                        </div>
                        <div className="form-group">
                            <label>Time *</label>
                            <input
                                type="time"
                                value={time}
                                onChange={e => setTime(e.target.value)}
                                required
                            />
                        </div>
                    </div>

                    {/* Cost & Passengers */}
                    <div className="form-row">
                        <div className="form-group">
                            <label>Total Cost (₹) *</label>
                            <input
                                type="number"
                                placeholder="e.g., 600"
                                value={cost}
                                onChange={e => setCost(e.target.value)}
                                min="1"
                                required
                            />
                        </div>
                        <div className="form-group">
                            <label>Max Passengers</label>
                            <select value={maxPassengers} onChange={e => setMaxPassengers(parseInt(e.target.value))}>
                                {[1, 2, 3, 4, 5, 6].map(n => (
                                    <option key={n} value={n}>{n}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Notes */}
                    <div className="form-group">
                        <label>Notes (optional)</label>
                        <textarea
                            placeholder="Any additional details..."
                            value={notes}
                            onChange={e => setNotes(e.target.value)}
                            rows={2}
                        />
                    </div>

                    {/* Submit */}
                    <button type="submit" className="submit-btn" disabled={submitting}>
                        {submitting ? <Loader2 size={18} className="animate-spin" /> : 'Create Ride'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default CabSharing;
