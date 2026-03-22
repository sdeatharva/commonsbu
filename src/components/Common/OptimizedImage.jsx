import React, { useState } from 'react';
import { Maximize2 } from 'lucide-react';
import ImageViewer from './ImageViewer';

const OptimizedImage = ({
    src,
    alt,
    className,
    style,
    width,
    height,
    borderRadius,
    allowZoom = false
}) => {
    const [isLoaded, setIsLoaded] = useState(false);
    const [isZoomed, setIsZoomed] = useState(false);

    // If no src, return placeholder
    if (!src) {
        return <div className={className} style={{ ...style, backgroundColor: 'var(--bg-surface-hover)' }} />;
    }

    return (
        <>
            <div
                className={className}
                style={{
                    position: 'relative',
                    overflow: 'hidden',
                    width: width || '100%',
                    height: height || '100%',
                    borderRadius: borderRadius,
                    ...style
                }}
            >
                {/* Blur Placeholder */}
                <div
                    style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: 'var(--bg-surface-hover)', // Use app theme color
                        opacity: isLoaded ? 0 : 1,
                        transition: 'opacity 0.5s ease-out',
                        filter: 'blur(20px)',
                        transform: 'scale(1.1)', // Prevent blur edges
                        zIndex: 1
                    }}
                />

                {/* Actual Image */}
                <img
                    src={src}
                    alt={alt}
                    loading="lazy"
                    onLoad={() => setIsLoaded(true)}
                    onClick={(e) => {
                        if (allowZoom) {
                            e.stopPropagation();
                            setIsZoomed(true);
                        }
                    }}
                    style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        opacity: isLoaded ? 1 : 0,
                        transition: 'opacity 0.5s ease-out, transform 0.3s ease',
                        position: 'relative',
                        zIndex: 2,
                        cursor: allowZoom ? 'zoom-in' : 'default',
                        ...style
                    }}
                />
            </div>

            {/* Lightbox Modal */}
            {isZoomed && (
                <ImageViewer
                    src={src}
                    alt={alt}
                    onClose={() => setIsZoomed(false)}
                />
            )}
        </>
    );
};

export default OptimizedImage;
