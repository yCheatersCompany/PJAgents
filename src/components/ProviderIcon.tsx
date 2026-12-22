import React from 'react';

interface ProviderIconProps {
  providerId: string;
  size?: number;
  className?: string;
}

export const ProviderIcon: React.FC<ProviderIconProps> = ({
  providerId,
  size = 18,
  className = '',
}) => {
  const id = providerId.toLowerCase();
  const s = size;

  switch (id) {
    case 'chatgpt':
    case 'openai':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M12 3a4.5 4.5 0 0 1 4.2 2.9 4.5 4.5 0 0 1 4.1 5.6 4.5 4.5 0 0 1-2.5 5.9A4.5 4.5 0 0 1 12 21a4.5 4.5 0 0 1-4.2-2.9 4.5 4.5 0 0 1-4.1-5.6 4.5 4.5 0 0 1 2.5-5.9A4.5 4.5 0 0 1 12 3Z"
            stroke="#10A37F"
            strokeWidth="1.7"
          />
          <circle cx="12" cy="12" r="2.6" stroke="#10A37F" strokeWidth="1.7" />
        </svg>
      );

    case 'gemini':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M12 2C12 8.2 15.8 12 22 12C15.8 12 12 15.8 12 22C12 15.8 8.2 12 2 12C8.2 12 12 8.2 12 2Z"
            fill="url(#pj-gemini-grad)"
          />
          <defs>
            <linearGradient id="pj-gemini-grad" x1="2" y1="2" x2="22" y2="22">
              <stop offset="0%" stopColor="#4E8DF5" />
              <stop offset="100%" stopColor="#9B72CF" />
            </linearGradient>
          </defs>
        </svg>
      );

    case 'claude':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4"
            stroke="#D97757"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'grok':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M5 19L19 5M6 5h12v12"
            stroke="#E5E7EB"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'deepseek':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M4 14c1.5-4.5 5-7 9-7 4 0 7 2 7 5s-2.5 5-6 5c-2.5 0-4.5-1.2-6-3-1.2 1-2.5 1-4 0Z"
            stroke="#5B7CFA"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <circle cx="15" cy="11.5" r="1.2" fill="#5B7CFA" />
        </svg>
      );

    case 'copilot':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M6.5 17.5C4.5 17.5 3 15.8 3 13.7c0-2.7 2.2-7.2 6.8-7.2 2.4 0 4.2 1.8 4.2 4.3 0 3.7-3.4 6.7-7.5 6.7Z"
            stroke="#38BDF8"
            strokeWidth="1.8"
          />
          <path
            d="M17.5 6.5c2 0 3.5 1.7 3.5 3.8 0 2.7-2.2 7.2-6.8 7.2-2.4 0-4.2-1.8-4.2-4.3 0-3.7 3.4-6.7 7.5-6.7Z"
            stroke="#818CF8"
            strokeWidth="1.8"
          />
        </svg>
      );

    case 'perplexity':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M12 3v18M5 8l7 4 7-4M5 16l7-4 7 4M6 4l6 4 6-4"
            stroke="#22B8CF"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'qwen':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" className={className}>
          <polygon
            points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5"
            stroke="#7C5CFF"
            strokeWidth="1.8"
            fill="none"
          />
          <circle cx="12" cy="12" r="2.8" fill="#7C5CFF" />
        </svg>
      );

    case 'mistral':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" className={className}>
          <rect x="3" y="4" width="4" height="4" fill="#F59E0B" />
          <rect x="17" y="4" width="4" height="4" fill="#F59E0B" />
          <rect x="3" y="10" width="4" height="4" fill="#F97316" />
          <rect x="10" y="10" width="4" height="4" fill="#F97316" />
          <rect x="17" y="10" width="4" height="4" fill="#F97316" />
          <rect x="3" y="16" width="4" height="4" fill="#EA580C" />
          <rect x="17" y="16" width="4" height="4" fill="#EA580C" />
        </svg>
      );

    case 'kimi':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M15.5 4.5a7.5 7.5 0 1 0 4 12 6 6 0 1 1-4-12Z"
            stroke="#60A5FA"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'meta':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M7 8.5c-2.2 0-4 2.2-4 4.8C3 15.8 4.4 17 6.2 17c2.4 0 4.3-3.2 5.8-5.5 1.5 2.3 3.4 5.5 5.8 5.5 1.8 0 3.2-1.2 3.2-3.7 0-2.6-1.8-4.8-4-4.8-2.2 0-3.8 2.2-5 4-1.2-1.8-2.8-4-5-4Z"
            stroke="#3B82F6"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'zai':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M5 6h14L5 18h14"
            stroke="#94A3B8"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'openrouter':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" className={className}>
          <circle cx="5.5" cy="12" r="2.2" fill="#A78BFA" />
          <circle cx="18.5" cy="6.5" r="2.2" fill="#A78BFA" />
          <circle cx="18.5" cy="17.5" r="2.2" fill="#A78BFA" />
          <path
            d="M7.7 11.2L16.3 7.3M7.7 12.8l8.6 3.9"
            stroke="#A78BFA"
            strokeWidth="1.7"
          />
        </svg>
      );

    case 'fish':
    case 'fishaudio':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M4 12s3.5-5 9-5c3.5 0 6 2 7 5-1 3-3.5 5-7 5-5.5 0-9-5-9-5Z"
            stroke="#38BDF8"
            strokeWidth="1.8"
          />
          <path d="M4 12L2 9v6l2-3Z" fill="#38BDF8" />
          <circle cx="15.5" cy="11.5" r="1.1" fill="#38BDF8" />
        </svg>
      );

    default:
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" className={className}>
          <rect x="4" y="4" width="16" height="16" rx="4" stroke="#9AA3B5" strokeWidth="1.7" />
          <circle cx="12" cy="12" r="2.5" fill="#9AA3B5" />
        </svg>
      );
  }
};
