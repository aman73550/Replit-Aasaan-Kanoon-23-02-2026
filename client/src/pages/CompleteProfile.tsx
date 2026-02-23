import { useState, useEffect } from "react";
import { Layout } from "@/components/Layout";
import { useAppStore } from "@/lib/store";
import { useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import {
  ArrowLeft, User, MapPin, Phone, Loader2, Check, Plus, Trash2, Shield, AlertCircle, Mail, Edit, Lock, Send, Clock, CheckCircle, XCircle
} from "lucide-react";

interface PincodeResult {
  state: string;
  district: string;
  tehsil: string;
  postOffices: { name: string; block: string; division: string }[];
}

interface EmergencyContactData {
  id: string;
  name: string;
  phone: string;
  relation?: string;
}

export default function CompleteProfile() {
  const { user, refreshUser } = useAppStore();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const isCompleted = !!(user as any)?.profileCompleted;
  const isAdvocate = user?.isAdvocate || user?.role === 'advocate' || user?.role === 'both';
  const advAuditStatus = (user as any)?.barCouncilAuditStatus || 'none';
  const isAdvVerified = isAdvocate && advAuditStatus === 'verified';
  const [isEditing, setIsEditing] = useState(!isCompleted);

  const [showEditRequestDialog, setShowEditRequestDialog] = useState(false);
  const [editRequestText, setEditRequestText] = useState("");
  const [editRequestSending, setEditRequestSending] = useState(false);
  const [editRequestSuccess, setEditRequestSuccess] = useState(false);
  const [editRequestError, setEditRequestError] = useState("");

  const [firstName, setFirstName] = useState(user?.firstName || "");
  const [fatherName, setFatherName] = useState(user?.fatherName || "");
  const [pincode, setPincode] = useState(user?.pincode || "");
  const [village, setVillage] = useState(user?.village || "");
  const [pincodeState, setPincodeState] = useState(user?.profileState || "");
  const [pincodeDistrict, setPincodeDistrict] = useState(user?.profileDistrict || "");
  const [pincodeTehsil, setPincodeTehsil] = useState(user?.profileTehsil || "");
  const [pincodeLoading, setPincodeLoading] = useState(false);
  const [pincodeError, setPincodeError] = useState("");
  const [pincodeFetched, setPincodeFetched] = useState(!!user?.profileState);

  const [contacts, setContacts] = useState<{ name: string; phone: string }[]>([]);
  const [existingContacts, setExistingContacts] = useState<EmergencyContactData[]>([]);

  const [phoneNumber, setPhoneNumber] = useState(user?.phone || "");
  const [editEmail, setEditEmail] = useState(user?.email || "");
  const [phoneOtp, setPhoneOtp] = useState("");
  const [phoneMockOtp, setPhoneMockOtp] = useState("");
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [phoneVerified, setPhoneVerified] = useState(!!user?.phone);
  const [phoneLoading, setPhoneLoading] = useState(false);
  const [phoneError, setPhoneError] = useState("");
  const needsPhone = !user?.phone;

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [success, setSuccess] = useState(false);

  const { data: serverContacts = [] } = useQuery<EmergencyContactData[]>({
    queryKey: [`/api/emergency-contacts/${user?.id}`],
    enabled: !!user?.id,
  });

  const { data: editRequests = [] } = useQuery<any[]>({
    queryKey: [`/api/advocate-edit-requests/${user?.id}`],
    enabled: !!user?.id && isAdvVerified,
  });

  const sendEditRequest = async () => {
    if (!user?.id || !editRequestText.trim() || editRequestSending) return;
    setEditRequestSending(true);
    setEditRequestError("");
    try {
      await apiRequest('POST', '/api/advocate-edit-request', {
        advocateId: user.id,
        requestText: editRequestText.trim(),
      });
      setEditRequestSuccess(true);
      setEditRequestText("");
      queryClient.invalidateQueries({ queryKey: [`/api/advocate-edit-requests/${user.id}`] });
      setTimeout(() => {
        setShowEditRequestDialog(false);
        setEditRequestSuccess(false);
      }, 2000);
    } catch (e: any) {
      setEditRequestError(e.message || "Request bhejne mein error. Dobara try karein.");
    }
    setEditRequestSending(false);
  };

  useEffect(() => {
    if (serverContacts.length > 0) {
      setExistingContacts(serverContacts);
    }
  }, [serverContacts]);

  useEffect(() => {
    if (pincode.length === 6 && /^\d{6}$/.test(pincode)) {
      fetchPincode(pincode);
    } else if (isEditing) {
      setPincodeFetched(false);
      setPincodeState("");
      setPincodeDistrict("");
      setPincodeTehsil("");
      setPincodeError("");
    }
  }, [pincode]);

  const fetchPincode = async (code: string) => {
    setPincodeLoading(true);
    setPincodeError("");
    try {
      const res = await fetch(`/api/pincode/${code}`);
      if (!res.ok) {
        setPincodeError("Pincode nahi mila. Sahi pincode dalein.");
        setPincodeFetched(false);
        setPincodeLoading(false);
        return;
      }
      const data: PincodeResult = await res.json();
      setPincodeState(data.state);
      setPincodeDistrict(data.district);
      setPincodeTehsil(data.tehsil);
      setPincodeFetched(true);
    } catch {
      setPincodeError("Pincode fetch mein error. Dobara try karein.");
      setPincodeFetched(false);
    }
    setPincodeLoading(false);
  };

  const updateContact = (index: number, field: "name" | "phone", value: string) => {
    setContacts(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: field === "phone" ? value.replace(/\D/g, "").slice(0, 10) : value };
      return updated;
    });
  };

  const addContact = () => {
    if (contacts.length + existingContacts.length < 5) {
      setContacts(prev => [...prev, { name: "", phone: "" }]);
    }
  };

  const removeContact = (index: number) => {
    setContacts(prev => prev.filter((_, i) => i !== index));
  };

  const deleteExistingContact = async (contactId: string) => {
    if (!user?.id) return;
    try {
      await apiRequest("DELETE", `/api/emergency-contacts/${user.id}/${contactId}`);
      setExistingContacts(prev => prev.filter(c => c.id !== contactId));
      queryClient.invalidateQueries({ queryKey: [`/api/emergency-contacts/${user.id}`] });
    } catch {
      alert("Contact delete nahi ho paya. Dobara try karein.");
    }
  };

  const totalContacts = existingContacts.length + contacts.filter(c => c.name && c.phone.length === 10).length;
  const newValidContacts = contacts.filter(c => c.name.trim() && c.phone.length === 10);

  const sendPhoneOtp = async () => {
    if (phoneNumber.length !== 10) {
      setPhoneError("10-digit mobile number dalein");
      return;
    }
    setPhoneLoading(true);
    setPhoneError("");
    try {
      const res = await apiRequest('POST', '/api/auth/send-otp', { phone: phoneNumber });
      const data = await res.json();
      if (data.success) {
        setPhoneMockOtp(data.mockOtp);
        setPhoneOtpSent(true);
      }
    } catch {
      setPhoneError("OTP bhejne mein error. Dobara try karein.");
    }
    setPhoneLoading(false);
  };

  const verifyPhoneOtp = async () => {
    if (phoneOtp.length !== 6) {
      setPhoneError("6-digit OTP dalein");
      return;
    }
    setPhoneLoading(true);
    setPhoneError("");
    try {
      const res = await apiRequest('POST', '/api/auth/verify-otp', { phone: phoneNumber, otp: phoneOtp });
      const data = await res.json();
      if (data.verified) {
        if (user?.id) {
          await apiRequest('PATCH', `/api/user/${user.id}/add-phone`, { phone: phoneNumber });
          await refreshUser();
        }
        setPhoneVerified(true);
      } else {
        setPhoneError("Galat OTP. Dobara try karein.");
      }
    } catch {
      setPhoneError("Verification mein error. Dobara try karein.");
    }
    setPhoneLoading(false);
  };

  const canSave = firstName.trim().length >= 2
    && fatherName.trim().length >= 2
    && pincode.length === 6
    && pincodeFetched;

  const handleSave = async () => {
    if (!user?.id || !canSave || saving) return;
    setSaving(true);
    setSaveError("");

    try {
      const villageValue = village.trim() || "";
      await apiRequest("PATCH", `/api/user/${user.id}/profile`, {
        displayName: `${firstName.trim()} ${fatherName.trim()}`.trim(),
        email: editEmail.trim() || null,
      });
      await apiRequest("POST", `/api/user/${user.id}/complete-profile`, {
        firstName: firstName.trim(),
        fatherName: fatherName.trim(),
        email: editEmail.trim() || null,
        pincode,
        village: villageValue,
        profileState: pincodeState,
        profileDistrict: pincodeDistrict,
        profileTehsil: pincodeTehsil || undefined,
      });

      for (const contact of newValidContacts) {
        await apiRequest("POST", `/api/emergency-contacts/${user.id}`, {
          name: contact.name.trim(),
          phone: contact.phone,
        });
      }

      await refreshUser();
      queryClient.invalidateQueries({ queryKey: [`/api/emergency-contacts/${user.id}`] });
      setContacts([]);
      setSuccess(true);
      if (!isCompleted) {
        setTimeout(() => setLocation("/accounts"), 2000);
      } else {
        setTimeout(() => {
          setSuccess(false);
          setIsEditing(false);
        }, 1500);
      }
    } catch (e: any) {
      setSaveError(e.message || "Profile save nahi ho paya. Dobara try karein.");
    }
    setSaving(false);
  };

  const startEditing = () => {
    setFirstName(user?.firstName || "");
    setFatherName(user?.fatherName || "");
    setEditEmail(user?.email || "");
    setPincode(user?.pincode || "");
    setVillage(user?.village || "");
    setPincodeState(user?.profileState || "");
    setPincodeDistrict(user?.profileDistrict || "");
    setPincodeTehsil(user?.profileTehsil || "");
    setPincodeFetched(!!user?.profileState);
    setIsEditing(true);
    setSaveError("");
    setSuccess(false);
  };

  const cancelEditing = () => {
    setFirstName(user?.firstName || "");
    setFatherName(user?.fatherName || "");
    setEditEmail(user?.email || "");
    setPincode(user?.pincode || "");
    setVillage(user?.village || "");
    setPincodeState(user?.profileState || "");
    setPincodeDistrict(user?.profileDistrict || "");
    setPincodeTehsil(user?.profileTehsil || "");
    setPincodeFetched(!!user?.profileState);
    setIsEditing(false);
    setSaveError("");
  };

  if (!user) {
    return (
      <Layout>
        <div className="min-h-[60vh] flex items-center justify-center">
          <div className="text-center">
            <Shield size={48} className="mx-auto mb-4 text-[#B08A3E]" />
            <p className="text-[#1A2B47] font-semibold">Pehle login karein</p>
            <button
              data-testid="button-login-redirect"
              onClick={() => setLocation("/login")}
              className="mt-4 px-6 py-2 rounded-xl bg-[#B08A3E] text-white font-bold text-sm"
            >
              Login
            </button>
          </div>
        </div>
      </Layout>
    );
  }

  if (success && !isCompleted) {
    return (
      <Layout>
        <div className="min-h-[60vh] flex items-center justify-center">
          <div className="text-center">
            <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
              <Check size={36} className="text-green-600" />
            </div>
            <h2 className="text-xl font-sans font-bold text-[#1A2B47] dark:text-gray-100 mb-2">Profile Complete!</h2>
            <p className="text-sm text-[#1A2B47]/60">Aapki profile successfully save ho gayi hai.</p>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="pb-8">
        <div className="flex items-center gap-3 mb-6">
          <button
            data-testid="button-back"
            onClick={() => setLocation("/accounts")}
            className="w-10 h-10 rounded-xl bg-white dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] flex items-center justify-center active:scale-95 transition-transform"
          >
            <ArrowLeft size={18} className="text-[#1A2B47]" />
          </button>
          <div className="flex-1">
            <h1 className="text-xl font-sans font-bold text-[#1A2B47] dark:text-gray-100" data-testid="text-page-title">
              {isCompleted ? "Meri Profile" : "Profile Complete Karein"}
            </h1>
            <p className="text-xs text-[#1A2B47]/50 dark:text-gray-400">
              {isCompleted
                ? (isEditing ? "Edit mode — changes save karein" : "Apni profile details dekhein")
                : "Complete your profile for full access"}
            </p>
          </div>
          {isCompleted && !isEditing && !isAdvVerified && (
            <button
              data-testid="button-edit-profile"
              onClick={startEditing}
              className="px-4 py-2 rounded-xl bg-[#B08A3E] text-white font-bold text-xs flex items-center gap-1.5 active:scale-95 transition-transform"
            >
              <Edit size={14} /> Edit
            </button>
          )}
          {isCompleted && !isEditing && isAdvVerified && (
            <button
              data-testid="button-request-edit"
              onClick={() => { setShowEditRequestDialog(true); setEditRequestError(""); setEditRequestSuccess(false); }}
              className="px-4 py-2 rounded-xl bg-[#FF9933] text-white font-bold text-xs flex items-center gap-1.5 active:scale-95 transition-transform"
            >
              <Send size={14} /> Request Changes
            </button>
          )}
          {isCompleted && isEditing && (
            <button
              data-testid="button-cancel-edit"
              onClick={cancelEditing}
              className="px-4 py-2 rounded-xl bg-gray-200 text-[#1A2B47] font-bold text-xs active:scale-95 transition-transform"
            >
              Cancel
            </button>
          )}
        </div>

        {success && isCompleted && (
          <div
            className="mb-4 p-3 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200/50 dark:border-green-800/30 flex items-center gap-2"
          >
            <Check size={16} className="text-green-600" />
            <p className="text-sm font-semibold text-green-700">Profile updated successfully!</p>
          </div>
        )}

        <div className="space-y-5">

          {isCompleted && (
            <div
              className="p-5 rounded-2xl bg-white dark:bg-[#1A2B47] border border-gray-200 dark:border-[#2A3F5F]"
            >
              <div className="flex items-center gap-2 mb-4">
                <Phone size={18} className="text-[#B08A3E]" />
                <h3 className="text-sm font-bold text-[#1A2B47] dark:text-gray-100">Contact Info</h3>
                <Lock size={12} className="text-gray-400 ml-auto" />
                <span className="text-[9px] text-gray-400 font-medium">Non-editable</span>
              </div>
              <div className="space-y-3">
                {user?.phone && (
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-white/30 dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F]">
                    <Phone size={14} className="text-[#B08A3E] flex-shrink-0" />
                    <div>
                      <p className="text-[10px] text-[#1A2B47]/50 dark:text-gray-400 font-medium">Mobile Number</p>
                      <p className="text-sm font-semibold text-[#1A2B47] dark:text-gray-100">+91 {user.phone}</p>
                    </div>
                  </div>
                )}
                {user?.email && (
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-white/30 dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F]">
                    <Mail size={14} className="text-[#B08A3E] flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] text-[#1A2B47]/50 dark:text-gray-400 font-medium">Email</p>
                      <p className="text-sm font-semibold text-[#1A2B47] truncate">{user.email}</p>
                    </div>
                  </div>
                )}
                {!user?.phone && !user?.email && (
                  <p className="text-xs text-gray-400 dark:text-gray-500 italic">No contact info available</p>
                )}
              </div>
            </div>
          )}

          <div
            className="p-5 rounded-2xl bg-white dark:bg-[#1A2B47] border border-gray-200 dark:border-[#2A3F5F]"
          >
            <div className="flex items-center gap-2 mb-4">
              <Mail size={18} className="text-[#B08A3E]" />
              <h3 className="text-sm font-bold text-[#1A2B47] dark:text-gray-100">Email Address / ईमेल (Optional)</h3>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#1A2B47]/70 dark:text-gray-300 mb-1.5">Email Address</label>
                <input
                  data-testid="input-profile-email"
                  type="email"
                  value={editEmail}
                  onChange={e => setEditEmail(e.target.value)}
                  placeholder="e.g. name@example.com"
                  disabled={!!user?.email && !isEditing}
                  className="w-full h-12 px-4 rounded-xl bg-white dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] text-[#1A2B47] dark:text-gray-100 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[#B08A3E]/40"
                />
                <p className="text-[10px] text-gray-400 mt-1">Sahi email dalein notifications aur updates ke liye.</p>
              </div>
            </div>
          </div>

          <div
            className="p-5 rounded-2xl bg-white dark:bg-[#1A2B47] border border-gray-200 dark:border-[#2A3F5F]"
          >
            <div className="flex items-center gap-2 mb-4">
              <User size={18} className="text-[#B08A3E]" />
              <h3 className="text-sm font-bold text-[#1A2B47] dark:text-gray-100">Personal Details / व्यक्तिगत विवरण</h3>
            </div>

            {isEditing ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#1A2B47]/70 dark:text-gray-300 mb-1.5">First Name / पहला नाम *</label>
                  <input
                    data-testid="input-first-name"
                    type="text"
                    value={firstName}
                    onChange={e => setFirstName(e.target.value)}
                    placeholder="e.g. Rajesh"
                    className="w-full h-12 px-4 rounded-xl bg-white dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] text-[#1A2B47] dark:text-gray-100 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[#B08A3E]/40"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1A2B47]/70 dark:text-gray-300 mb-1.5">Father's Name / पिता का नाम *</label>
                  <input
                    data-testid="input-father-name"
                    type="text"
                    value={fatherName}
                    onChange={e => setFatherName(e.target.value)}
                    placeholder="e.g. Shri Ram Prasad"
                    className="w-full h-12 px-4 rounded-xl bg-white dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] text-[#1A2B47] dark:text-gray-100 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[#B08A3E]/40"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-3 p-3 rounded-xl bg-white/30 dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F]">
                  <div>
                    <p className="text-[10px] text-[#1A2B47]/50 dark:text-gray-400 font-medium">First Name</p>
                    <p className="text-sm font-semibold text-[#1A2B47] dark:text-gray-100" data-testid="text-view-firstname">{user?.firstName || "—"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-xl bg-white/30 dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F]">
                  <div>
                    <p className="text-[10px] text-[#1A2B47]/50 dark:text-gray-400 font-medium">Father's Name</p>
                    <p className="text-sm font-semibold text-[#1A2B47] dark:text-gray-100" data-testid="text-view-fathername">{user?.fatherName || "—"}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {!isCompleted && needsPhone && (
            <div
              className="p-5 rounded-2xl bg-white dark:bg-[#1A2B47] border border-gray-200 dark:border-[#2A3F5F]"
            >
              <div className="flex items-center gap-2 mb-4">
                <Phone size={18} className="text-[#B08A3E]" />
                <h3 className="text-sm font-bold text-[#1A2B47] dark:text-gray-100">Mobile Number / मोबाइल नंबर</h3>
                {phoneVerified && <span className="text-[10px] bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-bold">Verified ✓</span>}
              </div>

              {user?.email && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800/30 mb-4">
                  <Mail size={14} className="text-blue-500 flex-shrink-0" />
                  <div>
                    <p className="text-[11px] text-blue-700 dark:text-blue-400 font-medium">Email se login kiya</p>
                    <p className="text-xs text-blue-600 font-semibold">{user.email}</p>
                  </div>
                </div>
              )}

              {phoneVerified ? (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200/50 dark:border-green-800/30">
                  <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
                    <Check size={14} className="text-green-600" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#1A2B47] dark:text-gray-100">+91 {phoneNumber}</p>
                    <p className="text-[10px] text-green-600">Phone number verified</p>
                  </div>
                </div>
              ) : !phoneOtpSent ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 h-12 px-3 rounded-xl bg-white dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] text-[#1A2B47] text-sm font-semibold flex-shrink-0">
                      <span>🇮🇳</span> <span>+91</span>
                    </div>
                    <input
                      data-testid="input-phone-number"
                      type="tel"
                      maxLength={10}
                      value={phoneNumber}
                      onChange={e => setPhoneNumber(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      placeholder="10-digit mobile number"
                      className="flex-1 h-12 px-4 rounded-xl bg-white dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] text-[#1A2B47] dark:text-gray-100 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[#B08A3E]/40 font-mono tracking-widest"
                    />
                  </div>
                  <button
                    data-testid="button-send-phone-otp"
                    onClick={sendPhoneOtp}
                    disabled={phoneLoading || phoneNumber.length !== 10}
                    className="w-full h-11 rounded-xl bg-[#1A2B47] text-white font-bold text-sm active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {phoneLoading ? <Loader2 size={16} className="animate-spin" /> : <Phone size={14} />}
                    {phoneLoading ? "Sending..." : "Get OTP"}
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-gray-500">OTP sent to <span className="font-semibold text-[#1A2B47]">+91 {phoneNumber}</span></p>
                  {phoneMockOtp && (
                    <div className="text-center p-2 rounded-lg bg-blue-50 text-blue-700 text-xs font-mono">
                      Demo OTP: {phoneMockOtp}
                    </div>
                  )}
                  <input
                    data-testid="input-phone-otp"
                    type="text"
                    maxLength={6}
                    value={phoneOtp}
                    onChange={e => setPhoneOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="Enter 6-digit OTP"
                    className="w-full h-12 px-4 rounded-xl bg-white dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] text-[#1A2B47] text-sm text-center placeholder:text-gray-400 focus:outline-none focus:border-[#B08A3E]/40 font-mono tracking-[0.5em] text-lg"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => { setPhoneOtpSent(false); setPhoneOtp(""); setPhoneError(""); }}
                      className="flex-1 h-11 rounded-xl border border-gray-200 text-[#1A2B47] font-bold text-sm"
                    >
                      Change Number
                    </button>
                    <button
                      data-testid="button-verify-phone-otp"
                      onClick={verifyPhoneOtp}
                      disabled={phoneLoading || phoneOtp.length !== 6}
                      className="flex-1 h-11 rounded-xl bg-green-600 text-white font-bold text-sm active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {phoneLoading ? <Loader2 size={16} className="animate-spin" /> : <Check size={14} />}
                      Verify
                    </button>
                  </div>
                </div>
              )}
              {phoneError && (
                <p className="text-[11px] text-red-500 mt-2 flex items-center gap-1">
                  <AlertCircle size={12} /> {phoneError}
                </p>
              )}
              {!phoneVerified && (
                <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-2">Optional — Phone add karne se advocate aapse contact kar sakte hain</p>
              )}
            </div>
          )}

          <div
            className="p-5 rounded-2xl bg-white dark:bg-[#1A2B47] border border-gray-200 dark:border-[#2A3F5F]"
          >
            <div className="flex items-center gap-2 mb-4">
              <MapPin size={18} className="text-[#B08A3E]" />
              <h3 className="text-sm font-bold text-[#1A2B47] dark:text-gray-100">Address / पता</h3>
            </div>

            {isEditing ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#1A2B47]/70 dark:text-gray-300 mb-1.5">Pincode / पिनकोड *</label>
                  <div className="relative">
                    <input
                      data-testid="input-pincode"
                      type="text"
                      maxLength={6}
                      value={pincode}
                      onChange={e => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="6-digit pincode"
                      className="w-full h-12 px-4 rounded-xl bg-white dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] text-[#1A2B47] dark:text-gray-100 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[#B08A3E]/40 font-mono tracking-widest"
                    />
                    {pincodeLoading && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        <Loader2 size={18} className="animate-spin text-[#B08A3E]" />
                      </div>
                    )}
                    {pincodeFetched && !pincodeLoading && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        <Check size={18} className="text-green-600" />
                      </div>
                    )}
                  </div>
                  {pincodeError && (
                    <p className="text-[11px] text-red-500 mt-1 flex items-center gap-1">
                      <AlertCircle size={12} /> {pincodeError}
                    </p>
                  )}
                  {pincodeFetched && (
                    <p className="text-[11px] text-green-600 mt-1 flex items-center gap-1">
                      <Check size={12} /> Auto-fetched from pincode
                    </p>
                  )}
                </div>

                <>
                  {pincodeFetched && (
                    <div
                      className="space-y-3 overflow-hidden"
                    >
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[#1A2B47]/70 dark:text-gray-300 mb-1.5">State / राज्य</label>
                          <div className="h-11 px-4 rounded-xl bg-white/40 dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] flex items-center text-sm text-[#1A2B47] font-medium" data-testid="text-state">
                            {pincodeState || "—"}
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#1A2B47]/70 dark:text-gray-300 mb-1.5">District / जिला</label>
                          <div className="h-11 px-4 rounded-xl bg-white/40 dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] flex items-center text-sm text-[#1A2B47] font-medium" data-testid="text-district">
                            {pincodeDistrict || "—"}
                          </div>
                        </div>
                      </div>
                      {pincodeTehsil && (
                        <div>
                          <label className="block text-xs font-bold text-[#1A2B47]/70 dark:text-gray-300 mb-1.5">Tehsil / तहसील</label>
                          <div className="h-11 px-4 rounded-xl bg-white/40 dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] flex items-center text-sm text-[#1A2B47] font-medium" data-testid="text-tehsil">
                            {pincodeTehsil}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>

                <div>
                  <label className="block text-xs font-bold text-[#1A2B47]/70 dark:text-gray-300 mb-1.5">Village / Locality / गांव (Optional)</label>
                  <input
                    data-testid="input-village"
                    type="text"
                    value={village}
                    onChange={e => setVillage(e.target.value)}
                    placeholder="e.g. Rampur"
                    className="w-full h-12 px-4 rounded-xl bg-white dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] text-[#1A2B47] dark:text-gray-100 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[#B08A3E]/40"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-white/30 dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F]">
                    <p className="text-[10px] text-[#1A2B47]/50 dark:text-gray-400 font-medium">Pincode</p>
                    <p className="text-sm font-semibold text-[#1A2B47] font-mono" data-testid="text-view-pincode">{user?.pincode || "—"}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-white/30 dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F]">
                    <p className="text-[10px] text-[#1A2B47]/50 dark:text-gray-400 font-medium">Village / Locality</p>
                    <p className="text-sm font-semibold text-[#1A2B47] dark:text-gray-100" data-testid="text-view-village">{user?.village || "—"}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-white/30 dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F]">
                    <p className="text-[10px] text-[#1A2B47]/50 dark:text-gray-400 font-medium">State</p>
                    <p className="text-sm font-semibold text-[#1A2B47] dark:text-gray-100">{user?.profileState || "—"}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-white/30 dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F]">
                    <p className="text-[10px] text-[#1A2B47]/50 dark:text-gray-400 font-medium">District</p>
                    <p className="text-sm font-semibold text-[#1A2B47] dark:text-gray-100">{user?.profileDistrict || "—"}</p>
                  </div>
                </div>
                {user?.profileTehsil && (
                  <div className="p-3 rounded-xl bg-white/30 dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F]">
                    <p className="text-[10px] text-[#1A2B47]/50 dark:text-gray-400 font-medium">Tehsil</p>
                    <p className="text-sm font-semibold text-[#1A2B47] dark:text-gray-100">{user.profileTehsil}</p>
                  </div>
                )}
              </div>
            )}
          </div>

          <div
            className="p-5 rounded-2xl bg-white dark:bg-[#1A2B47] border border-gray-200 dark:border-[#2A3F5F]"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Phone size={18} className="text-[#B08A3E]" />
                <h3 className="text-sm font-bold text-[#1A2B47] dark:text-gray-100">Emergency Contacts {!isEditing && !isCompleted ? "(Optional)" : ""}</h3>
              </div>
              {isEditing && <span className="text-[10px] text-[#1A2B47]/50 font-semibold">Max 5 contacts</span>}
            </div>

            {existingContacts.length > 0 && (
              <div className="mb-4 space-y-2">
                {isEditing && <p className="text-[10px] font-bold text-[#1A2B47]/40 dark:text-gray-500 uppercase tracking-wider">Saved Contacts</p>}
                {existingContacts.map(contact => (
                  <div key={contact.id} className="flex items-center gap-3 p-3 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200/50 dark:border-green-800/30">
                    <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
                      <Check size={14} className="text-green-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#1A2B47] truncate" data-testid={`text-contact-name-${contact.id}`}>{contact.name}</p>
                      <p className="text-xs text-[#1A2B47]/50 dark:text-gray-400">{contact.phone}</p>
                    </div>
                    {isEditing && (
                      <button
                        data-testid={`button-delete-contact-${contact.id}`}
                        onClick={() => deleteExistingContact(contact.id)}
                        className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center active:scale-95"
                      >
                        <Trash2 size={14} className="text-red-500" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {!isEditing && existingContacts.length === 0 && (
              <p className="text-xs text-gray-400 dark:text-gray-500 italic">No emergency contacts added</p>
            )}

            {isEditing && (
              <>
                <div className="space-y-3">
                  {contacts.map((contact, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-white/20 dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-[#1A2B47]/40 dark:text-gray-500 uppercase">
                          Contact {existingContacts.length + idx + 1}
                        </span>
                        <button
                          data-testid={`button-remove-contact-${idx}`}
                          onClick={() => removeContact(idx)}
                          className="w-6 h-6 rounded-md bg-red-50 flex items-center justify-center"
                        >
                          <Trash2 size={12} className="text-red-500" />
                        </button>
                      </div>
                      <input
                        data-testid={`input-contact-name-${idx}`}
                        type="text"
                        value={contact.name}
                        onChange={e => updateContact(idx, "name", e.target.value)}
                        placeholder="Contact Name"
                        className="w-full h-10 px-3 rounded-lg bg-white border border-gray-200 text-[#1A2B47] dark:text-gray-100 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[#B08A3E]/40"
                      />
                      <input
                        data-testid={`input-contact-phone-${idx}`}
                        type="tel"
                        maxLength={10}
                        value={contact.phone}
                        onChange={e => updateContact(idx, "phone", e.target.value)}
                        placeholder="10-digit mobile number"
                        className="w-full h-10 px-3 rounded-lg bg-white border border-gray-200 text-[#1A2B47] dark:text-gray-100 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[#B08A3E]/40 font-mono"
                      />
                    </div>
                  ))}
                </div>

                {contacts.length + existingContacts.length < 5 && (
                  <button
                    data-testid="button-add-contact"
                    onClick={addContact}
                    className="mt-3 w-full py-2.5 rounded-xl border-2 border-dashed border-[#B08A3E]/30 text-[#B08A3E] text-xs font-bold flex items-center justify-center gap-1 active:scale-[0.98] transition-transform"
                  >
                    <Plus size={14} /> Add More Contact
                  </button>
                )}
              </>
            )}
          </div>

          {isAdvVerified && isCompleted && !isEditing && (
            <div
              className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200/50 dark:border-amber-800/30"
            >
              <div className="flex items-start gap-2 mb-2">
                <Lock size={14} className="text-amber-600 mt-0.5 flex-shrink-0" />
                <p className="text-xs text-amber-800 dark:text-amber-400 font-semibold">Verification ke baad profile edit nahi ho sakti. Changes ke liye "Request Changes" button dabayein — Admin aapse contact karega.</p>
              </div>
            </div>
          )}

          {isAdvVerified && editRequests.length > 0 && !isEditing && (
            <div
              className="p-5 rounded-2xl bg-white dark:bg-[#1A2B47] border border-gray-200 dark:border-[#2A3F5F]"
            >
              <div className="flex items-center gap-2 mb-4">
                <Clock size={18} className="text-[#B08A3E]" />
                <h3 className="text-sm font-bold text-[#1A2B47] dark:text-gray-100">Edit Requests</h3>
              </div>
              <div className="space-y-3">
                {editRequests.map((req: any) => (
                  <div key={req.id} className={`p-3 rounded-xl border ${
                    req.status === 'pending' ? 'bg-yellow-50 border-yellow-200/50' :
                    req.status === 'accepted' ? 'bg-green-50 border-green-200/50' :
                    'bg-red-50 border-red-200/50'
                  }`}>
                    <div className="flex items-center gap-2 mb-1">
                      {req.status === 'pending' && <Clock size={12} className="text-yellow-600" />}
                      {req.status === 'accepted' && <CheckCircle size={12} className="text-green-600" />}
                      {req.status === 'rejected' && <XCircle size={12} className="text-red-600" />}
                      <span className={`text-[10px] font-bold uppercase ${
                        req.status === 'pending' ? 'text-yellow-700' :
                        req.status === 'accepted' ? 'text-green-700' : 'text-red-700'
                      }`}>{req.status}</span>
                      <span className="text-[9px] text-gray-400 ml-auto">{new Date(req.createdAt).toLocaleDateString('hi-IN')}</span>
                    </div>
                    <p className="text-xs text-[#1A2B47] leading-relaxed">{req.requestText}</p>
                    {req.adminReason && (
                      <p className="text-[11px] text-gray-600 mt-1.5 pt-1.5 border-t border-gray-200">
                        Admin: {req.adminReason}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {saveError && (
            <div
              className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200/50 dark:border-red-800/30">
              <p className="text-xs text-red-600 text-center">{saveError}</p>
            </div>
          )}

          {isEditing && (
            <button
              data-testid="button-save-profile"
              disabled={!canSave || saving}
              onClick={handleSave}
              className="w-full h-14 rounded-xl bg-[#B08A3E] text-white font-bold text-sm active:scale-[0.98] transition-transform disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {saving ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Check size={16} />
                  {isCompleted ? "Update Profile" : "Profile Save Karein"}
                </>
              )}
            </button>
          )}
        </div>

        <>
          {showEditRequestDialog && (
            <div
              className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-4"
              onClick={() => !editRequestSending && setShowEditRequestDialog(false)}
            >
              <div
                onClick={e => e.stopPropagation()}
                className="w-full max-w-md bg-white dark:bg-[#1A2B47] rounded-2xl overflow-hidden"
              >
                <div className="p-5 border-b border-gray-200">
                  <div className="flex items-center gap-2">
                    <Send size={18} className="text-[#FF9933]" />
                    <h3 className="text-base font-sans font-bold text-[#1A2B47]">Profile Edit Request</h3>
                  </div>
                  <p className="text-xs text-[#1A2B47]/50 mt-1">Apne changes likhein — Admin review karega aur aapse contact karega</p>
                </div>

                <div className="p-5 space-y-4">
                  {editRequestSuccess ? (
                    <div className="text-center py-6">
                      <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-3">
                        <CheckCircle size={28} className="text-green-600" />
                      </div>
                      <p className="text-sm font-bold text-green-700">Request bhej diya gaya!</p>
                      <p className="text-xs text-gray-500 mt-1">Admin aapse jald contact karega</p>
                    </div>
                  ) : (
                    <>
                      <textarea
                        data-testid="input-edit-request-text"
                        value={editRequestText}
                        onChange={e => setEditRequestText(e.target.value)}
                        placeholder="Kya changes chahiye? Jaise: Naam badalna hai, Address update karna hai, Practice areas change karne hain..."
                        rows={5}
                        className="w-full px-4 py-3 rounded-xl bg-white dark:bg-[#162035] border border-gray-200 dark:border-[#2A3F5F] text-[#1A2B47] dark:text-gray-100 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[#B08A3E]/40 resize-none"
                      />
                      {editRequestError && (
                        <p className="text-[11px] text-red-500 flex items-center gap-1">
                          <AlertCircle size={12} /> {editRequestError}
                        </p>
                      )}
                      <div className="flex gap-3">
                        <button
                          onClick={() => setShowEditRequestDialog(false)}
                          disabled={editRequestSending}
                          className="flex-1 h-12 rounded-xl border border-gray-200 text-[#1A2B47] font-bold text-sm active:scale-[0.98] transition-transform"
                        >
                          Cancel
                        </button>
                        <button
                          data-testid="button-send-edit-request"
                          onClick={sendEditRequest}
                          disabled={editRequestSending || !editRequestText.trim()}
                          className="flex-1 h-12 rounded-xl bg-[#1A2B47] text-white font-bold text-sm active:scale-[0.98] transition-all disabled:opacity-40 flex items-center justify-center gap-2"
                        >
                          {editRequestSending ? <Loader2 size={16} className="animate-spin" /> : <Send size={14} />}
                          {editRequestSending ? "Sending..." : "Send Request"}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      </div>
    </Layout>
  );
}
