
import React, { useEffect, useRef } from 'react';

const GoogleAdUnit = ({ slot, format = 'auto', responsive = 'true', style = {} }) => {
    const adRef = useRef(null);
    const client = 'ca-pub-2696926034407523'; // Hardcoded for now as provided by user

    useEffect(() => {
        try {
            const adsbygoogle = window.adsbygoogle || [];
            if (adRef.current && adRef.current.innerHTML === '') {
                adsbygoogle.push({});
            }
        } catch (e) {
            console.error('AdSense Error:', e);
        }
    }, []);

    return (
        <div style={{ overflow: 'hidden', ...style }}>
            <ins className="adsbygoogle"
                style={{ display: 'block' }}
                data-ad-client={client}
                data-ad-slot={slot}
                data-ad-format={format}
                data-full-width-responsive={responsive}
                ref={adRef}>
            </ins>
        </div>
    );
};

export default GoogleAdUnit;
