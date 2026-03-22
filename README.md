# Commons

Commons is a private campus platform for Bennett University students. It brings together social discovery, anonymous expression, real-time conversations, peer support, local coordination, and day-to-day campus utility flows in one place.

The platform is restricted to verified `@bennett.edu.in` identities and is built around student use cases such as finding activity partners, coordinating rides, requesting pickups, chatting with friends, sharing confessions, and tracking campus-wide engagement.

## Table of Contents

- [Overview](#overview)
- [Platform Areas](#platform-areas)
- [Access and Authentication](#access-and-authentication)
- [Navigation](#navigation)
- [Features and Functionality](#features-and-functionality)
- [Platform Systems](#platform-systems)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Project Structure](#project-structure)
- [Deployment](#deployment)

## Overview

Commons is designed for verified Bennett University users and focuses on everyday campus coordination and interaction.

It combines:

- a live home dashboard with campus signals
- anonymous community posting through Confessions
- direct and group messaging
- activity-based partner matching
- peer-to-peer delivery coordination
- shared cab planning
- searchable profiles and friend connections
- leaderboard and activity tracking

## Platform Areas

The current platform includes these primary areas:

| Area | Purpose |
| --- | --- |
| Home | Live dashboard, polls, leaderboard preview, shortcuts, activity badge |
| Messages | Confessions feed and Chats |
| People | Partner Finder and Community placeholder |
| Market | Delivery board and Marketplace placeholder |
| Cabs | Shared ride coordination |
| Profile | Public profile, QR sharing, friendship actions |
| Settings | Account, appearance, password, profile updates |
| Search | Global user discovery |
| Activity Feed | Notification center for platform events |
| Leaderboard | XP-based ranking of users |

## Access and Authentication

Access is limited to Bennett University email addresses.

Supported authentication flows:

- Email and password sign-in for existing users
- Microsoft SSO for Bennett accounts
- Email OTP verification for new users
- Password reset through email

Profile onboarding includes:

- username selection
- full name
- course
- year
- optional profile photo

Protected routes require authentication, and incomplete accounts are redirected to profile setup before the rest of the platform becomes available.

## Navigation

Commons uses a fixed left sidebar on larger screens and a bottom-style navigation flow on smaller screens.

Primary navigation groups:

| Label | Route | Description |
| --- | --- | --- |
| Home | `/` | Main dashboard and platform activity snapshot |
| People | `/partner` | Partner Finder with access to Community |
| Messages | `/confessions` | Confessions with access to Chats |
| Market | `/delivery` | Delivery with access to Marketplace |
| Cabs | `/cabs` | Cab-sharing board |

Additional routed areas:

- `/chats`
- `/chat/:recipientId`
- `/group/:groupId`
- `/profile`
- `/profile/:username`
- `/settings`
- `/search`
- `/leaderboard`
- `/activity`
- `/cab/:rideId`

## Features and Functionality

### Home

The Home area is the platform dashboard and central entry point.

It includes:

- live online user count using presence tracking
- confession count for the last 24 hours
- activity pulse showing active partner demand by activity
- campus mood voting with daily reset at 4:00 AM IST
- mess food poll with lunch and dinner periods
- top leaderboard preview with podium display
- expandable leaderboard snapshot
- quick access actions for major platform sections
- activity notification badge linked to the activity feed

### Confessions

Confessions is the anonymous-style posting space for campus expression.

Functionality includes:

- creating confession posts through a compose modal
- selecting a post category before publishing
- category options: `Academics`, `Hostel`, `Food`, `Crush`, `Rant`, `Life`, `Random`
- upvote and downvote reactions
- one vote per user per confession with changeable vote state
- threaded comment viewing beneath posts
- comment deletion for a user’s own replies
- category-based filtering
- month and year based date filtering
- newest-first post ordering

Confessions and Chats are grouped within the same Messages section through a capsule toggle.

### Chats

Chats supports real-time conversations across multiple communication types.

Core messaging functionality:

- one-to-one direct messages
- group chats
- dedicated partner request conversations
- dedicated delivery request conversations
- unread message counts
- typing indicators in active conversations
- conversation search by participant or chat name
- message requests from non-friends with accept or decline controls
- real-time message updates through Supabase Realtime

Group functionality includes:

- group creation from the chat area
- adding multiple friends to a group
- group-specific conversation routes
- group invite visibility in the activity feed

### Partner Finder

Partner Finder helps users discover other students for activities and informal plans.

Supported activity types:

- Badminton
- Basketball
- Gym
- Coffee Date
- Study Mate
- Roaming
- Food Date
- Mess Food
- Running
- Swimming
- Boxing
- Padel
- Tennis
- Pickleball

Functionality includes:

- creating a partner request with activity, schedule, and optional note
- browsing active requests
- filtering requests by activity
- viewing requester identity, course, and year
- sending friend requests directly from request cards
- opening a dedicated partner chat after connecting
- removing or deleting a request when applicable

The request list is time-aware and focuses on upcoming requests.

### Community

Community is currently routed and visible, but it is still a placeholder area.

Current behavior:

- accessible through the People section toggle
- available as a visible surface in navigation flow
- reserved for future campus groups and community experiences

### Delivery

Delivery is the peer-to-peer task coordination board for campus errands and pickups.

Supported categories:

- Food Pickup
- Food Order
- Parcel
- Document

Supported pickup locations:

- Gate No. 2
- Gate No. 3
- Food Outlet / Vending

Reward presets:

- `₹0`
- `₹100`
- `₹200`
- `₹300`
- `₹400`

Functionality includes:

- creating a delivery request with category, pickup location, time, description, reward, and optional note
- browsing active requests
- filtering by delivery category
- accepting a request by connecting to it
- opening a dedicated delivery conversation
- disconnecting from a request when needed
- deleting a self-created request
- sending friend requests from request cards

### Marketplace

Marketplace is currently routed and visible, but it is still a placeholder area.

Current behavior:

- accessible through the Market section toggle
- available as a visible surface in navigation flow
- reserved for future peer-to-peer listings and transactions

### Cab Sharing

Cab Sharing coordinates ride pooling between students heading to the same destination.

Supported locations include:

- Campus
- NDLS Railway Station
- Anand Vihar ISBT
- IGI Airport
- Greater Noida
- Noida Sector 18
- custom locations

Functionality includes:

- creating a ride with source, destination, departure time, and passenger limit
- browsing public rides
- switching between all rides and personal rides
- joining an available ride
- tracking ride status as `open`, `full`, `locked`, or `in_progress`
- filtering rides by location
- opening a ride-specific group chat
- viewing friendship status for other riders
- sending friend requests from ride cards

### Leaderboard

The Leaderboard ranks users by XP.

It includes:

- top three podium presentation
- ranked list for positions 4 through 50
- user identity details such as name, course, and year
- XP totals per ranked user
- highlight state for the current user
- current rank display even when outside the visible list threshold

### Activity Feed

The Activity Feed is the notification center for personal events across the platform.

It includes:

- filter tabs for `All`, `Friends`, `Confessions`, and `Groups`
- unread tracking
- pagination and infinite scroll
- friend request and friendship activity
- confession-related activity
- group invite activity
- group message activity

Unread activity count is surfaced on Home and updates as items are read.

### Profile

Profiles support identity, sharing, and social actions.

Own profile functionality:

- avatar display
- full name and username
- course and year
- confession count
- friend count
- share profile action
- QR code based profile sharing
- quick access to settings

Other profile functionality:

- add friend
- pending request state
- friends state
- message action
- real-time friendship status updates

### Settings

Settings centralizes profile management, security controls, and account actions.

Functionality includes:

- changing avatar with image compression before upload
- editing course
- editing year
- editing phone number
- changing password
- toggling between dark and light themes
- logging out
- deleting the account with email confirmation

### Search

Search provides a dedicated global user discovery flow.

Functionality includes:

- searching users by name
- searching users by username
- opening user profiles from search results

## Platform Systems

### Friend Network

Friendship functionality is used across the platform and supports:

- sending friend requests
- accepting or declining requests
- friendship status checks in cards and profiles
- friend-aware messaging flows

### Real-Time Behavior

The platform uses Supabase Realtime and presence features for:

- online user tracking
- direct message updates
- group conversation updates
- partner and delivery chat updates
- live unread count updates
- activity feed updates
- friendship status visibility

### Theme Support

The interface supports both dark and light themes.

Theme controls are available from:

- sidebar theme toggle
- settings page appearance controls

### XP and Ranking

XP powers leaderboard ranking and overall engagement visibility. Ranking data is pulled from user profiles and displayed in leaderboard and home preview experiences.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19 |
| Build Tool | Vite 7 |
| Routing | React Router DOM 7 |
| Backend and Data | Supabase |
| Authentication | Supabase Auth |
| Styling | CSS + Tailwind utilities |
| Icons | Lucide React |
| QR Code Generation | qrcode.react |
| Image Processing | sharp |

## Getting Started

### Prerequisites

- Node.js 18 or newer
- a configured Supabase project

### Install and Run

```bash
npm install
npm run dev
```

### Other Commands

```bash
npm run build
npm run preview
npm run lint
```

## Environment Variables

Create a `.env` file in the project root:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

## Project Structure

```text
src/
├── components/
│   ├── Ad/
│   ├── Common/
│   ├── Layout/
│   ├── Profile/
│   ├── CapsuleToggle.jsx
│   └── CreateGroupModal.jsx
├── context/
│   ├── AuthContext.jsx
│   ├── FriendsContext.jsx
│   └── ThemeContext.jsx
├── lib/
│   └── supabaseClient.js
├── pages/
│   ├── Auth/
│   ├── ActivityFeed.jsx
│   ├── CabRideChat.jsx
│   ├── CabSharing.jsx
│   ├── ChatConversation.jsx
│   ├── Chats.jsx
│   ├── Community.jsx
│   ├── Confessions.jsx
│   ├── Delivery.jsx
│   ├── GroupChat.jsx
│   ├── Home.jsx
│   ├── Leaderboard.jsx
│   ├── Marketplace.jsx
│   ├── PartnerFinder.jsx
│   ├── SearchPage.jsx
│   ├── Settings.jsx
│   └── UserProfile.jsx
├── styles/
├── utils/
├── App.jsx
└── main.jsx
```

## Deployment

The project is configured for Vercel deployment through `vercel.json`, with client-side route rewrites pointing back to `index.html`.

Commons is built for Bennett University students and organized around real campus coordination, conversation, and community utility.