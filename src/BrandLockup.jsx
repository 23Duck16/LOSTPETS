import React from 'react';

export function BrandLockup({ compact = false, className = '' }) {
  return <div className={`brand-lockup${compact ? ' is-compact' : ''} ${className}`}>
    <img className="brand-radar-logo" src="/assets/lostpets-radar-logo.png" alt="LOSTPETS Pet Emergency Tracking System radar and paw logo" />
    <img className="brand-wordmark-image" src="/assets/lostpets-wordmark.png" alt="LOSTPETS Pet Emergency Tracking System" />
  </div>;
}
