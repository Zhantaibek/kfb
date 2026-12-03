/** Иконки соцсетей — фирменные цвета на белом круге. */
export const socialIcons = {
  facebook: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="4" fill="#3B5998" />
      <path d="M15.6 8.4h-1.7c-.5 0-.9.4-.9.9v1.6h2.6l-.4 2.6H13V20h-2.7v-6.5H8.4v-2.6h1.9V9c0-2 1.2-3.2 3.1-3.2.9 0 1.8.1 2.2.2v2.4z" fill="#fff" />
    </svg>
  ),
  instagram: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <radialGradient id="kse-ig" cx="30%" cy="107%" r="150%">
          <stop offset="0" stopColor="#fdf497" />
          <stop offset="0.05" stopColor="#fdf497" />
          <stop offset="0.45" stopColor="#fd5949" />
          <stop offset="0.6" stopColor="#d6249f" />
          <stop offset="0.9" stopColor="#285AEB" />
        </radialGradient>
      </defs>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="url(#kse-ig)" />
      <rect x="6.2" y="6.2" width="11.6" height="11.6" rx="3.6" fill="none" stroke="#fff" strokeWidth="1.7" />
      <circle cx="12" cy="12" r="2.8" fill="none" stroke="#fff" strokeWidth="1.7" />
      <circle cx="15.6" cy="8.4" r="0.9" fill="#fff" />
    </svg>
  ),
  telegram: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#2AABEE" />
      <path d="M6.6 11.7l9.6-3.7c.4-.2.9.1.7.8l-1.6 7.7c-.1.6-.5.7-1 .4l-2.6-1.9-1.3 1.2c-.1.1-.3.2-.5.2l.2-2.7 4.9-4.4c.2-.2 0-.3-.3-.1l-6 3.8-2.6-.8c-.6-.2-.6-.6.1-.9z" fill="#fff" />
    </svg>
  ),
};
