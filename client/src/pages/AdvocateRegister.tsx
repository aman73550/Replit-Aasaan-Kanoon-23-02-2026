import { useState, useRef } from "react";
import { useLocation } from "wouter";
import { useAppStore } from "@/lib/store";
import {
  ArrowLeft, Camera, ChevronDown, Check, Loader2, Award,
  MapPin, Scale, Shield, Crown, Lock, X, Users, Star, AlertTriangle, ArrowRight
} from "lucide-react";
import {
  getStates, getDistricts, getTehsils, PRACTICE_AREA_CHIPS
} from "@/lib/india-locations";

function AshokaWatermark() {
  return (
    <svg className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] opacity-[0.03] pointer-events-none z-0" viewBox="0 0 200 200" fill="none">
      <circle cx="100" cy="60" r="25" stroke="#C5A059" strokeWidth="1.5" />
      <rect x="90" y="85" width="20" height="60" rx="3" stroke="#C5A059" strokeWidth="1.5" />
      <rect x="70" y="145" width="60" height="8" rx="2" stroke="#C5A059" strokeWidth="1.5" />
      <line x1="100" y1="35" x2="100" y2="25" stroke="#C5A059" strokeWidth="1.5" />
      <circle cx="100" cy="22" r="3" stroke="#C5A059" strokeWidth="1" />
      {[0, 1, 2, 3].map(i => {
        const a = (i * 90 * Math.PI) / 180 - Math.PI / 2;
        return <line key={i} x1={100 + 18 * Math.cos(a)} y1={60 + 18 * Math.sin(a)} x2={100 + 25 * Math.cos(a)} y2={60 + 25 * Math.sin(a)} stroke="#C5A059" strokeWidth="1" />;
      })}
      <text x="100" y="170" textAnchor="middle" fill="#C5A059" fontSize="6" fontFamily="serif">सत्यमेव जयते</text>
    </svg>
  );
}

function SelectDropdown({
  label, value, options, onChange, placeholder, disabled, testId
}: {
  label: string; value: string; options: string[]; onChange: (v: string) => void; placeholder: string; disabled?: boolean; testId: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const filtered = options.filter(o => o.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="relative">
      <label className="block text-xs font-bold text-[#1a1a4e] mb-1.5 tracking-wide">{label}</label>
      <button
        data-testid={testId}
        type="button"
        disabled={disabled}
        onClick={() => { setOpen(!open); setSearch(""); }}
        className={`w-full h-12 px-4 rounded-xl text-left text-sm flex items-center justify-between transition-all
          ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer active:scale-[0.99]"}
          bg-white
          border border-[#C5A059]/15 text-[#1a1a4e]`}
      >
        <span className={value ? "text-[#1a1a4e]" : "text-gray-400"}>{value || placeholder}</span>
        <ChevronDown size={16} className={`text-[#C5A059] transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      <>
        {open && (
          <div
            className="animate-scaleIn absolute z-30 w-full mt-1 bg-white rounded-xl border border-[#C5A059]/20 max-h-60 overflow-hidden"
          >
            {options.length > 8 && (
              <div className="p-2 border-b border-gray-100">
                <input
                  data-testid={`${testId}-search`}
                  type="text"
                  placeholder="Search..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg bg-gray-50 border-none focus:outline-none text-[#1a1a4e]"
                  autoFocus
                />
              </div>
            )}
            <div className="max-h-48 overflow-y-auto">
              {filtered.length === 0 && (
                <p className="text-xs text-gray-400 dark:text-gray-500 text-center py-4">Koi result nahi mila</p>
              )}
              {filtered.map(opt => (
                <button
                  key={opt}
                  type="button"
                  data-testid={`${testId}-option-${opt.replace(/\s+/g, "-")}`}
                  onClick={() => { onChange(opt); setOpen(false); }}
                  className={`w-full px-4 py-2.5 text-left text-xs hover:bg-[#C5A059]/10 transition-colors flex items-center justify-between
                    ${value === opt ? "bg-[#C5A059]/15 font-semibold text-[#1a1a4e]" : "text-gray-700"}`}
                >
                  {opt}
                  {value === opt && <Check size={14} className="text-[#C5A059]" />}
                </button>
              ))}
            </div>
          </div>
        )}
      </>
    </div>
  );
}

export default function AdvocateRegister() {
  const [, setLocation] = useLocation();
  const { user, loginWithOtp, refreshUser } = useAppStore();
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const auditStatus = (user as any)?.barCouncilAuditStatus || 'none';
  const isProfileLocked = auditStatus === 'pending' || auditStatus === 'verified';

  if (isProfileLocked) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 bg-white dark:bg-[#121212]">
        <AshokaWatermark />
        <div className="w-20 h-20 rounded-full bg-[#B08A3E]/15 flex items-center justify-center mb-5">
          <Lock size={36} className="text-[#B08A3E]" />
        </div>
        <h2 className="text-xl font-sans font-bold text-[#1A2B47] dark:text-gray-100 text-center mb-2">
          {auditStatus === 'pending' ? 'Review Mein Hai' : 'Account Verified'}
        </h2>
        <p className="text-sm text-[#1A2B47]/60 text-center mb-6 max-w-xs">
          {auditStatus === 'pending'
            ? 'Aapka registration admin review mein hai. Jab tak review complete nahi hota, profile edit nahi kar sakte.'
            : 'Aapka account verified hai. Verified account ki profile edit nahi hoti.'}
        </p>
        <button
          onClick={() => setLocation("/accounts")}
          className="px-8 py-3 rounded-xl bg-[#C5A059] text-white font-bold text-sm active:scale-95 transition-transform"
        >
          ← Account Par Jaayein
        </button>
      </div>
    );
  }

  const [step, setStep] = useState(1);
  const [displayName, setDisplayName] = useState(user?.displayName || "");
  const [phone] = useState(user?.phone || "");
  const [practiceLevel, setPracticeLevel] = useState<"district" | "tehsil" | "">("");
  const [pincode, setPincode] = useState("");
  const [pincodeFetching, setPincodeFetching] = useState(false);
  const [pincodeError, setPincodeError] = useState("");
  const [selectedState, setSelectedState] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [selectedTehsil, setSelectedTehsil] = useState("");
  const [tehsilOptions, setTehsilOptions] = useState<string[]>([]);
  const [pincodeVerified, setPincodeVerified] = useState(false);
  const [barCouncilId, setBarCouncilId] = useState("");
  const [bciPhoto, setBciPhoto] = useState<string | null>(null);
  const [profilePhoto, setProfilePhoto] = useState<string | null>(null);
  const profilePhotoRef = useRef<HTMLInputElement>(null);
  const [selectedAreas, setSelectedAreas] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const states = getStates();
  const districts = selectedState ? getDistricts(selectedState) : [];
  const tehsils = selectedState && selectedDistrict ? getTehsils(selectedState, selectedDistrict) : [];

  const pincodeAbortRef = useRef<AbortController | null>(null);

  const handlePincodeFetch = async (code: string) => {
    setPincode(code);
    setPincodeError("");
    if (pincodeAbortRef.current) {
      pincodeAbortRef.current.abort();
    }
    if (code.length !== 6) {
      setPincodeVerified(false);
      setSelectedState("");
      setSelectedDistrict("");
      setSelectedTehsil("");
      setTehsilOptions([]);
      return;
    }
    const controller = new AbortController();
    pincodeAbortRef.current = controller;
    setPincodeFetching(true);
    try {
      const res = await fetch(`https://api.postalpincode.in/pincode/${code}`, { signal: controller.signal });
      const data = await res.json();
      if (controller.signal.aborted) return;
      if (data?.[0]?.Status === "Success" && data[0].PostOffice?.length > 0) {
        const postOffices = data[0].PostOffice;
        const state = postOffices[0].State || "";
        const district = postOffices[0].District || "";
        const uniqueTehsils = [...new Set(postOffices.map((po: any) => po.Block || po.Name).filter(Boolean))] as string[];
        setSelectedState(state);
        setSelectedDistrict(district);
        setTehsilOptions(uniqueTehsils);
        if (uniqueTehsils.length === 1) {
          setSelectedTehsil(uniqueTehsils[0]);
        } else if (uniqueTehsils.length === 0) {
          setSelectedTehsil(district);
          setTehsilOptions([district]);
        } else {
          setSelectedTehsil("");
        }
        setPincodeVerified(true);
        setPincodeError("");
      } else {
        setPincodeError("Invalid pincode. Please check and try again.");
        setPincodeVerified(false);
        setSelectedState("");
        setSelectedDistrict("");
        setSelectedTehsil("");
        setTehsilOptions([]);
      }
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      setPincodeError("Could not fetch pincode data. Check your internet.");
      setPincodeVerified(false);
    }
    setPincodeFetching(false);
  };

  const compressImage = (file: File, maxWidth = 1200, quality = 0.75): Promise<string> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        let w = img.width;
        let h = img.height;
        if (w > maxWidth) {
          h = Math.round(h * (maxWidth / w));
          w = maxWidth;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas not supported'));
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image load failed')); };
      img.src = url;
    });
  };

  const handleCameraCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file);
      setBciPhoto(compressed);
    } catch {
      const reader = new FileReader();
      reader.onload = () => setBciPhoto(reader.result as string);
      reader.readAsDataURL(file);
    }
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  const handleProfilePhotoCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file, 800, 0.8);
      setProfilePhoto(compressed);
    } catch {
      const reader = new FileReader();
      reader.onload = () => setProfilePhoto(reader.result as string);
      reader.readAsDataURL(file);
    }
    if (profilePhotoRef.current) profilePhotoRef.current.value = '';
  };

  const toggleArea = (areaId: string) => {
    setSelectedAreas(prev => {
      if (prev.includes(areaId)) return prev.filter(a => a !== areaId);
      if (prev.length >= 3) return prev;
      return [...prev, areaId];
    });
  };

  const canProceedStep1 = displayName.length >= 2 && phone.length === 10;
  const canProceedStep2 = practiceLevel && pincodeVerified && selectedState && selectedDistrict && (practiceLevel === "district" || selectedTehsil);
  const canProceedStep3 = barCouncilId.length >= 3;
  const canProceedStep4 = selectedAreas.length >= 1;

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError("");

    try {
      const res = await fetch("/api/advocate/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          displayName,
          city: selectedDistrict,
          pincode,
          barCouncilId,
          practiceLevel,
          practiceState: selectedState,
          practiceDistrict: selectedDistrict,
          practiceTehsil: practiceLevel === "tehsil" ? selectedTehsil : undefined,
          practiceAreas: selectedAreas,
          bciPhotoData: bciPhoto || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({ message: "Registration failed" }));
        throw new Error(data.message);
      }

      const data = await res.json();
      if (data.user) {
        loginWithOtp(data.user);

        if (profilePhoto) {
          try {
            await fetch("/api/advocate/upload-photo", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ userId: data.user.id, photoData: profilePhoto }),
            });
          } catch {}
        }
      }
      await refreshUser();
      setSuccess(true);
    } catch (err: any) {
      setError(err.message || "Registration failed. Please try again.");
    }
    setSubmitting(false);
  };

  if (success) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 bg-white dark:bg-[#121212]">
        <AshokaWatermark />
        <div
          className="animate-scaleIn w-24 h-24 rounded-full bg-[#C5A059] flex items-center justify-center mb-6">
          <Check size={40} className="text-white" />
        </div>
        <h2
          className="animate-slideUp text-2xl font-sans font-bold text-[#C5A059] text-center mb-2">
          पंजीकरण सफल!
        </h2>
        <p
          className="animate-slideUp text-sm text-[#1A2B47]/60 text-center mb-2 max-w-xs">
          Registration Submitted Successfully
        </p>
        <p
          className="animate-slideUp text-xs text-[#1A2B47]/60 text-center mb-8 max-w-xs">
          Aapka registration admin review ke liye bheja gaya hai. Verification hone par aapko Gold Badge milega.
        </p>
        <button
          data-testid="button-go-home"
          onClick={() => setLocation("/accounts")}
          className="animate-scaleIn px-8 py-3 rounded-xl bg-[#C5A059] text-white font-bold text-sm active:scale-95 transition-transform"
        >
          Account Dekhein →
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative bg-white dark:bg-[#121212]">
      <AshokaWatermark />

      <div className="relative z-10 px-4 pt-4 pb-32">
        <div className="flex items-center gap-3 mb-6">
          <button
            data-testid="button-back"
            onClick={() => { step > 1 ? setStep(step - 1) : setLocation("/accounts"); }}
            className="w-10 h-10 rounded-xl bg-white dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] flex items-center justify-center active:scale-95 transition-transform"
          >
            <ArrowLeft size={18} className="text-[#C5A059]" />
          </button>
          <div className="flex-1">
            <h1 className="text-xl font-sans font-bold text-[#C5A059]" data-testid="text-page-title">
              अधिवक्ता पंजीकरण
            </h1>
            <p className="text-[10px] text-[#1A2B47]/70">Advocate Registration</p>
          </div>
          <Scale size={20} className="text-[#C5A059]/40" />
        </div>

        <div className="flex gap-1.5 mb-6">
          {[1, 2, 3, 4].map(s => (
            <div key={s} className="flex-1 h-1.5 rounded-full overflow-hidden bg-[#1A2B47]/10">
              <div
                className="h-full rounded-full"
                style={{ background: s <= step ? "#C5A059" : "transparent" }}
              />
            </div>
          ))}
        </div>

        <div className="text-center mb-5">
          <span className="text-[10px] font-bold text-[#C5A059]/60 uppercase tracking-widest">
            Step {step} of 4
          </span>
        </div>

        <>
          {step === 1 && (
            <div key="step1"
              className="animate-slideUp space-y-5">
              <div className="p-5 rounded-2xl bg-white dark:bg-[#1A2B47] border border-gray-200 dark:border-[#2A3F5F]">
                <div className="flex items-center gap-2 mb-4">
                  <Shield size={16} className="text-[#C5A059]" />
                  <h3 className="text-sm font-bold text-[#1A2B47] dark:text-gray-100">Personal Details</h3>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-[#1A2B47]/70 dark:text-gray-300 mb-1.5">Full Name / पूरा नाम</label>
                    <input
                      data-testid="input-display-name"
                      type="text"
                      value={displayName}
                      onChange={e => setDisplayName(e.target.value)}
                      placeholder="e.g. Advocate Rajesh Kumar"
                      className="w-full h-12 px-4 rounded-xl bg-white dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] text-[#1A2B47] dark:text-gray-100 text-sm placeholder:text-[#1A2B47]/50 dark:placeholder:text-gray-500 focus:outline-none focus:border-[#C5A059]/40"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1A2B47]/70 dark:text-gray-300 mb-1.5">Mobile Number / मोबाइल नंबर</label>
                    <input
                      data-testid="input-phone"
                      type="tel"
                      maxLength={10}
                      value={phone}
                      readOnly
                      placeholder="10-digit mobile number"
                      className="w-full h-12 px-4 rounded-xl bg-white dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] text-[#1A2B47] dark:text-gray-100 text-sm placeholder:text-[#1A2B47]/50 dark:placeholder:text-gray-500 focus:outline-none focus:border-[#C5A059]/40 opacity-70 cursor-not-allowed"
                    />
                    <p className="text-[10px] text-green-400 mt-1 flex items-center gap-1">
                      <Check size={10} /> OTP Verified — phone locked
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1A2B47]/70 dark:text-gray-300 mb-2">Profile Photo / प्रोफाइल फोटो <span className="font-normal text-[#1A2B47]/40">(Optional)</span></label>
                    <input
                      ref={profilePhotoRef}
                      type="file"
                      accept="image/*"
                      capture="user"
                      className="hidden"
                      onChange={handleProfilePhotoCapture}
                    />
                    {!profilePhoto ? (
                      <button
                        type="button"
                        onClick={() => profilePhotoRef.current?.click()}
                        className="w-full flex items-center gap-4 p-4 rounded-xl border border-dashed border-[#C5A059]/30 bg-white active:scale-[0.98] transition-transform"
                      >
                        <div className="w-16 h-16 rounded-full bg-[#1A2B47]/5 border border-[#1A2B47]/10 flex items-center justify-center flex-shrink-0">
                          <Camera size={24} className="text-[#C5A059]" />
                        </div>
                        <div className="text-left">
                          <p className="text-xs font-bold text-[#1A2B47]">Apni photo lagayein</p>
                          <p className="text-[10px] text-[#1A2B47]/50 mt-0.5">Ye photo unlock hone par clients ko dikhegi</p>
                        </div>
                      </button>
                    ) : (
                      <div className="flex items-center gap-4 p-4 rounded-xl border border-[#C5A059]/20 bg-white">
                        <div className="w-16 h-16 rounded-full overflow-hidden border border-[#C5A059]/30 flex-shrink-0">
                          <img src={profilePhoto} alt="Profile" className="w-full h-full object-cover" />
                        </div>
                        <div className="flex-1">
                          <p className="text-xs font-bold text-[#1A2B47] flex items-center gap-1">
                            <Check size={10} className="text-green-500" /> Photo Added
                          </p>
                          <p className="text-[10px] text-[#1A2B47]/50 mt-0.5">Server par compress hogi (200x200 WebP)</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setProfilePhoto(null)}
                          className="w-8 h-8 rounded-lg bg-red-50 border border-red-200 flex items-center justify-center active:scale-95"
                        >
                          <X size={14} className="text-red-500" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <button
                data-testid="button-step1-next"
                disabled={!canProceedStep1}
                onClick={() => setStep(2)}
                className="w-full h-12 rounded-xl bg-[#C5A059] text-white font-bold text-sm active:scale-[0.98] transition-transform disabled:opacity-40 disabled:cursor-not-allowed"
              >
                आगे बढ़ें →
              </button>
            </div>
          )}

          {step === 2 && (
            <div key="step2"
              className="animate-slideUp space-y-5">
              <div className="p-5 rounded-2xl bg-white dark:bg-[#1A2B47] border border-gray-200 dark:border-[#2A3F5F]">
                <div className="flex items-center gap-2 mb-4">
                  <MapPin size={16} className="text-[#C5A059]" />
                  <h3 className="text-sm font-bold text-[#1A2B47] dark:text-gray-100">Practice Location / कार्यक्षेत्र</h3>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-[#1A2B47]/70 dark:text-gray-300 mb-2">Practice Level / स्तर</label>
                    <div className="grid grid-cols-2 gap-3">
                      {(["district", "tehsil"] as const).map(level => (
                        <button
                          key={level}
                          type="button"
                          data-testid={`button-level-${level}`}
                          onClick={() => { setPracticeLevel(level); setSelectedTehsil(""); }}
                          className={`h-12 rounded-xl text-sm font-bold transition-all active:scale-95
                            ${practiceLevel === level
                              ? "bg-[#C5A059] text-white"
                              : "bg-white dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] text-[#1A2B47]/60 dark:text-gray-400"
                            }`}
                        >
                          {level === "district" ? "District Level" : "Tehsil Level"}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white/30 rounded-xl p-4 space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-[#1A2B47]/70 dark:text-gray-300 mb-1.5">Pincode / पिनकोड</label>
                      <div className="relative">
                        <input
                          data-testid="input-pincode"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={pincode}
                          onChange={e => {
                            const val = e.target.value.replace(/\D/g, "");
                            handlePincodeFetch(val);
                          }}
                          placeholder="Enter 6-digit pincode"
                          className="w-full h-12 px-4 rounded-xl bg-white dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] text-[#1A2B47] dark:text-gray-100 text-sm placeholder:text-[#1A2B47]/40 dark:placeholder:text-gray-500 focus:outline-none focus:border-[#C5A059]/40 tracking-widest font-mono text-lg"
                        />
                        {pincodeFetching && (
                          <div className="absolute right-3 top-1/2 -translate-y-1/2">
                            <Loader2 size={18} className="animate-spin text-[#C5A059]" />
                          </div>
                        )}
                        {pincodeVerified && !pincodeFetching && (
                          <div className="absolute right-3 top-1/2 -translate-y-1/2">
                            <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center">
                              <Check size={14} className="text-white" />
                            </div>
                          </div>
                        )}
                      </div>
                      {pincodeError && (
                        <p className="text-[11px] text-red-500 mt-1.5 flex items-center gap-1">
                          <X size={12} /> {pincodeError}
                        </p>
                      )}
                      {pincodeVerified && (
                        <p className="text-[11px] text-green-600 mt-1.5 flex items-center gap-1">
                          <Check size={12} /> Location auto-fetched from pincode
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#1A2B47]/70 dark:text-gray-300 mb-1.5">State / राज्य</label>
                      <input
                        data-testid="input-state"
                        type="text"
                        value={selectedState}
                        readOnly
                        placeholder="Auto-filled from pincode"
                        className="w-full h-12 px-4 rounded-xl bg-gray-100 dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] text-[#1A2B47] dark:text-gray-100 text-sm focus:outline-none cursor-not-allowed opacity-80"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#1A2B47]/70 dark:text-gray-300 mb-1.5">District / जिला</label>
                      <input
                        data-testid="input-district"
                        type="text"
                        value={selectedDistrict}
                        readOnly
                        placeholder="Auto-filled from pincode"
                        className="w-full h-12 px-4 rounded-xl bg-gray-100 dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] text-[#1A2B47] dark:text-gray-100 text-sm focus:outline-none cursor-not-allowed opacity-80"
                      />
                    </div>

                    {practiceLevel === "tehsil" && pincodeVerified && (
                      <div className="animate-slideUp">
                        {tehsilOptions.length > 1 ? (
                          <SelectDropdown
                            label="Tehsil / तहसील"
                            value={selectedTehsil}
                            options={tehsilOptions}
                            onChange={setSelectedTehsil}
                            placeholder="Select Tehsil"
                            testId="select-tehsil"
                          />
                        ) : (
                          <div>
                            <label className="block text-xs font-bold text-[#1A2B47]/70 dark:text-gray-300 mb-1.5">Tehsil / तहसील</label>
                            <input
                              data-testid="input-tehsil"
                              type="text"
                              value={selectedTehsil}
                              readOnly
                              className="w-full h-12 px-4 rounded-xl bg-gray-100 dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] text-[#1A2B47] dark:text-gray-100 text-sm focus:outline-none cursor-not-allowed opacity-80"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <button
                data-testid="button-step2-next"
                disabled={!canProceedStep2}
                onClick={() => setStep(3)}
                className="w-full h-12 rounded-xl bg-[#C5A059] text-white font-bold text-sm active:scale-[0.98] transition-transform disabled:opacity-40 disabled:cursor-not-allowed"
              >
                आगे बढ़ें →
              </button>
            </div>
          )}

          {step === 3 && (
            <div key="step3"
              className="animate-slideUp space-y-5">
              <div className="p-5 rounded-2xl bg-white dark:bg-[#1A2B47] border border-gray-200 dark:border-[#2A3F5F]">
                <div className="flex items-center gap-2 mb-4">
                  <Award size={16} className="text-[#C5A059]" />
                  <h3 className="text-sm font-bold text-[#1A2B47] dark:text-gray-100">BCI Verification</h3>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-[#1A2B47]/70 dark:text-gray-300 mb-1.5">BCI Certificate Number</label>
                    <input
                      data-testid="input-bci-number"
                      type="text"
                      value={barCouncilId}
                      onChange={e => setBarCouncilId(e.target.value.toUpperCase())}
                      placeholder="e.g. UP/5266/2020"
                      className="w-full h-12 px-4 rounded-xl bg-white dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] text-[#1A2B47] dark:text-gray-100 text-sm placeholder:text-[#1A2B47]/50 dark:placeholder:text-gray-500 focus:outline-none focus:border-[#C5A059]/40 tracking-wider font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1A2B47]/70 dark:text-gray-300 mb-2">BCI Certificate Photo (Camera Only)</label>

                    <input
                      ref={cameraInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={handleCameraCapture}
                    />

                    {!bciPhoto && (
                      <button
                        data-testid="button-open-camera"
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        className="w-full h-32 rounded-xl border-2 border-dashed border-[#C5A059]/30 bg-white/5 flex flex-col items-center justify-center gap-2 active:scale-[0.98] transition-transform"
                      >
                        <Camera size={32} className="text-[#C5A059]" />
                        <span className="text-xs text-gray-400 font-medium">Camera se BCI Certificate ki photo lein</span>
                        <span className="text-[10px] text-gray-500">(Gallery se upload allowed nahi hai)</span>
                      </button>
                    )}

                    {bciPhoto && (
                      <div className="relative rounded-xl overflow-hidden border border-[#C5A059]/30">
                        <img src={bciPhoto} alt="BCI Certificate" className="w-full rounded-xl" data-testid="img-bci-preview" />
                        <div className="absolute top-2 right-2 flex gap-2">
                          <button
                            data-testid="button-retake-photo"
                            type="button"
                            onClick={() => { setBciPhoto(null); setTimeout(() => cameraInputRef.current?.click(), 100); }}
                            className="px-3 py-1.5 rounded-lg bg-black/60 text-[10px] text-white font-bold active:scale-95"
                          >
                            Retake
                          </button>
                          <button
                            data-testid="button-remove-photo"
                            type="button"
                            onClick={() => setBciPhoto(null)}
                            className="w-8 h-8 rounded-lg bg-red-500/80 flex items-center justify-center active:scale-95"
                          >
                            <X size={14} className="text-white" />
                          </button>
                        </div>
                        <div className="absolute bottom-2 left-2 px-2 py-1 rounded-md bg-green-500/80 flex items-center gap-1">
                          <Check size={10} className="text-white" />
                          <span className="text-[9px] text-white font-bold">Captured</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <button
                data-testid="button-step3-next"
                disabled={!canProceedStep3}
                onClick={() => setStep(4)}
                className="w-full h-12 rounded-xl bg-[#C5A059] text-white font-bold text-sm active:scale-[0.98] transition-transform disabled:opacity-40 disabled:cursor-not-allowed"
              >
                आगे बढ़ें →
              </button>
            </div>
          )}

          {step === 4 && (
            <div key="step4"
              className="animate-slideUp space-y-6">
              <div className="p-6 rounded-3xl bg-white dark:bg-[#1A2B47] border border-gray-200 dark:border-[#2A3F5F]">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-12 h-12 rounded-2xl bg-[#C5A059]/10 flex items-center justify-center border border-[#C5A059]/20">
                    <Scale size={24} className="text-[#C5A059]" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-[#1A2B47] dark:text-gray-100">अपनी विशेषज्ञता चुनें</h3>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 font-medium tracking-wide">PRACTICE AREAS ({selectedAreas.length}/3)</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {PRACTICE_AREA_CHIPS.map(chip => {
                    const isSelected = selectedAreas.includes(chip.id);
                    const isDisabled = !isSelected && selectedAreas.length >= 3;
                    
                    const getIcon = (id: string) => {
                      if (id.includes('criminal')) return <Shield size={20} />;
                      if (id.includes('civil')) return <Scale size={20} />;
                      if (id.includes('family')) return <Users size={20} />;
                      if (id.includes('property')) return <MapPin size={20} />;
                      if (id.includes('corporate')) return <Award size={20} />;
                      if (id.includes('cyber')) return <Lock size={20} />;
                      return <Scale size={20} />;
                    };

                    return (
                      <button
                        key={chip.id}
                        type="button"
                        data-testid={`chip-${chip.id}`}
                        disabled={isDisabled}
                        onClick={() => toggleArea(chip.id)}
                        className={`group relative flex flex-col items-center justify-center gap-3 p-5 rounded-3xl border-2 transition-all duration-200 active:scale-95 ${
                          isSelected 
                            ? "bg-[#C5A059] border-[#C5A059] text-white" 
                            : "bg-white dark:bg-[#162035] border-gray-100 dark:border-[#2A3F5F] text-[#1A2B47] dark:text-gray-300 hover:border-[#C5A059]/40"
                        } ${isDisabled ? "opacity-20 grayscale cursor-not-allowed" : "cursor-pointer"}`}
                      >
                        <div className={`p-3 rounded-2xl transition-all duration-200 ${isSelected ? "bg-white/25 scale-110" : "bg-[#C5A059]/10 group-hover:bg-[#C5A059]/20"}`}>
                          {getIcon(chip.id)}
                        </div>
                        <div className="text-center">
                          <p className="text-[12px] font-bold leading-tight">{chip.labelHi}</p>
                          <p className={`text-[9px] mt-0.5 font-medium uppercase tracking-tighter opacity-70 ${isSelected ? "text-white" : "text-gray-500"}`}>
                            {chip.id.replace(/-/g, ' ')}
                          </p>
                        </div>
                        {isSelected && (
                          <div
                            className="animate-scaleIn absolute -top-2 -right-2 w-7 h-7 rounded-full bg-white dark:bg-green-500 flex items-center justify-center text-[#C5A059] dark:text-white border-2 border-[#C5A059] dark:border-white"
                          >
                            <Check size={14} strokeWidth={4} />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#C5A059]/5 dark:bg-[#C5A059]/10 border border-[#C5A059]/20 flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-[#C5A059]/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Star size={14} className="text-[#C5A059]" />
                </div>
                <p className="text-[10px] text-[#1A2B47]/70 dark:text-gray-400 leading-relaxed italic font-medium">
                  Note: Aapki selected categories ke basis par hi system aapko relevant leads suggest karega. Sahi specialization choose karein.
                </p>
              </div>

              {error && (
                <div
                  className="animate-slideUp p-4 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center gap-3">
                  <AlertTriangle size={18} className="text-red-500 shrink-0" />
                  <p className="text-xs text-red-500 font-bold">{error}</p>
                </div>
              )}

              <button
                data-testid="button-submit-registration"
                disabled={!canProceedStep4 || submitting}
                onClick={handleSubmit}
                className="w-full h-16 rounded-3xl bg-[#C5A059] text-white font-bold text-base active:scale-[0.98] transition-all duration-200 disabled:opacity-40 disabled:grayscale flex items-center justify-center gap-3 group relative overflow-hidden"
              >
                {submitting ? (
                  <>
                    <Loader2 size={24} className="animate-spin" />
                    <span className="animate-pulse">प्रक्रिया जारी है...</span>
                  </>
                ) : (
                  <>
                    <Shield size={20} className="group-hover:rotate-12 transition-transform" />
                    पंजीकरण पूर्ण करें
                    <ArrowRight size={20} className="group-hover:translate-x-2 transition-transform" />
                  </>
                )}
              </button>
            </div>
          )}
        </>

        <div className="mt-6 p-4 rounded-xl bg-[#C5A059]/5 dark:bg-[#C5A059]/10 border border-[#C5A059]/10 dark:border-[#C5A059]/20">
          <p className="text-[10px] text-[#C5A059]/60 dark:text-[#C5A059]/80 text-center leading-relaxed">
            ⚖️ Aapka registration admin dwara manually verify kiya jayega.
            Verify hone par aapko Gold Badge aur bonus credits milenge.
          </p>
        </div>
      </div>
    </div>
  );
}
