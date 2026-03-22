import React from 'react';
import GoogleAdUnit from './GoogleAdUnit';

const AdCard = ({ variant = 'feed' }) => {
    const isSidebar = variant === 'sidebar';

    const SIDEBAR_SLOT_ID = "1234567890";
    const FEED_SLOT_ID = "0987654321";

    const currentSlot = isSidebar ? SIDEBAR_SLOT_ID : FEED_SLOT_ID;
    const currentFormat = isSidebar ? 'vertical' : 'auto';

    return (
        <div className="liquid-glass" style={{
            margin: isSidebar ? '0 0 16px 0' : '0',
            position: 'relative',
            overflow: 'hidden',
            padding: '16px',
            minHeight: isSidebar ? '600px' : '280px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center'
        }}>
            {/* Sponsored Label */}
            <div style={{
                position: 'absolute',
                top: '0',
                right: '0',
                fontSize: '0.6rem',
                textTransform: 'uppercase',
                color: 'var(--text-tertiary)',
                background: 'rgba(255, 255, 255, 0.05)',
                backdropFilter: 'blur(8px)',
                padding: '4px 10px',
                borderBottomLeftRadius: '12px',
                letterSpacing: '0.5px'
            }}>
                Sponsored
            </div>

            {/* The Actual Ad Unit */}
            <div style={{ width: '100%', height: '100%' }}>
                <GoogleAdUnit
                    slot={currentSlot}
                    format={currentFormat}
                    responsive="true"
                />
            </div>

            {/* Fallback Placeholder */}
            <div style={{
                position: 'absolute',
                bottom: 10,
                fontSize: '0.7rem',
                color: 'var(--text-tertiary)',
                opacity: 0.5,
                pointerEvents: 'none'
            }}>
                Ad Space
            </div>
        </div>
    );
};

export default AdCard;

