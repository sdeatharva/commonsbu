import React from 'react';
import { useTheme } from '../context/ThemeContext';

const CapsuleToggle = ({ options, activeOption, onToggle }) => {
    const { theme } = useTheme();

    return (
        <div style={{
            display: 'flex',
            background: theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.05)',
            backdropFilter: 'blur(12px)',
            borderRadius: '100px',
            padding: '4px',
            position: 'relative',
            width: 'fit-content',
            margin: '0 auto 24px', // Centered with bottom margin
            border: theme === 'dark' ? '1px solid rgba(255, 255, 255, 0.1)' : '1px solid rgba(0, 0, 0, 0.05)'
        }}>
            {/* Sliding Liquid Glass Indicator */}
            <div style={{
                position: 'absolute',
                top: '4px',
                bottom: '4px',
                left: '4px',
                width: `calc(${100 / options.length}% - 4px)`, // Dynamic based on number of options
                transform: `translateX(${options.indexOf(activeOption) * 100}%)`,
                borderRadius: '100px',
                transition: 'transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1)', // Bouncier transition
                zIndex: 0,

                // Liquid Glass Effect
                background: theme === 'dark'
                    ? 'linear-gradient(145deg, rgba(255, 255, 255, 0.25), rgba(255, 255, 255, 0.05))'
                    : 'linear-gradient(145deg, rgba(255, 255, 255, 0.4), rgba(255, 255, 255, 0.1))',
                backdropFilter: 'blur(12px)',
                boxShadow: theme === 'dark'
                    ? 'inset 1px 1px 2px rgba(255, 255, 255, 0.4), inset -1px -1px 2px rgba(0, 0, 0, 0.2), 0 4px 8px rgba(0, 0, 0, 0.3)'
                    : 'inset 1px 1px 2px rgba(255, 255, 255, 0.8), inset -1px -1px 2px rgba(0, 0, 0, 0.1), 0 4px 8px rgba(0, 0, 0, 0.1)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                borderTop: '1px solid rgba(255, 255, 255, 0.4)', // Highlight top edge
            }} />

            {options.map((option) => (
                <button
                    key={option}
                    onClick={() => onToggle(option)}
                    style={{
                        position: 'relative',
                        zIndex: 1,
                        background: 'transparent',
                        border: 'none',
                        padding: '8px 16px',
                        fontSize: '0.9rem',
                        fontWeight: 600,
                        color: activeOption === option
                            ? (theme === 'dark' ? '#fff' : '#000')
                            : (theme === 'dark' ? 'rgba(255, 255, 255, 0.5)' : '#666'),
                        cursor: 'pointer',
                        transition: 'color 0.3s ease',
                        minWidth: '80px', // Minimum width
                        flex: 1, // Equal width for all buttons
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center'
                    }}
                >
                    {option}
                </button>
            ))}
        </div>
    );
};

export default CapsuleToggle;
