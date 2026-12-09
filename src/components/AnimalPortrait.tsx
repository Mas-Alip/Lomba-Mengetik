import { AnimalId } from '../game/types';

interface AnimalPortraitProps {
  animal: AnimalId;
  className?: string;
}

export function AnimalPortrait({ animal, className = 'w-12 h-12' }: AnimalPortraitProps) {
  if (animal === 'kancil') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <circle cx="32" cy="32" r="30" fill="#F3D2B3" stroke="#7A3E1D" strokeWidth="2.5" />
        {/* Ears */}
        <ellipse cx="21" cy="17" rx="5" ry="10" transform="rotate(-18 21 17)" fill="#C86D44" stroke="#5A2A10" strokeWidth="2" />
        <ellipse cx="43" cy="17" rx="5" ry="10" transform="rotate(18 43 17)" fill="#C86D44" stroke="#5A2A10" strokeWidth="2" />
        <ellipse cx="21" cy="18" rx="2.5" ry="6" transform="rotate(-18 21 18)" fill="#F7C5A8" />
        <ellipse cx="43" cy="18" rx="2.5" ry="6" transform="rotate(18 43 18)" fill="#F7C5A8" />
        {/* Head */}
        <ellipse cx="32" cy="36" rx="16" ry="15" fill="#C86D44" stroke="#5A2A10" strokeWidth="2.2" />
        <path d="M22 40 Q32 49 42 40 Q38 51 32 51 Q26 51 22 40 Z" fill="#FAF0E4" />
        {/* Eyes */}
        <circle cx="25.5" cy="33" r="3.2" fill="#1E1916" />
        <circle cx="38.5" cy="33" r="3.2" fill="#1E1916" />
        <circle cx="26.5" cy="31.8" r="1.1" fill="#FFFFFF" />
        <circle cx="39.5" cy="31.8" r="1.1" fill="#FFFFFF" />
        {/* Nose & smile */}
        <ellipse cx="32" cy="41.5" rx="3.5" ry="2.4" fill="#3B1E0D" />
        <path d="M28 45 Q32 48 36 45" fill="none" stroke="#3B1E0D" strokeWidth="1.8" strokeLinecap="round" />
        {/* Red racing headband */}
        <path d="M17 29 Q32 24 47 29" fill="none" stroke="#D93829" strokeWidth="4" strokeLinecap="round" />
      </svg>
    );
  }

  if (animal === 'cheetah') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <circle cx="32" cy="32" r="30" fill="#FFF1C7" stroke="#8F5907" strokeWidth="2.5" />
        {/* Round cat ears */}
        <circle cx="18" cy="20" r="6.5" fill="#E59A1A" stroke="#5E3803" strokeWidth="2" />
        <circle cx="46" cy="20" r="6.5" fill="#E59A1A" stroke="#5E3803" strokeWidth="2" />
        <circle cx="18" cy="20" r="3" fill="#422603" />
        <circle cx="46" cy="20" r="3" fill="#422603" />
        {/* Head */}
        <ellipse cx="32" cy="35" rx="17" ry="15" fill="#F2AF29" stroke="#5E3803" strokeWidth="2.2" />
        {/* Spots */}
        <circle cx="24" cy="25" r="1.8" fill="#422603" />
        <circle cx="32" cy="23" r="2" fill="#422603" />
        <circle cx="40" cy="25" r="1.8" fill="#422603" />
        {/* Tear marks */}
        <path d="M25 36 Q24 41 26 44" fill="none" stroke="#361E02" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M39 36 Q40 41 38 44" fill="none" stroke="#361E02" strokeWidth="2.2" strokeLinecap="round" />
        {/* Goggles */}
        <rect x="19" y="29" width="11" height="8" rx="3.5" fill="#1C3D5A" stroke="#FFFFFF" strokeWidth="1.8" />
        <rect x="34" y="29" width="11" height="8" rx="3.5" fill="#1C3D5A" stroke="#FFFFFF" strokeWidth="1.8" />
        <line x1="30" y1="33" x2="34" y2="33" stroke="#FFFFFF" strokeWidth="2" />
        <path d="M21 32 L25 31" stroke="#7AD3FF" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M36 32 L40 31" stroke="#7AD3FF" strokeWidth="1.4" strokeLinecap="round" />
        {/* Muzzle */}
        <ellipse cx="32" cy="43" rx="6.5" ry="4.5" fill="#FFF7DF" />
        <polygon points="29,40 35,40 32,43.5" fill="#361E02" />
      </svg>
    );
  }

  if (animal === 'kelinci') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <circle cx="32" cy="32" r="30" fill="#E6EEF5" stroke="#475569" strokeWidth="2.5" />
        {/* Long bunny ears */}
        <ellipse cx="24" cy="17" rx="5" ry="13" transform="rotate(-10 24 17)" fill="#FFFFFF" stroke="#475569" strokeWidth="2" />
        <ellipse cx="40" cy="17" rx="5" ry="13" transform="rotate(10 40 17)" fill="#FFFFFF" stroke="#475569" strokeWidth="2" />
        <ellipse cx="24" cy="18" rx="2.4" ry="8.5" transform="rotate(-10 24 18)" fill="#F9A8D4" />
        <ellipse cx="40" cy="18" rx="2.4" ry="8.5" transform="rotate(10 40 18)" fill="#F9A8D4" />
        {/* Head */}
        <ellipse cx="32" cy="38" rx="16" ry="14" fill="#FFFFFF" stroke="#475569" strokeWidth="2.2" />
        {/* Rosy cheeks */}
        <circle cx="21" cy="41" r="3" fill="#FBCFE8" />
        <circle cx="43" cy="41" r="3" fill="#FBCFE8" />
        {/* Eyes */}
        <circle cx="25.5" cy="35" r="3" fill="#1E293B" />
        <circle cx="38.5" cy="35" r="3" fill="#1E293B" />
        <circle cx="26.5" cy="34" r="1" fill="#FFFFFF" />
        <circle cx="39.5" cy="34" r="1" fill="#FFFFFF" />
        {/* Nose */}
        <ellipse cx="32" cy="40" rx="2.8" ry="2" fill="#EC4899" />
        <path d="M29 44 Q32 46.5 35 44" fill="none" stroke="#334155" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="#D6F5E3" stroke="#18603C" strokeWidth="2.5" />
      {/* Shell rim behind */}
      <path d="M14 44 C14 28, 50 28, 50 44 Z" fill="#1F7A4C" stroke="#104228" strokeWidth="2.2" />
      {/* Yellow racing stripe */}
      <path d="M29 31 L35 31 L36 43 L28 43 Z" fill="#F59E0B" />
      {/* Head */}
      <circle cx="32" cy="34" r="13.5" fill="#4ADE80" stroke="#14532D" strokeWidth="2.2" />
      {/* Aviator goggles */}
      <rect x="20" y="27" width="10" height="7" rx="3" fill="#1E3A8A" stroke="#FDE68A" strokeWidth="1.8" />
      <rect x="34" y="27" width="10" height="7" rx="3" fill="#1E3A8A" stroke="#FDE68A" strokeWidth="1.8" />
      <line x1="30" y1="30.5" x2="34" y2="30.5" stroke="#FDE68A" strokeWidth="2" />
      {/* Smile */}
      <path d="M26 39 Q32 43 38 39" fill="none" stroke="#14532D" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
