import DistrictLeaderboard from "@/components/DistrictLeaderboard";
import { useAppStore } from "@/lib/store";
import { useLocation } from "wouter";

export default function LeaderboardPage() {
  const { user } = useAppStore();
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen bg-white dark:bg-[#0f1219]">
      <DistrictLeaderboard 
        onClose={() => setLocation('/home')} 
        userDistrict={user?.practiceDistrict ?? undefined}
        userState={user?.practiceState ?? undefined}
        currentUserId={user?.id}
      />
    </div>
  );
}