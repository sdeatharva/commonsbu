import React from 'react';
import { QRCodeSVG } from 'qrcode.react';

/**
 * ProfileQRCode - Beautiful QR code with Commons logo overlay
 * @param {string} url - The URL to encode
 * @param {string} username - Username to display below QR
 * @param {number} size - QR code size (default 180)
 */
const ProfileQRCode = ({ url, username, size = 180 }) => {
    return (
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '12px'
        }}>
            {/* QR Code with styling */}
            <div style={{
                background: 'white',
                padding: '16px',
                borderRadius: '20px',
                boxShadow: '0 4px 24px rgba(0,0,0,0.1)',
                position: 'relative',
                display: 'inline-block'
            }}>
                <QRCodeSVG
                    value={url}
                    size={size}
                    level="H" // High error correction for logo overlay
                    bgColor="#ffffff"
                    fgColor="#000000"
                    style={{
                        display: 'block'
                    }}
                    imageSettings={{
                        src: '/favicon.ico', // Commons logo
                        height: size * 0.22,
                        width: size * 0.22,
                        excavate: true, // Clear area behind logo
                    }}
                />

                {/* Gradient overlay ring around logo area */}
                <div style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    width: size * 0.28,
                    height: size * 0.28,
                    borderRadius: '12px',
                    background: 'linear-gradient(135deg, rgba(99,102,241,0.1), rgba(168,85,247,0.1))',
                    border: '2px solid rgba(99,102,241,0.3)',
                    pointerEvents: 'none'
                }} />
            </div>

            {/* Username badge */}
            <div style={{
                background: 'linear-gradient(135deg, #6366f1, #a855f7)',
                color: 'white',
                padding: '6px 16px',
                borderRadius: '20px',
                fontSize: '0.85rem',
                fontWeight: 600,
                letterSpacing: '0.02em'
            }}>
                @{username}
            </div>

            {/* Scan instruction */}
            <p style={{
                margin: 0,
                fontSize: '0.75rem',
                color: '#666',
                textAlign: 'center'
            }}>
                Scan to add on Commons
            </p>
        </div>
    );
};

export default ProfileQRCode;
