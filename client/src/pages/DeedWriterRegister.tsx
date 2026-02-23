import { useState, useRef } from "react";
import { useLocation } from "wouter";
import { useAppStore } from "@/lib/store";
import {
  ArrowLeft, Camera, ChevronDown, Check, Loader2,
  MapPin, FileText, Lock, ArrowRight, User
} from "lucide-react";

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
      <label className="block text-xs font-bold text-[#1a1a4e] dark:text-gray-300 mb-1.5 tracking-wide">{label}</label>
      <button
        data-testid={testId}
        type="button"
        disabled={disabled}
        onClick={() => { setOpen(!open); setSearch(""); }}
        className={`w-full h-12 px-4 rounded-xl text-left text-sm flex items-center justify-between transition-all
          ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer active:scale-[0.99]"}
          bg-white dark:bg-[#1e2433]
          border border-[#C5A059]/15 text-[#1a1a4e] dark:text-gray-200`}
      >
        <span className={value ? "text-[#1a1a4e] dark:text-gray-200" : "text-gray-400"}>{value || placeholder}</span>
        <ChevronDown size={16} className={`text-[#C5A059] transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="animate-scaleIn absolute z-30 w-full mt-1 bg-white dark:bg-[#1e2433] rounded-xl border border-[#C5A059]/20 max-h-60 overflow-hidden">
          {options.length > 8 && (
            <div className="p-2 border-b border-gray-100 dark:border-gray-700">
              <input
                data-testid={`${testId}-search`}
                type="text"
                placeholder="Search..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-gray-50 dark:bg-[#121212] border-none focus:outline-none text-[#1a1a4e] dark:text-gray-200"
                autoFocus
              />
            </div>
          )}
          <div className="max-h-48 overflow-y-auto">
            {filtered.length === 0 && (
              <p className="text-xs text-gray-400 text-center py-4">Koi result nahi mila</p>
            )}
            {filtered.map(opt => (
              <button
                key={opt}
                type="button"
                onClick={() => { onChange(opt); setOpen(false); }}
                className={`w-full px-4 py-2.5 text-left text-xs hover:bg-[#C5A059]/10 transition-colors flex items-center justify-between
                  ${value === opt ? "bg-[#C5A059]/15 font-semibold text-[#1a1a4e] dark:text-gray-100" : "text-gray-700 dark:text-gray-300"}`}
              >
                {opt}
                {value === opt && <Check size={14} className="text-[#C5A059]" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function DeedWriterRegister() {
  const [, setLocation] = useLocation();
  const { user, loginWithOtp, refreshUser } = useAppStore();
  const certInputRef = useRef<HTMLInputElement>(null);
  const profilePhotoRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState(1);
  const [displayName, setDisplayName] = useState(user?.displayName || "");
  const [phone] = useState(user?.phone || "");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [certificatePhoto, setCertificatePhoto] = useState<string | null>(null);
  const [profilePhoto, setProfilePhoto] = useState<string | null>(null);
  const [pincode, setPincode] = useState("");
  const [pincodeFetching, setPincodeFetching] = useState(false);
  const [pincodeError, setPincodeError] = useState("");
  const [selectedState, setSelectedState] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [selectedTehsil, setSelectedTehsil] = useState("");
  const [tehsilOptions, setTehsilOptions] = useState<string[]>([]);
  const [pincodeVerified, setPincodeVerified] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const pincodeAbortRef = useRef<AbortController | null>(null);

  const handlePincodeFetch = async (code: string) => {
    setPincode(code);
    setPincodeError("");
    if (pincodeAbortRef.current) pincodeAbortRef.current.abort();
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
        const uniqueTehsils = Array.from(new Set(postOffices.map((po: any) => po.Block || po.Name).filter(Boolean))) as string[];
        setSelectedState(state);
        setSelectedDistrict(district);
        setTehsilOptions(uniqueTehsils);
        if (uniqueTehsils.length === 1) setSelectedTehsil(uniqueTehsils[0]);
        else if (uniqueTehsils.length === 0) { setSelectedTehsil(district); setTehsilOptions([district]); }
        else setSelectedTehsil("");
        setPincodeVerified(true);
      } else {
        setPincodeError("Invalid pincode. Please check and try again.");
        setPincodeVerified(false);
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
        let w = img.width, h = img.height;
        if (w > maxWidth) { h = Math.round(h * (maxWidth / w)); w = maxWidth; }
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas not supported'));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image load failed')); };
      img.src = url;
    });
  };

  const handleCertCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file);
      setCertificatePhoto(compressed);
    } catch {
      const reader = new FileReader();
      reader.onload = () => setCertificatePhoto(reader.result as string);
      reader.readAsDataURL(file);
    }
    if (certInputRef.current) certInputRef.current.value = '';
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

  const canProceedStep1 = displayName.length >= 2 && phone.length === 10;
  const canProceedStep2 = pincodeVerified && selectedState && selectedDistrict && selectedTehsil;
  const canProceedStep3 = licenseNumber.length >= 3;

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError("");

    try {
      const res = await fetch("/api/deed-writer/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          displayName,
          licenseNumber,
          certificatePhotoData: certificatePhoto,
          profilePhotoData: profilePhoto,
          practiceState: selectedState,
          practiceDistrict: selectedDistrict,
          practiceTehsil: selectedTehsil,
          pincode,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Registration failed");
      }

      const data = await res.json();
      if (data.user) {
        loginWithOtp(data.user);
      }
      setSuccess(true);
    } catch (err: any) {
      setError(err.message || "Registration failed. Please try again.");
    }
    setSubmitting(false);
  };

  if (success) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 bg-white dark:bg-[#121212]">
        <div className="w-20 h-20 rounded-full bg-[#C5A059]/15 flex items-center justify-center mb-5">
          <Check size={36} className="text-[#C5A059]" />
        </div>
        <h2 className="text-xl font-bold text-[#1A2B47] dark:text-gray-100 text-center mb-2">
          Registration Successful!
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 text-center mb-6 max-w-xs">
          Aapka Deed Writer account ban gaya hai. Admin review ke baad aapko verify kiya jayega.
        </p>
        <button
          onClick={() => setLocation("/accounts")}
          className="px-8 py-3 rounded-xl bg-[#C5A059] text-white font-bold text-sm active:scale-95 transition-transform"
        >
          Account Par Jaayein →
        </button>
      </div>
    );
  }

  const totalSteps = 3;
  const progressPercent = (step / totalSteps) * 100;

  return (
    <div className="min-h-screen bg-white dark:bg-[#121212] pb-8">
      <div className="sticky top-0 z-20 bg-white dark:bg-[#121212] border-b border-gray-100 dark:border-gray-800">
        <div className="flex items-center px-4 py-3">
          <button
            onClick={() => step > 1 ? setStep(step - 1) : setLocation("/login")}
            className="w-10 h-10 rounded-xl flex items-center justify-center active:scale-90 transition-transform"
          >
            <ArrowLeft size={20} className="text-[#1A2B47] dark:text-gray-300" />
          </button>
          <div className="flex-1 text-center">
            <h1 className="text-base font-bold text-[#1A2B47] dark:text-gray-100">Deed Writer Registration</h1>
            <p className="text-[10px] text-[#C5A059] font-semibold">Dastavez Lekhak Panjikaran</p>
          </div>
          <div className="w-10" />
        </div>
        <div className="h-1 bg-gray-100 dark:bg-gray-800">
          <div className="h-full bg-[#C5A059] transition-all" style={{ width: `${progressPercent}%` }} />
        </div>
      </div>

      <div className="px-5 pt-6 max-w-md mx-auto">
        <div className="flex items-center gap-2 mb-6">
          {[1, 2, 3].map(s => (
            <div key={s} className="flex items-center gap-1">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all
                ${s < step ? "bg-[#C5A059] text-white" : s === step ? "bg-[#1A2B47] text-white" : "bg-gray-100 dark:bg-gray-800 text-gray-400"}`}>
                {s < step ? <Check size={14} /> : s}
              </div>
              {s < 3 && <div className={`w-8 h-0.5 ${s < step ? "bg-[#C5A059]" : "bg-gray-200 dark:bg-gray-700"}`} />}
            </div>
          ))}
          <span className="text-[10px] text-gray-400 ml-auto">Step {step}/3</span>
        </div>

        {step === 1 && (
          <div className="space-y-5">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-[#1A2B47] flex items-center justify-center">
                <User size={18} className="text-[#C5A059]" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#1A2B47] dark:text-gray-100">Personal Details</h2>
                <p className="text-[10px] text-gray-400">Apni basic jaankari dein</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1a1a4e] dark:text-gray-300 mb-1.5">Full Name / Poora Naam</label>
              <input
                type="text"
                value={displayName}
                onChange={e => setDisplayName(e.target.value)}
                placeholder="Aapka poora naam"
                className="w-full h-12 px-4 rounded-xl border border-[#C5A059]/15 bg-white dark:bg-[#1e2433] text-sm text-[#1a1a4e] dark:text-gray-200 focus:outline-none focus:border-[#C5A059]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1a1a4e] dark:text-gray-300 mb-1.5">Phone Number</label>
              <div className="w-full h-12 px-4 rounded-xl border border-[#C5A059]/15 bg-gray-50 dark:bg-[#1e2433]/50 text-sm text-gray-500 flex items-center">
                +91 {phone}
              </div>
            </div>

            <div className="flex justify-center mt-2">
              <div className="relative w-24 h-24">
                {profilePhoto ? (
                  <img src={profilePhoto} alt="Profile" className="w-24 h-24 rounded-full object-cover border-2 border-[#C5A059]" />
                ) : (
                  <div className="w-24 h-24 rounded-full bg-[#1A2B47] flex items-center justify-center border-2 border-[#C5A059]/30">
                    <User size={32} className="text-[#C5A059]" />
                  </div>
                )}
                <button
                  onClick={() => profilePhotoRef.current?.click()}
                  className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#C5A059] flex items-center justify-center active:scale-90 transition-transform"
                >
                  <Camera size={14} className="text-white" />
                </button>
                <input ref={profilePhotoRef} type="file" accept="image/*" capture="user" className="hidden" onChange={handleProfilePhotoCapture} />
              </div>
            </div>
            <p className="text-[10px] text-center text-gray-400">Profile photo (optional)</p>

            <button
              onClick={() => setStep(2)}
              disabled={!canProceedStep1}
              className="w-full h-12 rounded-xl bg-[#1A2B47] text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-40 active:scale-[0.98] transition-all"
            >
              Aage Badhein <ArrowRight size={16} />
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-[#1A2B47] flex items-center justify-center">
                <MapPin size={18} className="text-[#C5A059]" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#1A2B47] dark:text-gray-100">Practice Location</h2>
                <p className="text-[10px] text-gray-400">Aap kahan kaam karte hain?</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1a1a4e] dark:text-gray-300 mb-1.5">Pincode</label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={pincode}
                  onChange={e => handlePincodeFetch(e.target.value.replace(/\D/g, ""))}
                  placeholder="6-digit pincode daalein"
                  className="w-full h-12 px-4 rounded-xl border border-[#C5A059]/15 bg-white dark:bg-[#1e2433] text-sm text-[#1a1a4e] dark:text-gray-200 focus:outline-none focus:border-[#C5A059]"
                />
                {pincodeFetching && <Loader2 size={16} className="absolute right-4 top-3.5 animate-spin text-[#C5A059]" />}
                {pincodeVerified && <Check size={16} className="absolute right-4 top-3.5 text-green-500" />}
              </div>
              {pincodeError && <p className="text-[10px] text-red-500 mt-1">{pincodeError}</p>}
            </div>

            {pincodeVerified && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#1a1a4e] dark:text-gray-300 mb-1.5">State</label>
                    <div className="h-12 px-4 rounded-xl border border-[#C5A059]/15 bg-gray-50 dark:bg-[#1e2433]/50 text-sm text-gray-600 dark:text-gray-400 flex items-center">
                      {selectedState}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1a1a4e] dark:text-gray-300 mb-1.5">District</label>
                    <div className="h-12 px-4 rounded-xl border border-[#C5A059]/15 bg-gray-50 dark:bg-[#1e2433]/50 text-sm text-gray-600 dark:text-gray-400 flex items-center">
                      {selectedDistrict}
                    </div>
                  </div>
                </div>

                {tehsilOptions.length > 1 ? (
                  <SelectDropdown
                    label="Tehsil / Block"
                    value={selectedTehsil}
                    options={tehsilOptions}
                    onChange={setSelectedTehsil}
                    placeholder="Tehsil chunein"
                    testId="select-tehsil"
                  />
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-[#1a1a4e] dark:text-gray-300 mb-1.5">Tehsil</label>
                    <div className="h-12 px-4 rounded-xl border border-[#C5A059]/15 bg-gray-50 dark:bg-[#1e2433]/50 text-sm text-gray-600 dark:text-gray-400 flex items-center">
                      {selectedTehsil}
                    </div>
                  </div>
                )}
              </>
            )}

            <button
              onClick={() => setStep(3)}
              disabled={!canProceedStep2}
              className="w-full h-12 rounded-xl bg-[#1A2B47] text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-40 active:scale-[0.98] transition-all"
            >
              Aage Badhein <ArrowRight size={16} />
            </button>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-[#1A2B47] flex items-center justify-center">
                <FileText size={18} className="text-[#C5A059]" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#1A2B47] dark:text-gray-100">License Details</h2>
                <p className="text-[10px] text-gray-400">Aapka license number aur certificate</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1a1a4e] dark:text-gray-300 mb-1.5">License / Registration Number</label>
              <input
                type="text"
                value={licenseNumber}
                onChange={e => setLicenseNumber(e.target.value)}
                placeholder="License number daalein"
                className="w-full h-12 px-4 rounded-xl border border-[#C5A059]/15 bg-white dark:bg-[#1e2433] text-sm text-[#1a1a4e] dark:text-gray-200 focus:outline-none focus:border-[#C5A059]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1a1a4e] dark:text-gray-300 mb-1.5">Certificate Photo (Optional)</label>
              <div
                onClick={() => certInputRef.current?.click()}
                className="w-full h-32 rounded-xl border-2 border-dashed border-[#C5A059]/30 bg-[#C5A059]/5 dark:bg-[#C5A059]/10 flex flex-col items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all"
              >
                {certificatePhoto ? (
                  <img src={certificatePhoto} alt="Certificate" className="h-28 rounded-lg object-contain" />
                ) : (
                  <>
                    <Camera size={24} className="text-[#C5A059]" />
                    <p className="text-[10px] text-gray-500 dark:text-gray-400">Tap to capture certificate photo</p>
                  </>
                )}
              </div>
              <input ref={certInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleCertCapture} />
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
              </div>
            )}

            <button
              onClick={handleSubmit}
              disabled={!canProceedStep3 || submitting}
              className="w-full h-12 rounded-xl bg-[#C5A059] text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-40 active:scale-[0.98] transition-all"
            >
              {submitting ? (
                <><Loader2 size={16} className="animate-spin" /> Registering...</>
              ) : (
                <>Register as Deed Writer <FileText size={16} /></>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
