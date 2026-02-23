import { useAppStore } from "@/lib/store";
import { useLocation } from "wouter";

export default function Onboarding() {
  const { completeOnboarding, initGuestSession } = useAppStore();
  const [, setLocation] = useLocation();

  const handleGetStarted = async () => {
    completeOnboarding();
    await initGuestSession();
    setLocation('/home');
  };

  return (
    <div className="fixed inset-0 w-full h-full flex flex-col items-center justify-center overflow-hidden bg-white dark:bg-[#0f1219]">
      <div
        className="text-center mb-16 relative animate-slideUp"
      >
        <div
          className="absolute -top-20 left-1/2 -translate-x-1/2 w-40 h-40 bg-[#C5A059]/10 dark:bg-[#C5A059]/5 blur-3xl rounded-full animate-fadeIn"
        />
        <h1
          className="tracking-tighter mb-3 font-bold text-[88px] leading-none text-[#1A2B47] dark:text-white"
          style={{ 
            fontFamily: "sans-serif",
            textShadow: "2px 2px 4px rgba(0,0,0,0.05)"
          }}
        >
          Aasaan <span className="text-[#C5A059]">Kanoon</span>
        </h1>
        <div className="flex items-center justify-center gap-4">
          <div className="h-[1px] w-8 bg-[#C5A059]/30" />
          <p
            className="text-[10px] tracking-[0.5em] font-extrabold uppercase text-[#1A2B47]/60 dark:text-white/60"
          >
            Justice for Bharat
          </p>
          <div className="h-[1px] w-8 bg-[#C5A059]/30" />
        </div>
      </div>

      <div
        className="w-full max-w-xs px-8 space-y-8 animate-slideUp"
      >
        <div className="flex flex-col gap-4 items-center">
          <button
            data-testid="button-get-started"
            className="w-full font-bold py-5 px-8 rounded-xl transition-all duration-200 active:scale-[0.98] text-center text-xl bg-[#1A2B47] hover:bg-[#152339] text-white"
            onClick={handleGetStarted}
          >
            Get Started
          </button>

          <button
            data-testid="link-login"
            className="w-auto bg-transparent font-semibold py-2 px-6 rounded-xl transition-all duration-200 text-sm border border-gray-200 dark:border-gray-700 text-[#1A2B47]/60 dark:text-white/60 hover:bg-gray-50 dark:hover:bg-white/5 active:scale-[0.98]"
            onClick={() => setLocation('/login')}
          >
            Login
          </button>
        </div>

        <div className="pt-4">
          <p
            className="text-center text-[10px] font-bold uppercase tracking-[0.25em] text-[#1A2B47]/40 dark:text-white/40"
          >
            Trusted Legal Access for Everyone
          </p>
        </div>
      </div>
    </div>
  );
}
