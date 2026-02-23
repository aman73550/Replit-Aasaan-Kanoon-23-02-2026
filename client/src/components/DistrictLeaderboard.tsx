import React, { useState, useEffect } from 'react';
import { Trophy, Medal, X, ChevronDown, Crown, Star, ArrowLeft } from 'lucide-react';

export interface LeaderboardEntry {
  id: string;
  displayName?: string;
  ktsMonthlyScore: number;
  practiceDistrict: string;
  isCurrentUser: boolean;
  rank: number;
}

interface DistrictLeaderboardProps {
  onClose: () => void;
  userDistrict?: string;
  userState?: string;
  currentUserId?: string;
}

const STATE_DISTRICTS: Record<string, string[]> = {
  "Uttar Pradesh": [
    "Agra", "Aligarh", "Ambedkar Nagar", "Amethi", "Amroha", "Auraiya", "Ayodhya", "Azamgarh", 
    "Baghpat", "Bahraich", "Ballia", "Balrampur", "Banda", "Barabanki", "Bareilly", "Basti", 
    "Bhadohi", "Bijnor", "Budaun", "Bulandshahr", "Chandauli", "Chitrakoot", "Deoria", "Etah", 
    "Etawah", "Farrukhabad", "Fatehpur", "Firozabad", "Gautam Buddha Nagar", "Ghaziabad", 
    "Ghazipur", "Gonda", "Gorakhpur", "Hamirpur", "Hapur", "Hardoi", "Hathras", "Jalaun", 
    "Jaunpur", "Jhansi", "Kannauj", "Kanpur Dehat", "Kanpur Nagar", "Kasganj", "Kaushambi", 
    "Kushinagar", "Lakhimpur Kheri", "Lalitpur", "Lucknow", "Maharajganj", "Mahoba", "Mainpuri", 
    "Mathura", "Mau", "Meerut", "Mirzapur", "Moradabad", "Muzaffarnagar", "Pilibhit", "Pratapgarh", 
    "Prayagraj", "Raebareli", "Rampur", "Saharanpur", "Sambhal", "Sant Kabir Nagar", "Shahjahanpur", 
    "Shamli", "Shravasti", "Siddharthnagar", "Sitapur", "Sonbhadra", "Sultanpur", "Unnao", "Varanasi"
  ],
  "Delhi": ["New Delhi", "North Delhi", "South Delhi", "East Delhi", "West Delhi"],
  "Bihar": ["Patna", "Gaya", "Muzaffarpur", "Bhagalpur", "Purnia", "Darbhanga", "Arrah", "Begusarai"]
};

const STATES = Object.keys(STATE_DISTRICTS);

const DistrictLeaderboard: React.FC<DistrictLeaderboardProps> = ({ onClose, userDistrict, userState, currentUserId }) => {
  const [selectedState, setSelectedState] = useState(userState || "Uttar Pradesh");
  const [selectedDistrict, setSelectedDistrict] = useState(userDistrict || (STATE_DISTRICTS[userState || "Uttar Pradesh"]?.[0] || "Lucknow"));
  const [showPicker, setShowPicker] = useState<'none' | 'state' | 'district'>('none');
  const [loading, setLoading] = useState(true);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  const districts = STATE_DISTRICTS[selectedState] || [];

  useEffect(() => {
    const fetchLeaderboard = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/kts/leaderboard/district?district=${encodeURIComponent(selectedDistrict)}&userId=${currentUserId || ''}`);
        if (!res.ok) throw new Error("Failed to fetch");
        const data = await res.json();
        setLeaderboard(data);
      } catch (err) {
        console.error("Leaderboard fetch error:", err);
        setLeaderboard([]);
      }
      setLoading(false);
    };

    fetchLeaderboard();
  }, [selectedDistrict, currentUserId]);

  const getRankColor = (rank: number) => {
    switch (rank) {
      case 1: return "bg-yellow-500";
      case 2: return "bg-gray-400";
      case 3: return "bg-orange-500";
      default: return "bg-[#1A2B47]";
    }
  };

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1: return <Crown size={24} className="text-yellow-400" />;
      case 2: return <Medal size={22} className="text-gray-300" />;
      case 3: return <Medal size={22} className="text-orange-400" />;
      default: return <span className="text-lg font-bold text-gray-400">#{rank}</span>;
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-scaleIn"
    >
      <div className="bg-white dark:bg-[#0f1219] w-full h-full md:max-w-2xl md:h-[90vh] md:rounded-[2.5rem] overflow-hidden flex flex-col border border-white/[0.06] relative">
        <div className="bg-[#1A2B47] p-6 text-white relative">
          <button 
            onClick={onClose}
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
          >
            <X size={18} />
          </button>
          
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-2xl bg-[#C5A059] flex items-center justify-center">
              <Trophy size={28} className="text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold font-playfair tracking-tight">KTS Championship</h2>
              <p className="text-[10px] text-gray-400 uppercase tracking-widest font-semibold">Monthly District Leaders</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button 
              onClick={() => setShowPicker(showPicker === 'state' ? 'none' : 'state')}
              className="flex items-center gap-2 bg-white/10 px-4 py-2 rounded-xl text-sm font-semibold border border-white/5 hover:bg-white/20 transition-all active:scale-95"
            >
              <span>{selectedState}</span>
              <ChevronDown size={14} className={`transition-transform ${showPicker === 'state' ? 'rotate-180' : ''}`} />
            </button>

            <button 
              onClick={() => setShowPicker(showPicker === 'district' ? 'none' : 'district')}
              className="flex items-center gap-2 bg-white/10 px-4 py-2 rounded-xl text-sm font-semibold border border-white/5 hover:bg-white/20 transition-all active:scale-95"
            >
              <span>{selectedDistrict}</span>
              <ChevronDown size={14} className={`transition-transform ${showPicker === 'district' ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>

        {showPicker !== 'none' && (
          <div
            className="absolute inset-x-0 top-[180px] z-[70] p-4 bg-white dark:bg-[#1a1f2b] border border-white/[0.06] max-h-[50vh] overflow-y-auto rounded-b-[2rem] animate-fadeIn"
          >
            <div className="grid grid-cols-2 gap-2">
              {(showPicker === 'state' ? STATES : districts).map(item => (
                <button
                  key={item}
                  onClick={() => { 
                    if (showPicker === 'state') {
                      setSelectedState(item);
                      setSelectedDistrict(STATE_DISTRICTS[item]?.[0] || "");
                    } else {
                      setSelectedDistrict(item);
                    }
                    setShowPicker('none'); 
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                    (showPicker === 'state' ? selectedState : selectedDistrict) === item 
                      ? 'bg-[#B08A3E] text-white' 
                      : 'bg-white dark:bg-[#1e2433] text-[#1A2B47] dark:text-gray-300'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <div className="w-10 h-10 border-4 border-[#C5A059]/20 border-t-[#C5A059] rounded-full animate-spin" />
              <p className="text-sm font-semibold text-gray-500">Calculating Rankings...</p>
            </div>
          ) : (
            <>
              {leaderboard.map((entry) => (
                <div
                  key={entry.id}
                  className={`relative p-4 rounded-3xl flex items-center gap-4 transition-all animate-slideUp ${
                    entry.isCurrentUser 
                      ? 'bg-[#C5A059] text-white scale-105 z-10' 
                      : 'bg-white dark:bg-[#1e2433] border border-gray-200 dark:border-white/5'
                  }`}
                >
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${getRankColor(entry.rank)}`}>
                    {getRankIcon(entry.rank)}
                  </div>
                  
                  <div className="flex-1">
                    <p className={`text-sm font-bold ${entry.isCurrentUser ? 'text-white' : 'text-[#1A2B47] dark:text-gray-100'}`}>
                      {entry.displayName || (entry.isCurrentUser ? 'Aapki Rank' : 'Advocate Member')}
                    </p>
                    <p className={`text-[10px] ${entry.isCurrentUser ? 'text-white/80' : 'text-gray-500 dark:text-gray-400'}`}>
                      {entry.practiceDistrict}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className={`text-lg font-bold ${entry.isCurrentUser ? 'text-white' : 'text-[#C5A059]'}`}>
                      {entry.ktsMonthlyScore}
                    </p>
                    <p className={`text-[8px] font-bold uppercase tracking-tighter ${entry.isCurrentUser ? 'text-white/70' : 'text-gray-400'}`}>
                      Monthly KTS
                    </p>
                  </div>
                </div>
              ))}
              
              <div className="pt-4 px-2">
                <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/20">
                  <div className="flex gap-2">
                    <Star size={16} className="text-blue-500 shrink-0" />
                    <p className="text-[10px] text-blue-700 dark:text-blue-300 font-medium leading-relaxed">
                      Monthly KTS scores ke aadhar par district rankings. Hard work karein aur top rank haasil karein!
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
        
        <div className="p-4 bg-white dark:bg-black/20 backdrop-blur-md border-t border-[#C5A059]/10 flex justify-center">
           <button 
             onClick={onClose}
             className="px-8 py-2.5 rounded-2xl bg-[#1A2B47] dark:bg-[#1B2A4A] text-white text-sm font-bold active:scale-95 transition-all"
           >
             Close
           </button>
        </div>
      </div>
    </div>
  );
};

export default DistrictLeaderboard;
