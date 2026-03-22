import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from './AuthContext';

const FriendsContext = createContext({});

export const FriendsProvider = ({ children }) => {
    const { user } = useAuth();

    const [friends, setFriends] = useState([]);
    const [pendingRequests, setPendingRequests] = useState([]);
    const [sentRequests, setSentRequests] = useState([]);
    const [loading, setLoading] = useState(true);

    // Fetch all friend data
    const fetchFriendData = useCallback(async () => {
        if (!user?.id) {
            setFriends([]);
            setPendingRequests([]);
            setSentRequests([]);
            setLoading(false);
            return;
        }

        try {
            // Fetch friendships
            const { data: friendships } = await supabase
                .from('friendships')
                .select('id, user_id_1, user_id_2, created_at')
                .or(`user_id_1.eq.${user.id},user_id_2.eq.${user.id}`);

            if (friendships?.length) {
                const friendIds = friendships.map(f =>
                    f.user_id_1 === user.id ? f.user_id_2 : f.user_id_1
                );

                const { data: profiles } = await supabase
                    .from('profiles')
                    .select('id, full_name, username, avatar_url, xp')
                    .in('id', friendIds);

                const friendsWithData = friendships.map(f => {
                    const friendId = f.user_id_1 === user.id ? f.user_id_2 : f.user_id_1;
                    const profile = profiles?.find(p => p.id === friendId);
                    return {
                        friendshipId: f.id,
                        friendId,
                        ...profile,
                        since: f.created_at
                    };
                });

                setFriends(friendsWithData);
            } else {
                setFriends([]);
            }

            // Fetch pending requests (received)
            const { data: pending } = await supabase
                .from('friend_requests')
                .select('id, from_user_id, created_at, profiles!friend_requests_from_user_id_fkey(id, full_name, username, avatar_url)')
                .eq('to_user_id', user.id)
                .eq('status', 'pending');

            setPendingRequests((pending || []).map(r => ({
                requestId: r.id,
                fromUserId: r.from_user_id,
                createdAt: r.created_at,
                ...r.profiles
            })));

            // Fetch sent requests
            const { data: sent } = await supabase
                .from('friend_requests')
                .select('id, to_user_id, created_at')
                .eq('from_user_id', user.id)
                .eq('status', 'pending');

            setSentRequests((sent || []).map(r => ({
                requestId: r.id,
                toUserId: r.to_user_id,
                createdAt: r.created_at
            })));

        } catch (error) {
            console.error('Error fetching friend data:', error);
        } finally {
            setLoading(false);
        }
    }, [user?.id]);

    // Initial fetch
    useEffect(() => {
        fetchFriendData();
    }, [fetchFriendData]);

    // Real-time subscriptions
    useEffect(() => {
        if (!user?.id) return;

        const friendRequestsChannel = supabase
            .channel('friend-requests-changes')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'friend_requests',
                filter: `to_user_id=eq.${user.id}`
            }, () => fetchFriendData())
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'friend_requests',
                filter: `from_user_id=eq.${user.id}`
            }, () => fetchFriendData())
            .subscribe();

        const friendshipsChannel = supabase
            .channel('friendships-changes')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'friendships'
            }, () => fetchFriendData())
            .subscribe();

        return () => {
            supabase.removeChannel(friendRequestsChannel);
            supabase.removeChannel(friendshipsChannel);
        };
    }, [user?.id, fetchFriendData]);

    // Send friend request
    const sendFriendRequest = async (toUserId) => {
        if (!user?.id || toUserId === user.id) return { success: false, error: 'Invalid request' };

        try {
            // Check if already friends
            const isFriend = friends.some(f => f.friendId === toUserId);
            if (isFriend) return { success: false, error: 'Already friends' };

            // Check if request already sent
            const alreadySent = sentRequests.some(r => r.toUserId === toUserId);
            if (alreadySent) return { success: false, error: 'Request already sent' };

            const { error } = await supabase
                .from('friend_requests')
                .insert({ from_user_id: user.id, to_user_id: toUserId });

            if (error) throw error;

            await fetchFriendData();
            return { success: true };
        } catch (error) {
            console.error('Error sending friend request:', error);
            return { success: false, error: error.message };
        }
    };

    // Accept friend request
    const acceptRequest = async (requestId) => {
        try {
            const { error } = await supabase.rpc('accept_friend_request', { request_id: requestId });
            if (error) throw error;
            await fetchFriendData();
            return { success: true };
        } catch (error) {
            console.error('Error accepting request:', error);
            return { success: false, error: error.message };
        }
    };

    // Decline friend request
    const declineRequest = async (requestId) => {
        try {
            const { error } = await supabase
                .from('friend_requests')
                .update({ status: 'declined', responded_at: new Date().toISOString() })
                .eq('id', requestId);

            if (error) throw error;
            await fetchFriendData();
            return { success: true };
        } catch (error) {
            console.error('Error declining request:', error);
            return { success: false, error: error.message };
        }
    };

    // Cancel sent request
    const cancelRequest = async (requestId) => {
        try {
            const { error } = await supabase
                .from('friend_requests')
                .delete()
                .eq('id', requestId);

            if (error) throw error;
            await fetchFriendData();
            return { success: true };
        } catch (error) {
            console.error('Error canceling request:', error);
            return { success: false, error: error.message };
        }
    };

    // Remove friend
    const removeFriend = async (friendshipId) => {
        try {
            const { error } = await supabase
                .from('friendships')
                .delete()
                .eq('id', friendshipId);

            if (error) throw error;
            await fetchFriendData();
            return { success: true };
        } catch (error) {
            console.error('Error removing friend:', error);
            return { success: false, error: error.message };
        }
    };

    // Check if user is friend
    const isFriend = (userId) => friends.some(f => f.friendId === userId);

    // Check friendship status with a user
    const getFriendshipStatus = (userId) => {
        if (friends.some(f => f.friendId === userId)) return 'friends';
        if (sentRequests.some(r => r.toUserId === userId)) return 'pending_sent';
        if (pendingRequests.some(r => r.fromUserId === userId)) return 'pending_received';
        return 'none';
    };

    // Get request ID for a user
    const getRequestId = (userId) => {
        const sent = sentRequests.find(r => r.toUserId === userId);
        if (sent) return sent.requestId;
        const received = pendingRequests.find(r => r.fromUserId === userId);
        if (received) return received.requestId;
        return null;
    };

    return (
        <FriendsContext.Provider value={{
            friends,
            pendingRequests,
            sentRequests,
            loading,
            sendFriendRequest,
            acceptRequest,
            declineRequest,
            cancelRequest,
            removeFriend,
            isFriend,
            getFriendshipStatus,
            getRequestId,
            refreshFriends: fetchFriendData
        }}>
            {children}
        </FriendsContext.Provider>
    );
};

export const useFriends = () => useContext(FriendsContext);

export default FriendsContext;
