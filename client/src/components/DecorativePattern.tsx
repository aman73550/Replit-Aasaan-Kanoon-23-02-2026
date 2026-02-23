export function DecorativePattern() {
  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden"
      style={{ zIndex: -1 }}
      aria-hidden="true"
    >
      <svg
        className="absolute inset-0 w-full h-full"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMid slice"
      >
        <circle cx="10%" cy="15%" r="80" fill="none" stroke="#C5A059" strokeWidth="1" opacity="0.04" />
        <circle cx="85%" cy="8%" r="50" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.03" />
        <circle cx="70%" cy="75%" r="120" fill="none" stroke="#C5A059" strokeWidth="1" opacity="0.04" />
        <circle cx="15%" cy="85%" r="60" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.035" />
        <circle cx="50%" cy="45%" r="100" fill="none" stroke="#C5A059" strokeWidth="1" opacity="0.03" />
        <circle cx="90%" cy="50%" r="40" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.04" />
        <circle cx="30%" cy="60%" r="35" fill="none" stroke="#C5A059" strokeWidth="1" opacity="0.035" />

        <line x1="0%" y1="20%" x2="35%" y2="0%" stroke="#C5A059" strokeWidth="1" opacity="0.03" />
        <line x1="65%" y1="100%" x2="100%" y2="70%" stroke="#FFFFFF" strokeWidth="1" opacity="0.035" />
        <line x1="0%" y1="55%" x2="25%" y2="35%" stroke="#C5A059" strokeWidth="1" opacity="0.04" />
        <line x1="75%" y1="0%" x2="100%" y2="25%" stroke="#FFFFFF" strokeWidth="1" opacity="0.03" />
        <line x1="40%" y1="100%" x2="60%" y2="80%" stroke="#C5A059" strokeWidth="1" opacity="0.035" />
        <line x1="0%" y1="80%" x2="20%" y2="100%" stroke="#FFFFFF" strokeWidth="1" opacity="0.04" />

        <polygon points="200,300 220,260 240,300" fill="none" stroke="#C5A059" strokeWidth="1" opacity="0.035" />
        <polygon points="600,150 620,110 640,150" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.03" />

        <rect x="80%" y="30%" width="30" height="30" fill="none" stroke="#C5A059" strokeWidth="1" opacity="0.035" rx="2" />
        <rect x="5%" y="40%" width="24" height="24" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.04" rx="2" />
        <rect x="45%" y="90%" width="20" height="20" fill="none" stroke="#C5A059" strokeWidth="1" opacity="0.03" rx="1" />

        <circle cx="25%" cy="25%" r="4" fill="none" stroke="#C5A059" strokeWidth="1" opacity="0.04" />
        <circle cx="60%" cy="10%" r="3" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.035" />
        <circle cx="80%" cy="90%" r="4" fill="none" stroke="#C5A059" strokeWidth="1" opacity="0.04" />
        <circle cx="40%" cy="70%" r="3" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.04" />
        <circle cx="95%" cy="40%" r="3.5" fill="none" stroke="#C5A059" strokeWidth="1" opacity="0.035" />
        <circle cx="10%" cy="95%" r="3" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.04" />
      </svg>
    </div>
  );
}
