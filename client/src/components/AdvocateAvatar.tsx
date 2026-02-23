import { useState } from "react";
import { User } from "lucide-react";

interface AdvocateAvatarProps {
  advocateId: string;
  profilePhotoUrl?: string | null;
  isUnlocked: boolean;
  isAdmin?: boolean;
  isVerified?: boolean;
  isSelf?: boolean;
  size?: number;
  className?: string;
}

export default function AdvocateAvatar({
  advocateId,
  profilePhotoUrl,
  isUnlocked,
  isAdmin = false,
  isVerified = false,
  isSelf = false,
  size = 48,
  className = "",
}: AdvocateAvatarProps) {
  const [imgError, setImgError] = useState(false);

  const showRealPhoto = (isAdmin || isSelf || isVerified || isUnlocked) && profilePhotoUrl && !imgError;

  return (
    <div
      className={`rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: showRealPhoto ? '#F5F5F5' : '#1A2B47',
        border: showRealPhoto ? '1px solid rgba(26,43,71,0.1)' : '1px solid rgba(197,160,89,0.3)',
      }}
    >
      {showRealPhoto ? (
        <img
          src={profilePhotoUrl}
          alt="Advocate"
          className="w-full h-full object-cover"
          onError={() => setImgError(true)}
          loading="lazy"
        />
      ) : (
        <User size={size * 0.45} color="#C5A059" strokeWidth={1.8} />
      )}
    </div>
  );
}
