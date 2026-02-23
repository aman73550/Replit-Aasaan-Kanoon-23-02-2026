import { useState, useRef, useEffect, useCallback } from "react";
import { useAppStore } from "@/lib/store";
import { useLocation } from "wouter";
import { ArrowLeft, Phone, Scale, User, MapPin, ChevronRight, Upload, Shield, Award, FileText, Camera } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { retrievePendingAction } from "@/lib/pendingAction";

type AuthStage = 'phone' | 'otp' | 'role_select' | 'profile_complete' | 'advocate_register' | 'deed_writer_register';
type UserStatus = 'new_user' | 'single_role' | 'dual_role';

function AshokChakraSVG({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 200 200" fill="none">
      <circle cx="100" cy="100" r="90" stroke="currentColor" strokeWidth="2" opacity="0.15" />
      <circle cx="100" cy="100" r="30" stroke="currentColor" strokeWidth="2" opacity="0.15" />
      {Array.from({ length: 24 }).map((_, i) => {
        const angle = (i * 15 * Math.PI) / 180;
        const x1 = 100 + 30 * Math.cos(angle);
        const y1 = 100 + 30 * Math.sin(angle);
        const x2 = 100 + 90 * Math.cos(angle);
        const y2 = 100 + 90 * Math.sin(angle);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="currentColor" strokeWidth="1" opacity="0.1" />;
      })}
    </svg>
  );
}

export default function Login() {
  const [stage, setStage] = useState<AuthStage>('phone');
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [mockOtp, setMockOtp] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [userStatus, setUserStatus] = useState<UserStatus>('new_user');
  const [selectedRole, setSelectedRole] = useState<string>("");
  const [displayName, setDisplayName] = useState("");
  const [city, setCity] = useState("");
  const [barCouncilId, setBarCouncilId] = useState("");
  const [barCouncilName, setBarCouncilName] = useState("");
  const [scanningId, setScanningId] = useState(false);
  const [scanResult, setScanResult] = useState<{ name: string; id: string } | null>(null);
  const [generatedMasterId, setGeneratedMasterId] = useState("");

  const { loginWithOtp, setActiveRole } = useAppStore();
  const [, setLocation] = useLocation();
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const getPostLoginRoute = useCallback(() => {
    const pending = retrievePendingAction();
    if (pending?.returnTo) return pending.returnTo;
    return '/home';
  }, []);

  useEffect(() => {
    if (resendTimer > 0) {
      const t = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [resendTimer]);

  const handleSendOtp = async () => {
    if (phone.length !== 10) {
      setError("Please enter a valid 10-digit mobile number");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await apiRequest('POST', '/api/auth/send-otp', { phone });
      const data = await res.json();
      if (data.success) {
        setMockOtp(data.mockOtp);
        setStage('otp');
        setResendTimer(30);
        setTimeout(() => otpRefs.current[0]?.focus(), 100);
      }
    } catch (err: any) {
      setError("Failed to send OTP. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    if (value.length > 1) value = value.slice(-1);
    if (value && !/^\d$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);
    if (value && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }

    // Auto verify if all digits are entered
    if (value && newOtp.every(d => d !== "")) {
      handleVerifyOtp(newOtp.join(""));
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    const newOtp = [...otp];
    for (let i = 0; i < pasted.length; i++) {
      newOtp[i] = pasted[i];
    }
    setOtp(newOtp);
    
    if (pasted.length === 6) {
      handleVerifyOtp(pasted);
    } else {
      const nextEmpty = newOtp.findIndex(d => !d);
      if (nextEmpty >= 0) otpRefs.current[nextEmpty]?.focus();
      else otpRefs.current[5]?.focus();
    }
  };

  const handleVerifyOtp = async (otpOverride?: string) => {
    const otpString = otpOverride || otp.join("");
    if (otpString.length !== 6) {
      setError("Please enter the complete 6-digit OTP");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await apiRequest('POST', '/api/auth/verify-otp', { phone, otp: otpString });
      const data = await res.json();

      if (!data.verified) {
        setError("Invalid OTP. Please try again.");
        return;
      }

      setUserStatus(data.status);

      if (data.status === 'single_role') {
        loginWithOtp(data.user);
        setActiveRole(data.user.role);
        setLocation(getPostLoginRoute());
      } else if (data.status === 'dual_role') {
        setStage('role_select');
      } else {
        setStage('role_select');
      }
    } catch (err: any) {
      setError("Verification failed. Check OTP and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleRoleSelect = async (role: string) => {
    setSelectedRole(role);
    setError("");

    if (userStatus === 'dual_role') {
      setLoading(true);
      try {
        const res = await apiRequest('POST', '/api/auth/login-as-role', { phone, role });
        const userData = await res.json();
        loginWithOtp(userData);
        setActiveRole(role);
        setLocation(getPostLoginRoute());
      } catch {
        setError("Login failed. Try again.");
      } finally {
        setLoading(false);
      }
    } else {
      if (role === 'advocate') {
        setLoading(true);
        try {
          const res = await apiRequest('POST', '/api/auth/complete-profile', {
            phone,
            role: 'advocate',
          });
          const userData = await res.json();
          loginWithOtp(userData);
          setActiveRole('advocate');
          setLocation(getPostLoginRoute());
        } catch {
          setError("Registration failed. Try again.");
        } finally {
          setLoading(false);
        }
        return;
      }
      if (role === 'deed_writer') {
        setLoading(true);
        try {
          const res = await apiRequest('POST', '/api/auth/complete-profile', {
            phone,
            role: 'deed_writer',
          });
          const userData = await res.json();
          loginWithOtp(userData);
          setActiveRole('deed_writer');
          setLocation('/deed-writer-register');
        } catch {
          setError("Registration failed. Try again.");
        } finally {
          setLoading(false);
        }
        return;
      }
      if (!phone || phone.length !== 10) {
        setError("Invalid phone number. Please go back and verify.");
        return;
      }
      setLoading(true);
      try {
        const res = await apiRequest('POST', '/api/auth/complete-profile', {
          phone,
          role: 'customer',
        });
        const userData = await res.json();
        loginWithOtp(userData);
        setActiveRole('customer');
        setLocation(getPostLoginRoute());
      } catch (err: any) {
        setError(err.message || "Registration failed. Try again.");
      } finally {
        setLoading(false);
      }
    }
  };

  const handleBarCouncilScan = async (file: File) => {
    setScanningId(true);
    setError("");
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = (reader.result as string).split(',')[1];
        try {
          const res = await apiRequest('POST', '/api/advocate/scan-bar-council', {
            imageBase64: base64,
            mimeType: file.type,
          });
          const data = await res.json();
          if (data.success) {
            setScanResult({ name: data.name, id: data.barCouncilId });
            setBarCouncilId(data.barCouncilId);
            setBarCouncilName(data.name);
            if (data.name && !displayName) setDisplayName(data.name);
          } else {
            setError("Could not read Bar Council ID. Please enter details manually.");
          }
        } catch {
          setError("AI scan failed. Please enter details manually.");
        } finally {
          setScanningId(false);
        }
      };
      reader.readAsDataURL(file);
    } catch {
      setScanningId(false);
      setError("Failed to read file.");
    }
  };

  const handleAdvocateRegister = async () => {
    if (!displayName.trim() || !city.trim() || !barCouncilId.trim()) {
      setError("Please fill in all required fields");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await apiRequest('POST', '/api/advocate/register', {
        phone,
        displayName: displayName.trim(),
        city: city.trim(),
        barCouncilId: barCouncilId.trim(),
        barCouncilName: barCouncilName.trim() || undefined,
      });
      const data = await res.json();
      if (data.masterId) {
        setGeneratedMasterId(data.masterId);
      }
      loginWithOtp(data.user);
      setActiveRole('advocate');
      setLocation(getPostLoginRoute());
    } catch (err: any) {
      setError("Registration failed. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleProfileComplete = async () => {
    const isAdvRole = selectedRole === 'advocate' || selectedRole === 'both';
    if (!isAdvRole && (!displayName.trim() || !city.trim())) {
      setError("Please fill in all fields");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const body: any = { phone, role: selectedRole };
      if (displayName.trim()) body.displayName = displayName.trim();
      if (city.trim()) body.city = city.trim();
      const res = await apiRequest('POST', '/api/auth/complete-profile', body);
      const userData = await res.json();
      loginWithOtp(userData);
      setActiveRole(selectedRole);
      setLocation(getPostLoginRoute());
    } catch (err: any) {
      setError("Registration failed. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendTimer > 0) return;
    setOtp(["", "", "", "", "", ""]);
    setError("");
    try {
      const res = await apiRequest('POST', '/api/auth/send-otp', { phone });
      const data = await res.json();
      if (data.success) {
        setMockOtp(data.mockOtp);
        setResendTimer(30);
      }
    } catch {
      setError("Failed to resend OTP.");
    }
  };

  const goBack = () => {
    setError("");
    if (stage === 'otp') { setStage('phone'); setOtp(["","","","","",""]); }
    else if (stage === 'role_select') { setStage('otp'); }
    else if (stage === 'profile_complete' || stage === 'advocate_register' || stage === 'deed_writer_register') { setStage('role_select'); }
    else { setLocation('/'); }
  };

  const slideVariants = {
    enter: { x: 80, opacity: 0 },
    center: { x: 0, opacity: 1 },
    exit: { x: -80, opacity: 0 },
  };

  const slideTransition = {
    duration: 0.2,
    ease: "easeOut" as const
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#0f1219] flex flex-col relative overflow-hidden font-sans">
      <div className="absolute inset-0 pointer-events-none z-0">
        <div className="absolute top-0 right-0 w-64 h-64 rounded-full bg-[#C5A059]/10 -translate-y-1/3 translate-x-1/4" />
        <div className="absolute bottom-0 left-0 w-48 h-48 rounded-full bg-[#1A2B47]/5 translate-y-1/4 -translate-x-1/4" />
        <svg className="absolute top-8 left-6 opacity-[0.04]" width="60" height="60" viewBox="0 0 100 100">
          <path d="M50 5 L95 50 L50 95 L5 50 Z" fill="currentColor" className="text-[#1A2B47] dark:text-gray-100" />
        </svg>
        <svg className="absolute bottom-20 right-8 opacity-[0.04]" width="40" height="40" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="45" fill="currentColor" className="text-[#C5A059]" />
        </svg>
      </div>

      <div className="relative z-10 p-6 flex-1 flex flex-col">
        <button
          onClick={goBack}
          className="w-10 h-10 rounded-xl bg-white dark:bg-[#1e2433] border border-gray-200 dark:border-gray-700 flex items-center justify-center mb-6 active:scale-95 transition-transform"
          data-testid="button-back"
        >
          <ArrowLeft size={20} className="text-[#1A2B47] dark:text-gray-100 text-current" />
        </button>

        <>
          {stage === 'phone' && (
            <div
              key="phone"
              className="animate-slideUp flex-1 flex flex-col"
            >
              <div className="mb-8">
                <h1 className="text-3xl font-sans font-bold text-[#1A2B47] dark:text-gray-100 mb-1">
                  आपका स्वागत hai
                </h1>
                <p className="text-lg text-gray-500 dark:text-gray-400">Secure Login / Registration via Mobile Number</p>
              </div>

              <div className="bg-white dark:bg-[#1e2433] rounded-xl border border-gray-200 dark:border-gray-700 p-6 mb-6">
                <label className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-3 block">Mobile Number</label>
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center gap-2 h-14 px-4 rounded-xl bg-gray-50 dark:bg-[#0f1219] border border-gray-200 dark:border-gray-700 text-[#1A2B47] dark:text-gray-100 font-semibold shrink-0">
                    <span className="text-xl leading-none">🇮🇳</span>
                    <span className="text-base leading-none">+91</span>
                  </div>
                  <div className="relative flex-1">
                    <Phone size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500 text-current" />
                    <input
                      data-testid="input-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                        setPhone(val);
                        setError("");
                      }}
                      placeholder="Enter Mobile Number"
                      className="w-full h-14 pl-12 pr-4 rounded-xl bg-gray-50 dark:bg-[#0f1219] border border-gray-200 dark:border-gray-700 focus:border-[#1A2B47] focus:outline-none focus:ring-2 focus:ring-[#1A2B47]/20 text-[#1A2B47] dark:text-gray-100 text-base placeholder:text-gray-400 dark:placeholder:text-gray-500 font-medium"
                      maxLength={10}
                    />
                  </div>
                </div>

                {error && (
                  <div className="mt-4 p-3 rounded-xl bg-red-50 text-red-600 text-sm font-medium" data-testid="text-error">
                    {error}
                  </div>
                )}
              </div>

              <button
                data-testid="button-get-otp"
                onClick={handleSendOtp}
                disabled={loading || phone.length !== 10}
                className="w-full h-14 bg-[#1A2B47] hover:bg-[#152339] text-white font-bold text-lg rounded-xl active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Sending...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    Get OTP <ChevronRight size={20} />
                  </span>
                )}
              </button>

              <div className="relative my-5">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-200"></div>
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-gray-50 px-4 text-xs text-gray-400 font-medium">OR</span>
                </div>
              </div>

              <a
                href="/api/login"
                data-testid="button-replit-login"
                className="w-full h-14 bg-white dark:bg-[#1e2433] border border-gray-200 dark:border-gray-700 rounded-xl active:scale-[0.98] transition-all flex items-center justify-center gap-3 font-bold text-[#1A2B47] dark:text-gray-100 text-base"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                </svg>
                Login with Google
              </a>

              <p className="text-center text-xs text-gray-400 mt-4">
                By continuing, you agree to our Terms of Service
              </p>
            </div>
          )}

          {stage === 'otp' && (
            <div
              key="otp"
              className="animate-slideUp flex-1 flex flex-col"
            >
              <div className="mb-8">
                <h1 className="text-3xl font-sans font-bold text-[#1A2B47] dark:text-gray-100 mb-1">
                  Verify OTP
                </h1>
                <p className="text-gray-500 dark:text-gray-400">
                  Code sent to <span className="font-semibold text-[#1A2B47] dark:text-gray-100">+91 {phone.slice(0, 2)}****{phone.slice(6)}</span>
                </p>
              </div>

              <div className="bg-white dark:bg-[#1e2433] rounded-xl border border-gray-200 dark:border-gray-700 p-6 mb-6">
                <label className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-4 block">Enter 6-digit OTP</label>
                <div className="flex gap-2 justify-center mb-4" onPaste={handleOtpPaste}>
                  {otp.map((digit, i) => (
                    <input
                      key={i}
                      ref={(el) => { otpRefs.current[i] = el; }}
                      data-testid={`input-otp-${i}`}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleOtpChange(i, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(i, e)}
                      className={`w-12 h-14 text-center text-xl font-bold rounded-xl bg-gray-50 dark:bg-[#0f1219] border border-gray-200 dark:border-gray-700 focus:border-[#1A2B47] focus:outline-none focus:ring-2 focus:ring-[#1A2B47]/20 text-[#1A2B47] dark:text-gray-100 transition-all`}
                    />
                  ))}
                </div>

                {mockOtp && (
                  <div className="text-center p-2 rounded-lg bg-blue-50 text-blue-700 text-xs font-mono mb-3">
                    Demo OTP: {mockOtp}
                  </div>
                )}

                {error && (
                  <div className="p-3 rounded-xl bg-red-50 text-red-600 text-sm font-medium" data-testid="text-error">
                    {error}
                  </div>
                )}
              </div>

              <button
                data-testid="button-verify-otp"
                onClick={() => handleVerifyOtp()}
                disabled={loading || otp.join("").length !== 6}
                className="w-full h-14 bg-[#1A2B47] hover:bg-[#152339] text-white font-bold text-lg rounded-xl active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Verifying...
                  </span>
                ) : "Verify & Proceed"}
              </button>

              <button
                onClick={handleResendOtp}
                disabled={resendTimer > 0}
                className="mt-4 text-center text-sm text-gray-500 disabled:text-gray-300"
                data-testid="button-resend-otp"
              >
                {resendTimer > 0 ? `Resend OTP in ${resendTimer}s` : "Resend OTP"}
              </button>
            </div>
          )}

          {stage === 'role_select' && (
            <div
              key="role"
              className="animate-slideUp flex-1 flex flex-col"
            >
              <div className="mb-6 text-center relative">
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <AshokChakraSVG className="w-48 h-48 text-[#1B2A4A] opacity-[0.06] animate-[spin_60s_linear_infinite]" />
                </div>
                <h1 className="text-2xl font-sans font-bold text-[#1A2B47] mb-1 relative z-10">
                  {userStatus === 'dual_role' ? 'Aapki Pehchaan' : 'Kaun hain aap?'}
                </h1>
                <p className="text-gray-500 text-sm relative z-10">
                  {userStatus === 'dual_role'
                    ? 'Dual identity detected — choose your avatar'
                    : 'Select your role to begin your journey'}
                </p>
              </div>

              <div className="space-y-3 mb-6">
                <button
                  data-testid="card-customer"
                  onClick={() => handleRoleSelect('customer')}
                  disabled={loading}
                  className="w-full relative overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700 active:scale-[0.97] transition-all disabled:opacity-50 group"
                >
                  <div className="bg-white dark:bg-[#1e2433] p-5 flex items-center gap-4">
                    <div className="w-16 h-16 rounded-xl bg-[#1A2B47] flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
                      <User size={28} className="text-white" />
                    </div>
                    <div className="flex-1 text-left">
                      <h3 className="font-bold text-[#1A2B47] dark:text-gray-100 text-base">Client <span className="text-[11px] text-[#C5A059] font-semibold">(Aam Nagrik)</span></h3>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">Legal help seekers, citizens needing justice</p>
                    </div>
                    <div className="w-8 h-8 rounded-full bg-[#1A2B47]/10 dark:bg-[#C5A059]/10 flex items-center justify-center shrink-0">
                      <ChevronRight size={16} className="text-[#1A2B47] dark:text-[#C5A059]" />
                    </div>
                  </div>
                </button>

                <div className="flex gap-3">
                  <button
                    data-testid="card-advocate"
                    onClick={() => handleRoleSelect('advocate')}
                    disabled={loading}
                    className="flex-1 relative overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700 active:scale-[0.97] transition-all disabled:opacity-50 group"
                  >
                    <div className="bg-white dark:bg-[#1e2433] p-4 flex flex-col items-center text-center gap-2">
                      <div className="w-14 h-14 rounded-xl bg-[#1A2B47] flex items-center justify-center group-hover:scale-105 transition-transform border border-[#C5A059]/30">
                        <Scale size={24} className="text-[#C5A059]" />
                      </div>
                      <div>
                        <h3 className="font-bold text-[#1A2B47] dark:text-gray-100 text-sm">Vakeel</h3>
                        <p className="text-[10px] text-[#C5A059] font-semibold">(Advocate)</p>
                      </div>
                      <p className="text-[9px] text-gray-500 dark:text-gray-400 leading-tight">Bar Council verified professionals</p>
                      <div className="w-full h-0.5 rounded-full bg-[#C5A059] opacity-40 mt-1" />
                    </div>
                  </button>

                  <button
                    data-testid="card-deed-writer"
                    onClick={() => handleRoleSelect('deed_writer')}
                    disabled={loading}
                    className="flex-1 relative overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700 active:scale-[0.97] transition-all disabled:opacity-50 group"
                  >
                    <div className="bg-white dark:bg-[#1e2433] p-4 flex flex-col items-center text-center gap-2">
                      <div className="w-14 h-14 rounded-xl bg-[#1A2B47] flex items-center justify-center group-hover:scale-105 transition-transform border border-[#C5A059]/30">
                        <FileText size={24} className="text-[#C5A059]" />
                      </div>
                      <div>
                        <h3 className="font-bold text-[#1A2B47] dark:text-gray-100 text-sm">Deed Writer</h3>
                        <p className="text-[10px] text-[#C5A059] font-semibold">(Dastavez Lekhak)</p>
                      </div>
                      <p className="text-[9px] text-gray-500 dark:text-gray-400 leading-tight">Registered deed & document writers</p>
                      <div className="w-full h-0.5 rounded-full bg-[#C5A059] opacity-40 mt-1" />
                    </div>
                  </button>
                </div>
              </div>

              {userStatus === 'dual_role' && (
                <div className="bg-[#C5A059]/10 rounded-xl p-3 mb-4 flex items-center gap-3 border border-gray-200">
                  <div className="w-8 h-8 rounded-full bg-[#C5A059] flex items-center justify-center shrink-0">
                    <Award size={16} className="text-white" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#1A2B47]">Dual Identity Detected</p>
                    <p className="text-[10px] text-gray-500">You have both Client & Vakeel profiles linked to this number</p>
                  </div>
                </div>
              )}

              {error && (
                <div className="p-3 rounded-xl bg-red-50 text-red-600 text-sm font-medium" data-testid="text-error">
                  {error}
                </div>
              )}

              {loading && (
                <div className="flex items-center justify-center py-4">
                  <span className="w-6 h-6 border-2 border-[#C5A059] border-t-[#1A2B47] rounded-full animate-spin" />
                </div>
              )}
            </div>
          )}

          {stage === 'profile_complete' && (
            <div
              key="profile"
              className="animate-slideUp flex-1 flex flex-col"
            >
              <div className="mb-8">
                {selectedRole === 'advocate' ? (
                  <>
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-10 h-10 rounded-xl bg-[#1A2B47] border border-[#C5A059]/40 flex items-center justify-center">
                        <Scale size={20} className="text-[#C5A059]" />
                      </div>
                      <div>
                        <h1 className="text-2xl font-sans font-bold text-[#1A2B47]">Swagat, Vakeel Sahab</h1>
                        <p className="text-xs text-[#C5A059] font-semibold">Quick entry — verify later, earn more</p>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <h1 className="text-3xl font-sans font-bold text-[#1A2B47] mb-1">Complete Your Profile</h1>
                    <p className="text-gray-500">Tell us a bit about yourself</p>
                  </>
                )}
              </div>

              <div className={`rounded-xl border border-gray-200 dark:border-gray-700 p-6 mb-6 space-y-5 ${selectedRole === 'advocate' ? 'bg-white border-[#C5A059]/20' : 'bg-gray-50'}`}>
                <div>
                  <label className={`text-sm font-medium mb-2 block ${selectedRole === 'advocate' ? 'text-[#1A2B47] font-bold' : 'text-gray-600'}`}>
                    {selectedRole === 'advocate' ? 'Advocate Name' : 'Your Name'}
                  </label>
                  <div className="relative">
                    <User size={18} className={`absolute left-4 top-1/2 -translate-y-1/2 ${selectedRole === 'advocate' ? 'text-[#C5A059]' : 'text-gray-400'}`} />
                    <input
                      data-testid="input-display-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => { setDisplayName(e.target.value); setError(""); }}
                      placeholder={selectedRole === 'advocate' ? 'Apna naam likhein' : 'Enter your full name'}
                      className={`w-full h-14 pl-12 pr-4 rounded-xl bg-gray-50 border border-gray-200 dark:border-gray-700 focus:border-[#1A2B47] focus:outline-none text-[#1A2B47] placeholder:text-gray-400 ${selectedRole === 'advocate' ? 'focus:ring-2 focus:ring-[#C5A059]/50 border-[#C5A059]/20' : 'focus:ring-2 focus:ring-[#1A2B47]/20'}`}
                    />
                  </div>
                </div>

                <div>
                  <label className={`text-sm font-medium mb-2 block ${selectedRole === 'advocate' ? 'text-[#1A2B47] font-bold' : 'text-gray-600'}`}>
                    {selectedRole === 'advocate' ? 'City / Court Jurisdiction' : 'City'}
                  </label>
                  <div className="relative">
                    <MapPin size={18} className={`absolute left-4 top-1/2 -translate-y-1/2 ${selectedRole === 'advocate' ? 'text-[#C5A059]' : 'text-gray-400'}`} />
                    <input
                      data-testid="input-city"
                      type="text"
                      value={city}
                      onChange={(e) => { setCity(e.target.value); setError(""); }}
                      placeholder={selectedRole === 'advocate' ? 'Apna shehar likhein' : 'Enter your city'}
                      className={`w-full h-14 pl-12 pr-4 rounded-xl bg-gray-50 border border-gray-200 dark:border-gray-700 focus:border-[#1A2B47] focus:outline-none text-[#1A2B47] placeholder:text-gray-400 ${selectedRole === 'advocate' ? 'focus:ring-2 focus:ring-[#C5A059]/50 border-[#C5A059]/20' : 'focus:ring-2 focus:ring-[#1A2B47]/20'}`}
                    />
                  </div>
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-red-50 text-red-600 text-sm font-medium" data-testid="text-error">
                    {error}
                  </div>
                )}
              </div>

              {selectedRole === 'advocate' && (
                <div className="bg-[#C5A059]/10 rounded-xl p-4 mb-4 border border-[#C5A059]/20">
                  <p className="text-xs font-bold text-[#1A2B47] mb-1">Soft Entry Mode</p>
                  <p className="text-[11px] text-gray-600">Abhi sirf naam aur shehar do — Bar Council ID baad mein dena. Pehle app explore karo, phir verify karo aur <span className="font-bold text-[#C5A059]">+50 AK Credits</span> bonus paao!</p>
                </div>
              )}

              <div className={`rounded-xl border border-gray-200 dark:border-gray-700 p-4 mb-6 flex items-center gap-3 ${selectedRole === 'advocate' ? 'bg-[#1A2B47] border-[#C5A059]/20' : 'bg-gray-50'}`}>
                <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${selectedRole === 'advocate' ? 'bg-[#C5A059]' : 'bg-green-50 border border-green-200'}`}>
                  <span className="text-lg">{selectedRole === 'advocate' ? '⚖️' : '🎁'}</span>
                </div>
                <div>
                  <p className={`text-sm font-bold ${selectedRole === 'advocate' ? 'text-white' : 'text-[#1A2B47]'}`}>20 AK Bonus Credits</p>
                  <p className={`text-xs ${selectedRole === 'advocate' ? 'text-gray-400' : 'text-gray-400'}`}>
                    {selectedRole === 'advocate' ? 'Signup pe milenge — verify karo toh +50 aur!' : 'Added to your wallet on signup'}
                  </p>
                </div>
              </div>

              <button
                data-testid="button-complete-profile"
                onClick={handleProfileComplete}
                disabled={loading || !displayName.trim() || !city.trim()}
                className={`w-full h-14 font-bold text-lg rounded-xl active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                  selectedRole === 'advocate'
                    ? 'bg-[#1A2B47] hover:bg-[#152339] text-[#C5A059] border border-[#C5A059]/30'
                    : 'bg-[#1A2B47] hover:bg-[#152339] text-white'
                }`}
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className={`w-5 h-5 border-2 rounded-full animate-spin ${selectedRole === 'advocate' ? 'border-[#C5A059]/30 border-t-[#C5A059]' : 'border-white/30 border-t-white'}`} />
                    Creating Account...
                  </span>
                ) : selectedRole === 'advocate' ? (
                  <span className="flex items-center justify-center gap-2">
                    <Scale size={20} /> Shuru Karein
                  </span>
                ) : "Create Account & Start"}
              </button>
            </div>
          )}

          {stage === 'advocate_register' && (
            <div
              key="advocate-reg"
              className="animate-slideUp flex-1 flex flex-col"
            >
              <div className="mb-5 relative">
                <div className="absolute -top-2 -right-2 pointer-events-none opacity-[0.04]">
                  <AshokChakraSVG className="w-32 h-32 text-[#C5A059]" />
                </div>
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-xl bg-[#1A2B47] border border-[#C5A059]/40 flex items-center justify-center">
                    <Scale size={20} className="text-[#C5A059]" />
                  </div>
                  <div>
                    <h1 className="text-2xl font-sans font-bold text-[#1A2B47]">
                      Advocate Pehchaan Patra
                    </h1>
                    <p className="text-xs text-[#C5A059] font-semibold">Bar Council Verified Registration</p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-gray-200 dark:border-gray-700 p-5 mb-4 relative overflow-hidden"
                style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23C5A059\' fill-opacity=\'0.03\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")' }}
              >
                <label className="text-sm font-bold text-[#1A2B47] mb-3 block flex items-center gap-2">
                  <Camera size={16} className="text-[#C5A059]" />
                  AI Identity Scan
                </label>
                <p className="text-xs text-gray-600 mb-3">Upload your Bar Council ID card — AI will extract your name and ID number automatically</p>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleBarCouncilScan(file);
                  }}
                />

                <button
                  data-testid="button-scan-barcouncil"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={scanningId}
                  className="w-full h-16 rounded-xl border-2 border-dashed border-[#C5A059]/40 bg-gray-50 flex items-center justify-center gap-3 hover:border-[#C5A059]/70 transition-all active:scale-[0.98] disabled:opacity-50"
                >
                  {scanningId ? (
                    <span className="flex items-center gap-2 text-[#C5A059]">
                      <span className="w-5 h-5 border-2 border-[#C5A059]/30 border-t-[#C5A059] rounded-full animate-spin" />
                      <span className="text-sm font-semibold">AI Scanning...</span>
                    </span>
                  ) : (
                    <>
                      <Upload size={20} className="text-[#C5A059]" />
                      <span className="text-sm font-semibold text-[#1A2B47]">
                        {scanResult ? 'Re-scan ID Card' : 'Upload / Capture ID Card'}
                      </span>
                    </>
                  )}
                </button>

                {scanResult && (
                  <div
                    className="animate-slideUp mt-3 p-3 rounded-xl bg-green-50 border border-green-200"
                  >
                    <p className="text-xs font-bold text-green-700 mb-1">AI Scan Successful</p>
                    <p className="text-xs text-green-600">Name: <span className="font-semibold">{scanResult.name}</span></p>
                    <p className="text-xs text-green-600">ID: <span className="font-semibold">{scanResult.id}</span></p>
                  </div>
                )}
              </div>

              <div className="space-y-3 mb-4">
                <div>
                  <label className="text-xs font-bold text-[#1A2B47] mb-1.5 block">Full Name (as on Bar Council ID)</label>
                  <div className="relative">
                    <User size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#C5A059]" />
                    <input
                      data-testid="input-advocate-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => { setDisplayName(e.target.value); setError(""); }}
                      placeholder="Advocate Name"
                      className="w-full h-12 pl-10 pr-4 rounded-xl bg-gray-50 border border-gray-200 dark:border-gray-700 focus:border-[#1A2B47] focus:outline-none focus:ring-2 focus:ring-[#C5A059]/50 text-[#1A2B47] text-sm placeholder:text-gray-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-[#1A2B47] mb-1.5 block">Bar Council Registration ID</label>
                  <div className="relative">
                    <FileText size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#C5A059]" />
                    <input
                      data-testid="input-bar-council-id"
                      type="text"
                      value={barCouncilId}
                      onChange={(e) => { setBarCouncilId(e.target.value); setError(""); }}
                      placeholder="e.g., UP/1234/2020"
                      className="w-full h-12 pl-10 pr-4 rounded-xl bg-gray-50 border border-gray-200 dark:border-gray-700 focus:border-[#1A2B47] focus:outline-none focus:ring-2 focus:ring-[#C5A059]/50 text-[#1A2B47] text-sm placeholder:text-gray-400 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-[#1A2B47] mb-1.5 block">City / Court Jurisdiction</label>
                  <div className="relative">
                    <MapPin size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#C5A059]" />
                    <input
                      data-testid="input-advocate-city"
                      type="text"
                      value={city}
                      onChange={(e) => { setCity(e.target.value); setError(""); }}
                      placeholder="Enter your city"
                      className="w-full h-12 pl-10 pr-4 rounded-xl bg-gray-50 border border-gray-200 dark:border-gray-700 focus:border-[#1A2B47] focus:outline-none focus:ring-2 focus:ring-[#C5A059]/50 text-[#1A2B47] text-sm placeholder:text-gray-400"
                    />
                  </div>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-50 text-red-600 text-sm font-medium mb-3" data-testid="text-error">
                  {error}
                </div>
              )}

              <div className="bg-[#C5A059]/10 rounded-xl p-3 mb-4 flex items-center gap-3 border border-[#C5A059]/20">
                <div className="w-9 h-9 rounded-full bg-[#C5A059] flex items-center justify-center shrink-0">
                  <Shield size={16} className="text-white" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#1A2B47]">Secret Master ID</p>
                  <p className="text-[10px] text-gray-500">A unique Digital Key will be generated for stealth login</p>
                </div>
              </div>

              <button
                data-testid="button-advocate-register"
                onClick={handleAdvocateRegister}
                disabled={loading || !displayName.trim() || !city.trim() || !barCouncilId.trim()}
                className="w-full h-14 bg-[#1A2B47] hover:bg-[#152339] text-[#C5A059] font-bold text-lg rounded-xl active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed border border-[#C5A059]/30"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-5 h-5 border-2 border-[#C5A059]/30 border-t-[#C5A059] rounded-full animate-spin" />
                    Registering...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    <Scale size={20} /> Register as Advocate
                  </span>
                )}
              </button>
            </div>
          )}
        </>

        <div className="flex justify-center gap-2 mt-auto pt-6 pb-4">
          {(['phone', 'otp', 'role_select', 'profile_complete'] as AuthStage[]).map((s, i) => (
            <div
              key={s}
              className={`h-1 rounded-full transition-all duration-200 ${
                stage === s || (['phone', 'otp', 'role_select', 'profile_complete', 'advocate_register'].indexOf(stage) > i)
                  ? selectedRole === 'advocate' ? 'w-8 bg-[#C5A059]' : 'w-8 bg-[#1A2B47]'
                  : 'w-4 bg-gray-300'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
