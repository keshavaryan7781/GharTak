import React, { useId } from 'react';
import { cn } from '../lib/utils.js';

/** Hum, the talking speech bubble. mood: 'happy' | 'shy' (hands over the eyes) | 'thinking' | 'sad' */
export function HumMascot({ mood = 'happy', className }) {
  const id = useId();
  const shy = mood === 'shy';
  const look = mood === 'thinking' ? 'translate(2.5px, -3px)' : mood === 'sad' ? 'translate(0, 2px)' : 'none';
  const hand = 'transition-transform duration-300 ease-out motion-reduce:transition-none';

  return (
    <svg viewBox="0 0 100 92" fill="none" xmlns="http://www.w3.org/2000/svg" className={cn('hum-float', className)} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#14B8A6" />
          <stop offset="1" stopColor="#0F766E" />
        </linearGradient>
      </defs>
      <path d="M50 15Q48 8 53 6" stroke="#0F766E" strokeWidth="3" strokeLinecap="round" />
      <circle cx="55" cy="5.5" r="4" fill="#FCD34D" />
      <path d="M34 14H66A20 20 0 0 1 86 34V54A20 20 0 0 1 66 74H46L31 86C29.5 87.2 27.5 86.2 27.7 84.300L29 73.400A20 20 0 0 1 14 54V34A20 20 0 0 1 34 14Z" fill={`url(#${id})`} />
      <g className="hum-blink">
        <circle cx="38" cy="39" r="8" fill="#fff" />
        <circle cx="62" cy="39" r="8" fill="#fff" />
        <g className={hand} style={{ transform: look }}>
          <circle cx="39" cy="40" r="4.2" fill="#0F172A" />
          <circle cx="61" cy="40" r="4.2" fill="#0F172A" />
          <circle cx="40.5" cy="38.3" r="1.4" fill="#fff" />
          <circle cx="62.5" cy="38.3" r="1.4" fill="#fff" />
        </g>
      </g>
      <circle cx="27" cy="52" r="4" fill="#FDA4AF" opacity=".75" />
      <circle cx="73" cy="52" r="4" fill="#FDA4AF" opacity=".75" />
      {mood === 'sad' ? (
        <path d="M43 61Q50 54 57 61" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
      ) : mood === 'thinking' ? (
        <circle cx="50" cy="58" r="3.5" fill="#fff" />
      ) : (
        <path d="M41 54Q50 65 59 54Z" fill="#fff" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
      )}
      <circle cx="12" cy="60" r="8.5" fill="#5EEAD4" stroke="#0F766E" strokeWidth="2" className={hand} style={{ transform: shy ? 'translate(26px, -20px)' : 'none' }} />
      <g className={hand} style={{ transform: shy ? 'translate(-26px, -20px)' : 'none' }}>
        <circle cx="88" cy="60" r="8.5" fill="#5EEAD4" stroke="#0F766E" strokeWidth="2" className={mood === 'happy' ? 'hum-wave' : undefined} />
      </g>
    </svg>
  );
}
