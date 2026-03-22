import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import MainLayout from './components/Layout/MainLayout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { FriendsProvider } from './context/FriendsContext';
import { ThemeProvider } from './context/ThemeContext';


/* Pages */
import LoginPage from './pages/Auth/LoginPage';
import ProfileSetupPage from './pages/Auth/ProfileSetupPage';
import ResetPasswordPage from './pages/Auth/ResetPasswordPage';
import HomePage from './pages/Home';
import ConfessionsPage from './pages/Confessions';
import ChatsPage from './pages/Chats';
import ChatConversationPage from './pages/ChatConversation';
import PartnerFinderPage from './pages/PartnerFinder';
import CommunityPage from './pages/Community';
import DeliveryPage from './pages/Delivery';
import MarketplacePage from './pages/Marketplace';
import UserProfilePage from './pages/UserProfile';
import SettingsPage from './pages/Settings';
import SearchPage from './pages/SearchPage';
import CabSharingPage from './pages/CabSharing';
import CabRideChatPage from './pages/CabRideChat';
import LeaderboardPage from './pages/Leaderboard';
import GroupChatPage from './pages/GroupChat';
import ActivityFeedPage from './pages/ActivityFeed';

/* Scroll to top on route change */
const ScrollToTop = () => {
  6
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
};

/* Protection Wrapper */
const RequireAuth = ({ children }) => {
  const { isAuthenticated, isProfileComplete, loading } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!isProfileComplete && location.pathname !== '/profile-setup') {
    return <Navigate to="/profile-setup" replace />;
  }

  if (loading) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-body)' }}>
        <div style={{ width: '40px', height: '40px', border: '3px solid var(--border-subtle)', borderTopColor: 'var(--color-primary)', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return children;
};

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <FriendsProvider>
          <BrowserRouter>
            <ScrollToTop />
            <Routes>
              {/* Public Routes */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/update-password" element={<ResetPasswordPage />} />

              {/* Protected Routes */}
              <Route path="/profile-setup" element={<RequireAuth><ProfileSetupPage /></RequireAuth>} />

              <Route path="/" element={<RequireAuth><MainLayout /></RequireAuth>}>
                <Route index element={<HomePage />} />

                {/* Messages Section */}
                <Route path="confessions" element={<ConfessionsPage />} />
                <Route path="chats" element={<ChatsPage />} />
                <Route path="chat/:recipientId" element={<ChatConversationPage />} />
                <Route path="group/:groupId" element={<GroupChatPage />} />

                {/* People Section */}
                <Route path="partner" element={<PartnerFinderPage />} />
                <Route path="community" element={<CommunityPage />} />

                {/* Market Section */}
                <Route path="delivery" element={<DeliveryPage />} />
                <Route path="marketplace" element={<MarketplacePage />} />

                {/* Profile & Settings */}
                <Route path="profile" element={<UserProfilePage />} />
                <Route path="profile/:username" element={<UserProfilePage />} />
                <Route path="settings" element={<SettingsPage />} />

                {/* Search */}
                <Route path="search" element={<SearchPage />} />

                {/* Cabs */}
                <Route path="cabs" element={<CabSharingPage />} />
                <Route path="cab/:rideId" element={<CabRideChatPage />} />

                {/* Other */}
                <Route path="leaderboard" element={<LeaderboardPage />} />
                <Route path="activity" element={<ActivityFeedPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </FriendsProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
