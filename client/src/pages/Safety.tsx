import { Layout } from "@/components/Layout";
import { 
  AlertTriangle, Camera, MapPin, Mic, Volume2, X, Phone, ArrowLeft,
  Trash2, Star, Share2, Plus, BookOpen, Shield, ChevronRight, 
  Navigation, Hospital, Flame, MicOff, Image, Clock, UserPlus,
  Loader2, Send, Scale, Download, Bell, Check, FolderOpen
} from "lucide-react";
import { useState, useRef, useCallback, useEffect } from "react";
import { useLocation } from "wouter";
import { useAppStore } from "@/lib/store";
import { LoginWall } from "@/components/LoginWall";
import { apiRequest } from "@/lib/queryClient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "@/lib/i18n";
import { useFileManagerStorage, type FileEntry } from "@/hooks/use-file-manager-storage";
import { FileManagerGallery } from "@/components/FileManagerGallery";
import { FileManagerAudioList } from "@/components/FileManagerAudioList";

type SafetyView = 'dashboard' | 'camera' | 'gallery' | 'safezones' | 'stealth' | 'rights' | 'contacts';

interface EvidenceItem {
  id: string;
  type: string;
  dataUrl: string;
  latitude: number | null;
  longitude: number | null;
  isMarked: boolean;
  createdAt: string;
}

interface EmergencyContactItem {
  id: string;
  name: string;
  phone: string;
  relation: string | null;
}

interface SafeZone {
  id: string;
  name: string;
  type: 'police' | 'hospital' | 'fire';
  distance: string;
  phone: string;
  lat: number;
  lng: number;
}

const RIGHTS_GUIDES = [
  {
    id: 'vehicle_stop',
    title: 'Police is stopping my vehicle',
    titleHi: 'पुलिस गाड़ी रोक रही है',
    icon: '🚗',
    steps: [
      { en: 'Stay calm and pull over safely.', hi: 'शांत रहें और सुरक्षित जगह गाड़ी रोकें।' },
      { en: 'Ask the officer for their name and badge number.', hi: 'अधिकारी से उनका नाम और बैज नंबर पूछें।' },
      { en: 'You have the right to know the reason for being stopped.', hi: 'आपको रुकवाने का कारण जानने का अधिकार है।' },
      { en: 'A lady officer must be present for checking a woman\'s vehicle.', hi: 'महिला की गाड़ी चेक करने के लिए महिला अधिकारी होनी चाहिए।' },
      { en: 'Record the interaction if you feel unsafe (Section 21, Indian Evidence Act).', hi: 'यदि असुरक्षित लगे तो बातचीत रिकॉर्ड करें (धारा 21, भारतीय साक्ष्य अधिनियम)।' },
    ]
  },
  {
    id: 'bribe',
    title: 'Being asked for a bribe',
    titleHi: 'रिश्वत मांगी जा रही है',
    icon: '💰',
    steps: [
      { en: 'Do NOT pay. It is illegal under Prevention of Corruption Act, 1988.', hi: 'भुगतान न करें। यह भ्रष्टाचार निवारण अधिनियम, 1988 के तहत अवैध है।' },
      { en: 'Politely refuse and ask for a written receipt/challan instead.', hi: 'विनम्रता से मना करें और लिखित रसीद/चालान मांगें।' },
      { en: 'Try to record audio or video as evidence.', hi: 'सबूत के लिए ऑडियो या वीडियो रिकॉर्ड करें।' },
      { en: 'Note the officer\'s name, badge number, and location.', hi: 'अधिकारी का नाम, बैज नंबर और स्थान नोट करें।' },
      { en: 'File complaint at Anti-Corruption Bureau or call 1031.', hi: 'भ्रष्टाचार निरोधक ब्यूरो में शिकायत करें या 1031 पर कॉल करें।' },
    ]
  },
  {
    id: 'women_safety',
    title: "Women's safety at night",
    titleHi: 'रात में महिला सुरक्षा',
    icon: '🌙',
    steps: [
      { en: 'Share live location with a trusted contact.', hi: 'किसी विश्वसनीय व्यक्ति के साथ लाइव लोकेशन शेयर करें।' },
      { en: 'Use Women Helpline: 1091 or 181 for emergency.', hi: 'महिला हेल्पलाइन: 1091 या 181 का इस्तेमाल करें।' },
      { en: 'Section 354 IPC protects against assault and stalking.', hi: 'धारा 354 IPC छेड़छाड़ और पीछा करने से सुरक्षा देती है।' },
      { en: 'Auto/cab drivers must not refuse night rides (Motor Vehicles Act).', hi: 'ऑटो/कैब ड्राइवर रात की सवारी से मना नहीं कर सकते (मोटर वाहन अधिनियम)।' },
      { en: 'Police stations must register FIR immediately for women (Zero FIR rule).', hi: 'पुलिस थाने को महिलाओं के लिए तुरंत FIR दर्ज करनी होगी (Zero FIR नियम)।' },
    ]
  },
  {
    id: 'arrest',
    title: 'If you are being arrested',
    titleHi: 'अगर गिरफ्तार किया जा रहा है',
    icon: '⚖️',
    steps: [
      { en: 'You have the right to know the reason for arrest (Article 22).', hi: 'आपको गिरफ्तारी का कारण जानने का अधिकार है (अनुच्छेद 22)।' },
      { en: 'You can call a lawyer immediately. Legal aid is free if you can\'t afford one.', hi: 'आप तुरंत वकील को फोन कर सकते हैं। अगर खर्च नहीं उठा सकते तो मुफ्त कानूनी सहायता मिलेगी।' },
      { en: 'Police cannot use handcuffs without a court order (SC ruling).', hi: 'पुलिस बिना अदालत के आदेश के हथकड़ी नहीं लगा सकती (SC का फैसला)।' },
      { en: 'You must be presented before a magistrate within 24 hours.', hi: 'आपको 24 घंटे के भीतर मजिस्ट्रेट के सामने पेश करना होगा।' },
      { en: 'Inform your family immediately about the arrest.', hi: 'गिरफ्तारी की जानकारी तुरंत परिवार को दें।' },
    ]
  },
  {
    id: 'tenant',
    title: 'Landlord threats / illegal eviction',
    titleHi: 'मकान मालिक की धमकी / अवैध बेदखली',
    icon: '🏠',
    steps: [
      { en: 'A landlord CANNOT evict without a court order.', hi: 'मकान मालिक बिना अदालत के आदेश के बेदखल नहीं कर सकता।' },
      { en: 'Cutting water/electricity to force eviction is illegal.', hi: 'बेदखली के लिए पानी/बिजली काटना अवैध है।' },
      { en: 'Keep copies of your rent agreement and receipts.', hi: 'किराया अनुबंध और रसीदों की प्रतियां रखें।' },
      { en: 'File a complaint at the Rent Authority or police station.', hi: 'किराया प्राधिकरण या पुलिस थाने में शिकायत दर्ज करें।' },
      { en: 'Under Rent Control Act, tenants have strong protection.', hi: 'किराया नियंत्रण अधिनियम के तहत किरायेदारों को मजबूत सुरक्षा है।' },
    ]
  },
];

const MOCK_SAFE_ZONES: SafeZone[] = [
  { id: '1', name: 'Sadar Police Station', type: 'police', distance: '0.8 km', phone: '100', lat: 28.6139, lng: 77.2090 },
  { id: '2', name: 'Civil Hospital', type: 'hospital', distance: '1.2 km', phone: '108', lat: 28.6180, lng: 77.2100 },
  { id: '3', name: 'Fire Station No. 4', type: 'fire', distance: '2.1 km', phone: '101', lat: 28.6200, lng: 77.2150 },
  { id: '4', name: 'Kotwali Police Station', type: 'police', distance: '2.5 km', phone: '100', lat: 28.6100, lng: 77.2050 },
  { id: '5', name: 'District Hospital', type: 'hospital', distance: '3.0 km', phone: '108', lat: 28.6250, lng: 77.2200 },
  { id: '6', name: 'Central Fire Station', type: 'fire', distance: '3.8 km', phone: '101', lat: 28.6050, lng: 77.2000 },
];

export default function Safety() {
  const [view, setView] = useState<SafetyView>('dashboard');
  const [sosActive, setSosActive] = useState(false);
  const [showLoginWall, setShowLoginWall] = useState(false);
  const [stealthRecording, setStealthRecording] = useState(false);
  const [sosHoldProgress, setSosHoldProgress] = useState(0);
  const [expandedRight, setExpandedRight] = useState<string | null>(null);
  const [contactForm, setContactForm] = useState({ name: '', phone: '', relation: '' });
  const [showAddContact, setShowAddContact] = useState(false);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [safeZoneFilter, setSafeZoneFilter] = useState<'all' | 'police' | 'hospital' | 'fire'>('all');
  const [stealthFakeScreen, setStealthFakeScreen] = useState(false);
  const [showVoiceRecorder, setShowVoiceRecorder] = useState(false);
  const [recordingTimer, setRecordingTimer] = useState(0);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);
  const [capturedGeoData, setCapturedGeoData] = useState<{
    lat: number; lng: number; address: string; fullAddress: string;
    city: string; state: string; country: string; postcode: string;
    district: string;
  } | null>(null);
  const [reverseGeocoding, setReverseGeocoding] = useState(false);
  const [captureTimestamp, setCaptureTimestamp] = useState<Date>(new Date());
  const [liveGeoData, setLiveGeoData] = useState<{
    city: string; state: string; country: string;
    fullAddress: string; postcode: string; district: string;
  } | null>(null);
  const [liveGeoLoading, setLiveGeoLoading] = useState(false);
  const [mapTileUrl, setMapTileUrl] = useState<string | null>(null);
  const mapImageRef = useRef<HTMLImageElement | null>(null);

  const { mode, user, actionsCount, maxGuestActions, incrementAction, setShowNotifications, notifications } = useAppStore();
  const unreadCount = notifications.filter((n) => !n.read).length;
  const triggerHaptic = useCallback(() => { try { navigator.vibrate?.(30); } catch {} }, []);
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const fileManager = useFileManagerStorage();
  const [fileSaveSuccess, setFileSaveSuccess] = useState(false);
  const [cameraMode, setCameraMode] = useState<'photo' | 'video'>('photo');
  const [videoRecording, setVideoRecording] = useState(false);
  const [videoTimer, setVideoTimer] = useState(0);
  const videoRecorderRef = useRef<MediaRecorder | null>(null);
  const videoChunksRef = useRef<Blob[]>([]);
  const videoTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoAnimFrameRef = useRef<number | null>(null);
  const videoAudioStreamRef = useRef<MediaStream | null>(null);
  const userLocationRef = useRef(userLocation);
  const liveGeoDataRef = useRef(liveGeoData);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const sosTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscillatorRef = useRef<OscillatorNode | null>(null);

  const userId = user?.id;

  const { data: contacts = [] } = useQuery<EmergencyContactItem[]>({
    queryKey: ['emergency-contacts', userId],
    queryFn: async () => {
      if (!userId) return [];
      const res = await apiRequest('GET', `/api/emergency-contacts/${userId}`);
      return res.json();
    },
    enabled: !!userId,
  });


  const addContactMutation = useMutation({
    mutationFn: async (data: { name: string; phone: string; relation?: string }) => {
      const res = await apiRequest('POST', `/api/emergency-contacts/${userId}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['emergency-contacts', userId] });
      setContactForm({ name: '', phone: '', relation: '' });
      setShowAddContact(false);
    },
  });

  const deleteContactMutation = useMutation({
    mutationFn: async (contactId: string) => {
      await apiRequest('DELETE', `/api/emergency-contacts/${userId}/${contactId}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['emergency-contacts', userId] }),
  });


  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      (pos) => setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setUserLocation({ lat: 28.6139, lng: 77.2090 })
    );
  }, []);

  useEffect(() => { userLocationRef.current = userLocation; }, [userLocation]);
  useEffect(() => { liveGeoDataRef.current = liveGeoData; }, [liveGeoData]);

  const startSosHold = () => {
    setSosHoldProgress(0);
    let progress = 0;
    sosTimerRef.current = setInterval(() => {
      progress += 2;
      setSosHoldProgress(progress);
      if (progress >= 100) {
        clearInterval(sosTimerRef.current!);
        triggerSOS();
      }
    }, 30);
  };

  const cancelSosHold = () => {
    if (sosTimerRef.current) clearInterval(sosTimerRef.current);
    setSosHoldProgress(0);
  };

  const triggerSOS = async () => {
    if (mode === 'guest') {
      const res = await apiRequest('POST', `/api/guest/action/${localStorage.getItem('ak_guest_token')}`);
      const data = await res.json();
      if (!data.allowed) {
        setShowLoginWall(true);
        return;
      }
      incrementAction();
    }
    setSosActive(true);
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      audioCtxRef.current = ctx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'square';
      gain.gain.value = 0.4;
      oscillatorRef.current = osc;

      let freq = 880;
      osc.frequency.value = freq;
      osc.start();
      const siren = setInterval(() => {
        freq = freq === 880 ? 1200 : 880;
        osc.frequency.value = freq;
      }, 400);
      setTimeout(() => clearInterval(siren), 15000);

      if (userId) {
        await apiRequest('POST', `/api/sos/${userId}`, {
          latitude: userLocation?.lat,
          longitude: userLocation?.lng,
        });
      }
    } catch {}
  };

  const stopSOS = () => {
    setSosActive(false);
    try {
      oscillatorRef.current?.stop();
      audioCtxRef.current?.close();
    } catch {}
  };

  const fetchLiveGeo = async (lat: number, lng: number) => {
    const mockGeo = { city: 'New Delhi', state: 'Delhi', country: 'India', fullAddress: 'Near India Gate, New Delhi, Delhi 110001, India', postcode: '110001', district: 'New Delhi' };
    setLiveGeoLoading(true);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`, { headers: { 'Accept-Language': 'en' } });
      const data = await res.json();
      const addr = data.address || {};
      setLiveGeoData({
        city: addr.city || addr.town || addr.village || addr.county || mockGeo.city,
        state: addr.state || mockGeo.state,
        country: addr.country || mockGeo.country,
        fullAddress: data.display_name || mockGeo.fullAddress,
        postcode: addr.postcode || mockGeo.postcode,
        district: addr.state_district || addr.county || addr.city || mockGeo.district,
      });
    } catch {
      setLiveGeoData(mockGeo);
    }
    setLiveGeoLoading(false);
  };

  const getMapTileUrl = (lat: number, lng: number, zoom = 16) => {
    const n = Math.pow(2, zoom);
    const xtile = Math.floor((lng + 180) / 360 * n);
    const ytile = Math.floor((1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * n);
    return `https://tile.openstreetmap.org/${zoom}/${xtile}/${ytile}.png`;
  };

  const preloadMapTile = (lat: number, lng: number) => {
    const url = getMapTileUrl(lat, lng, 16);
    setMapTileUrl(url);
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => { mapImageRef.current = img; };
    img.onerror = () => { mapImageRef.current = null; };
    img.src = url;
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      setCameraStream(stream);
      if (videoRef.current) videoRef.current.srcObject = stream;
      const loc = userLocation || { lat: 28.6139, lng: 77.2090 };
      if (!liveGeoData) fetchLiveGeo(loc.lat, loc.lng);
      preloadMapTile(loc.lat, loc.lng);
    } catch (err) {
      console.error('Camera error:', err);
      alert('Camera access denied. Please allow camera permissions.');
    }
  };

  const stopCamera = () => {
    cameraStream?.getTracks().forEach(t => t.stop());
    setCameraStream(null);
  };

  const drawTelemetryOverlay = (
    ctx: CanvasRenderingContext2D, cW: number, cH: number,
    lat: number, lng: number,
    geo: { city: string; state: string; country: string; fullAddress: string; postcode: string; district: string },
    ts: Date
  ) => {
    const dNames = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
    const mNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    const fmtDate = `${dNames[ts.getDay()]}, ${ts.getDate()} ${mNames[ts.getMonth()]} ${ts.getFullYear()} ${String(ts.getHours()).padStart(2,'0')}:${String(ts.getMinutes()).padStart(2,'0')}:${String(ts.getSeconds()).padStart(2,'0')}`;
    const latStr = `Lat ${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}`;
    const lngStr = `Long ${Math.abs(lng).toFixed(4)}° ${lng >= 0 ? 'E' : 'W'}`;
    const locationTitle = `${geo.city}, ${geo.state}, ${geo.country}`;

    const sc = cW / 400;
    const watermarkH = Math.round(24 * sc);
    const bH = Math.round(100 * sc);
    const bY = cH - bH - watermarkH;

    ctx.fillStyle = 'rgba(20, 25, 40, 0.88)';
    ctx.fillRect(0, bY, cW, bH);

    const mapW = Math.round(85 * sc);
    const mapM = Math.round(8 * sc);
    const mapX = mapM;
    const mapY = bY + mapM;
    const mapH = bH - mapM * 2;
    const r = Math.round(6 * sc);

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(mapX, mapY, mapW, mapH, r);
    ctx.clip();

    if (mapImageRef.current) {
      ctx.drawImage(mapImageRef.current, mapX, mapY, mapW, mapH);
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.fillRect(mapX, mapY, mapW, mapH);
    } else {
      const grd = ctx.createLinearGradient(mapX, mapY, mapX + mapW, mapY + mapH);
      grd.addColorStop(0, '#1a3050');
      grd.addColorStop(1, '#0d1829');
      ctx.fillStyle = grd;
      ctx.fillRect(mapX, mapY, mapW, mapH);
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 0.5 * sc;
      const gs = Math.round(12 * sc);
      for (let gx = mapX + gs; gx < mapX + mapW; gx += gs) {
        ctx.beginPath(); ctx.moveTo(gx, mapY); ctx.lineTo(gx, mapY + mapH); ctx.stroke();
      }
      for (let gy = mapY + gs; gy < mapY + mapH; gy += gs) {
        ctx.beginPath(); ctx.moveTo(mapX, gy); ctx.lineTo(mapX + mapW, gy); ctx.stroke();
      }
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 1 * sc;
    ctx.beginPath();
    ctx.roundRect(mapX, mapY, mapW, mapH, r);
    ctx.stroke();

    const pinCX = mapX + mapW / 2;
    const pinCY = mapY + mapH / 2 - 4 * sc;

    ctx.fillStyle = 'rgba(255,153,51,0.25)';
    ctx.beginPath();
    ctx.arc(pinCX, pinCY, 16 * sc, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FF9933';
    ctx.beginPath();
    ctx.arc(pinCX, pinCY - 3 * sc, 6 * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(pinCX - 5 * sc, pinCY + 1 * sc);
    ctx.lineTo(pinCX, pinCY + 12 * sc);
    ctx.lineTo(pinCX + 5 * sc, pinCY + 1 * sc);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(pinCX, pinCY - 3 * sc, 2.5 * sc, 0, Math.PI * 2);
    ctx.fill();

    const tX = mapX + mapW + Math.round(12 * sc);
    let tY = bY + Math.round(18 * sc);
    const rightEdge = cW - Math.round(10 * sc);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold ${Math.round(13 * sc)}px sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(locationTitle, tX, tY);

    tY += Math.round(14 * sc);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = `${Math.round(8 * sc)}px sans-serif`;
    const maxAddrW = rightEdge - tX - Math.round(50 * sc);
    let addrText = geo.fullAddress;
    while (ctx.measureText(addrText).width > maxAddrW && addrText.length > 10) {
      addrText = addrText.slice(0, -4) + '...';
    }
    ctx.fillText(addrText, tX, tY);

    tY += Math.round(16 * sc);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `${Math.round(10 * sc)}px monospace`;
    ctx.fillText(`${latStr}  ${lngStr}`, tX, tY);

    tY += Math.round(14 * sc);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = `${Math.round(9 * sc)}px monospace`;
    ctx.fillText(fmtDate, tX, tY);

    tY += Math.round(15 * sc);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.font = `${Math.round(8.5 * sc)}px monospace`;
    ctx.fillText(`💨 12 km/h   💧 40%   ⛰️ 302 m   🧲 256 μT`, tX, tY);

    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = `${Math.round(11 * sc)}px sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText('☀️ 25°C', rightEdge, bY + Math.round(18 * sc));

    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = `${Math.round(9 * sc)}px monospace`;
    ctx.fillText('160° NW', rightEdge, bY + Math.round(32 * sc));

    ctx.textAlign = 'left';

    const brandH = Math.round(24 * sc);
    const brandY = cH - brandH;
    ctx.fillStyle = '#C5A059';
    ctx.fillRect(0, brandY, cW, brandH);
    ctx.fillStyle = '#1A2B47';
    ctx.font = `bold ${Math.round(11 * sc)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('\u2696 CLICK BY AASAAN KANOON \u2696', cW / 2, brandY + brandH / 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  };

  const capturePhoto = async () => {
    try {
      if (!videoRef.current || !canvasRef.current) return;
      
      if (mode === 'guest') {
        const res = await apiRequest('POST', `/api/guest/action/${localStorage.getItem('ak_guest_token')}`);
        const data = await res.json();
        if (!data.allowed) {
          setShowLoginWall(true);
          return;
        }
        incrementAction();
      }

      const video = videoRef.current;
      const canvas = canvasRef.current;
      const vw = video.videoWidth || 640;
      const vh = video.videoHeight || 480;
      canvas.width = vw;
      canvas.height = vh;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, vw, vh);

      const now = new Date();
      setCaptureTimestamp(now);

      const lat = userLocation?.lat ?? 28.6139;
      const lng = userLocation?.lng ?? 77.2090;
      const geo = liveGeoData || { city: 'New Delhi', state: 'Delhi', country: 'India', fullAddress: 'Near India Gate, New Delhi, Delhi 110001, India', postcode: '110001', district: 'New Delhi' };

      try {
        drawTelemetryOverlay(ctx, canvas.width, canvas.height, lat, lng, geo, now);
      } catch (overlayErr) {
        console.error('Overlay draw error:', overlayErr);
      }

      canvas.toBlob(async (blob) => {
        if (!blob) return;
        const entry: FileEntry = {
          id: crypto.randomUUID(),
          directory: "images",
          name: `Photo_${new Date().toISOString().replace(/[:.]/g, '-')}`,
          blob,
          mimeType: "image/jpeg",
          size: blob.size,
          latitude: lat,
          longitude: lng,
          createdAt: new Date().toISOString(),
        };
        await fileManager.addFile(entry);
        setFileSaveSuccess(true);
        setTimeout(() => setFileSaveSuccess(false), 3000);
      }, 'image/jpeg', 0.85);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      setCapturedPreview(dataUrl);

      const address = [geo.city, geo.state, geo.country].filter(Boolean).join(', ');
      setCapturedGeoData({ lat, lng, address, fullAddress: geo.fullAddress, city: geo.city, state: geo.state, country: geo.country, postcode: geo.postcode, district: geo.district });
      setReverseGeocoding(false);
    } catch (err) {
      console.error('Capture error:', err);
    }
  };

  const startVideoRecording = async () => {
    try {
      if (!cameraStream || !videoRef.current) {
        console.error('Camera stream or video element not available');
        return;
      }
      if (mode === 'guest') {
        const res = await apiRequest('POST', `/api/guest/action/${localStorage.getItem('ak_guest_token')}`);
        const data = await res.json();
        if (!data.allowed) {
          setShowLoginWall(true);
          return;
        }
        incrementAction();
      }

      let audioStream: MediaStream | null = null;
      try {
        audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch {}
      videoAudioStreamRef.current = audioStream;

      const video = videoRef.current;
      const vw = video.videoWidth || 640;
      const vh = video.videoHeight || 480;

      const offCanvas = document.createElement('canvas');
      offCanvas.width = vw;
      offCanvas.height = vh;
      videoCanvasRef.current = offCanvas;
      const offCtx = offCanvas.getContext('2d')!;

      const drawFrame = () => {
        if (!videoCanvasRef.current) return;
        try {
          offCtx.drawImage(video, 0, 0, vw, vh);
          const now = new Date();
          const loc = userLocationRef.current;
          const lat = loc?.lat ?? 28.6139;
          const lng = loc?.lng ?? 77.2090;
          const geo = liveGeoDataRef.current || { city: 'New Delhi', state: 'Delhi', country: 'India', fullAddress: 'Near India Gate, New Delhi, Delhi 110001, India', postcode: '110001', district: 'New Delhi' };
          try {
            drawTelemetryOverlay(offCtx, vw, vh, lat, lng, geo, now);
          } catch {}
        } catch {}
        videoAnimFrameRef.current = requestAnimationFrame(drawFrame);
      };
      drawFrame();

      const canvasStream = offCanvas.captureStream(30);
      if (audioStream) {
        audioStream.getAudioTracks().forEach(t => canvasStream.addTrack(t));
      }

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus') 
        ? 'video/webm;codecs=vp9,opus'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
          ? 'video/webm;codecs=vp8,opus'
          : 'video/webm';

      const recorder = new MediaRecorder(canvasStream, { mimeType });
      videoChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) videoChunksRef.current.push(e.data);
      };
      const recStartTime = Date.now();
      recorder.onstop = async () => {
        if (videoAnimFrameRef.current) {
          cancelAnimationFrame(videoAnimFrameRef.current);
          videoAnimFrameRef.current = null;
        }
        videoCanvasRef.current = null;
        const blob = new Blob(videoChunksRef.current, { type: 'video/webm' });
        const lat = userLocation?.lat;
        const lng = userLocation?.lng;
        const durationSec = Math.round((Date.now() - recStartTime) / 1000);
        const entry: FileEntry = {
          id: crypto.randomUUID(),
          directory: "videos",
          name: `Video_${new Date().toISOString().replace(/[:.]/g, '-')}`,
          blob,
          mimeType: "video/webm",
          size: blob.size,
          duration: durationSec,
          latitude: lat,
          longitude: lng,
          createdAt: new Date().toISOString(),
        };
        await fileManager.addFile(entry);
        setFileSaveSuccess(true);
        setTimeout(() => setFileSaveSuccess(false), 3000);
        if (videoAudioStreamRef.current) {
          videoAudioStreamRef.current.getTracks().forEach(t => t.stop());
          videoAudioStreamRef.current = null;
        }
      };
      recorder.start(1000);
      videoRecorderRef.current = recorder;
      setVideoRecording(true);
      setVideoTimer(0);
      videoTimerRef.current = setInterval(() => {
        setVideoTimer(prev => prev + 1);
      }, 1000);
      try { navigator.vibrate?.(100); } catch {}
    } catch (err) {
      console.error('Video recording error:', err);
      alert('Video recording start nahi ho payi. Camera permission check karein.');
    }
  };

  const stopVideoRecording = () => {
    try {
      if (videoAnimFrameRef.current) {
        cancelAnimationFrame(videoAnimFrameRef.current);
        videoAnimFrameRef.current = null;
      }
      videoRecorderRef.current?.stop();
      videoRecorderRef.current = null;
      setVideoRecording(false);
      if (videoTimerRef.current) {
        clearInterval(videoTimerRef.current);
        videoTimerRef.current = null;
      }
      setVideoTimer(0);
      try { navigator.vibrate?.(50); } catch {}
    } catch (err) {
      console.error('Stop recording error:', err);
    }
  };

  const formatVideoTime = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const startStealthRecording = async () => {
    try {
      if (mode === 'guest') {
        const res = await apiRequest('POST', `/api/guest/action/${localStorage.getItem('ak_guest_token')}`);
        const data = await res.json();
        if (!data.allowed) {
          setShowLoginWall(true);
          return;
        }
        incrementAction();
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => audioChunksRef.current.push(e.data);
      recorder.onstop = async () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const entry: FileEntry = {
          id: crypto.randomUUID(),
          directory: "audios",
          name: `Recording_${new Date().toISOString().replace(/[:.]/g, '-')}`,
          blob,
          mimeType: "audio/webm",
          size: blob.size,
          latitude: userLocation?.lat,
          longitude: userLocation?.lng,
          createdAt: new Date().toISOString(),
        };
        await fileManager.addFile(entry);
        stream.getTracks().forEach(t => t.stop());
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setStealthRecording(true);
    } catch {
      alert('Microphone access denied.');
    }
  };

  const stopStealthRecording = () => {
    mediaRecorderRef.current?.stop();
    mediaRecorderRef.current = null;
    setStealthRecording(false);
  };

  const requireLogin = (action: () => void) => {
    if (mode === 'guest') {
      setShowLoginWall(true);
      return;
    }
    action();
  };

  const openCamera = () => {
    setView('camera');
    setTimeout(startCamera, 100);
  };

  const closeCamera = () => {
    if (videoRecording) stopVideoRecording();
    stopCamera();
    setCameraMode('photo');
    setView('dashboard');
  };

  const goBack = () => {
    if (view === 'camera') closeCamera();
    else setView('dashboard');
  };

  const filteredZones = safeZoneFilter === 'all' 
    ? MOCK_SAFE_ZONES 
    : MOCK_SAFE_ZONES.filter(z => z.type === safeZoneFilter);

  if (view === 'camera') {
    return (
      <>
        <div
          className="fixed inset-0 z-[60] flex flex-col"
          style={{ background: '#0A0A0A' }}
        >
          {capturedPreview ? (
            <div className="flex-1 flex flex-col overflow-hidden" data-testid="photo-preview-screen">
              <div className="shrink-0 px-4 pt-4 pb-2 flex items-center justify-between">
                <button
                  onClick={() => { setCapturedPreview(null); setCapturedGeoData(null); }}
                  className="w-10 h-10 rounded-full flex items-center justify-center active:scale-90 transition-transform"
                  style={{ background: 'rgba(255,255,255,0.08)' }}
                  data-testid="button-preview-back"
                >
                  <ArrowLeft size={20} className="text-white" />
                </button>
                <h1 className="text-sm font-bold text-white tracking-wider" style={{ fontFamily: 'sans-serif' }}>
                  EVIDENCE PREVIEW
                </h1>
                <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: 'rgba(255,153,51,0.15)' }}>
                  <Shield size={16} className="text-[#FF9933]" />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-3 pb-4">
                <div className="relative rounded-2xl overflow-hidden mb-3" style={{ background: '#111' }}>
                  <img src={capturedPreview} alt="Captured Evidence" className="w-full object-contain" />
                  <div className="absolute top-3 right-3 px-2 py-1 rounded-full flex items-center gap-1" style={{ background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.3)' }}>
                    <Check size={10} className="text-green-400" />
                    <span className="text-[8px] text-green-400 font-bold">GEO EMBEDDED</span>
                  </div>
                </div>

                <p className="text-[10px] text-white/40 text-center mb-3 font-mono">
                  Location data is permanently embedded in this image
                </p>

                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      setCapturedPreview(null);
                      setCapturedGeoData(null);
                    }}
                    className="flex-1 py-3.5 rounded-xl text-white text-sm font-bold flex items-center justify-center gap-2 active:scale-95 transition-transform"
                    style={{ background: '#C5A059' }}
                    data-testid="button-save-to-vault"
                  >
                    <Check size={16} /> Saved to File Manager
                  </button>
                  <button
                    onClick={() => { setCapturedPreview(null); setCapturedGeoData(null); }}
                    className="flex-1 py-3.5 rounded-xl text-white text-sm font-bold flex items-center justify-center gap-2 active:scale-95 transition-transform"
                    style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.1)' }}
                    data-testid="button-retake"
                  >
                    <Camera size={16} /> Retake
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="shrink-0 px-4 pt-4 pb-2 flex items-center justify-between">
                <button
                  onClick={closeCamera}
                  className="w-10 h-10 rounded-full flex items-center justify-center active:scale-90 transition-transform"
                  style={{ background: 'rgba(255,255,255,0.08)' }}
                  data-testid="button-close-camera"
                >
                  <ArrowLeft size={20} className="text-white" />
                </button>
                <div className="flex items-center gap-2">
                  <h1 className="text-sm font-bold text-white tracking-wider" style={{ fontFamily: 'sans-serif' }}>
                    GPS CAMERA
                  </h1>
                  <span className="px-2 py-0.5 rounded-full text-[8px] font-bold flex items-center gap-1"
                        style={{ background: 'rgba(34,197,94,0.15)', color: '#4ade80', border: '1px solid rgba(34,197,94,0.2)' }}>
                    <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" /> LIVE
                  </span>
                </div>
                <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: 'rgba(255,153,51,0.15)' }}>
                  <Navigation size={16} className="text-[#FF9933]" />
                </div>
              </div>

              <div className="flex-1 relative mx-3 rounded-2xl overflow-hidden" style={{ background: '#000' }}>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="absolute inset-0 w-full h-full object-cover"
                  data-testid="video-camera"
                />
                <canvas ref={canvasRef} className="hidden" />

                <div className="absolute top-3 right-3 w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                <div className="absolute top-3 left-3 flex items-center gap-1 px-1.5 py-0.5 rounded" style={{ background: 'rgba(255,153,51,0.15)', border: '1px solid rgba(255,153,51,0.25)' }}>
                  <Navigation size={8} className="text-[#FF9933]" />
                  <span className="text-[8px] text-[#FF9933] font-bold">GPS TAGGED</span>
                </div>

                {(() => {
                  const geo = liveGeoData || { city: 'New Delhi', state: 'Delhi', country: 'India', fullAddress: 'Near India Gate, New Delhi, Delhi 110001, India', postcode: '110001', district: 'New Delhi' };
                  const loc = userLocation || { lat: 28.6139, lng: 77.2090 };
                  const now = new Date();
                  const dN = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
                  const mN = ['January','February','March','April','May','June','July','August','September','October','November','December'];
                  const fD = `${dN[now.getDay()]}, ${now.getDate()} ${mN[now.getMonth()]} ${now.getFullYear()} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}:${String(now.getSeconds()).padStart(2,'0')}`;
                  return (
                    <div className="absolute bottom-0 left-0 right-0 flex flex-col">
                      <div className="flex" style={{ background: 'rgba(20, 25, 40, 0.88)' }}>
                        <div className="w-[80px] shrink-0 relative overflow-hidden m-[6px] rounded-lg" style={{ background: '#0d1829' }}>
                          {mapTileUrl ? (
                            <img
                              src={mapTileUrl}
                              alt="Map"
                              className="absolute inset-0 w-full h-full object-cover"
                              crossOrigin="anonymous"
                              style={{ filter: 'brightness(0.8) contrast(1.1)' }}
                            />
                          ) : (
                            <div className="absolute inset-0" style={{
                              background: '#1A2B47',
                            }} />
                          )}
                          <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.1)' }} />
                          <div className="absolute inset-0 flex items-center justify-center">
                            <div className="relative">
                              <div className="absolute rounded-full" style={{ inset: '-10px', border: '2px solid rgba(255,153,51,0.3)', borderRadius: '50%', background: 'rgba(255,153,51,0.08)' }} />
                              <MapPin size={20} className="text-[#FF9933]" />
                            </div>
                          </div>
                          <div className="absolute inset-0 rounded-lg" style={{ border: '1px solid rgba(255,255,255,0.12)' }} />
                        </div>

                        <div className="flex-1 min-w-0 py-[6px] pr-[8px] pl-[6px]">
                          <div className="flex items-start justify-between">
                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] font-bold text-white truncate leading-tight">{geo.city}, {geo.state}, {geo.country}</p>
                              <p className="text-[8px] text-white/50 truncate leading-tight mt-[1px]">{geo.fullAddress}</p>
                            </div>
                            <div className="shrink-0 text-right ml-2">
                              <p className="text-[10px] text-white/70">☀️ 25°C</p>
                              <p className="text-[8px] text-white/40 font-mono">160° NW</p>
                            </div>
                          </div>

                          <p className="text-[9px] text-white font-mono mt-[4px] leading-tight">
                            Lat {Math.abs(loc.lat).toFixed(4)}° {loc.lat >= 0 ? 'N' : 'S'}  Long {Math.abs(loc.lng).toFixed(4)}° {loc.lng >= 0 ? 'E' : 'W'}
                          </p>
                          <p className="text-[8px] text-white/45 font-mono mt-[2px] leading-tight">{fD}</p>

                          <div className="flex items-center gap-[8px] mt-[4px] pt-[3px]" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                            <span className="text-[8px] text-white/40 font-mono">💨 12 km/h</span>
                            <span className="text-[8px] text-white/40 font-mono">💧 40%</span>
                            <span className="text-[8px] text-white/40 font-mono">⛰️ 302 m</span>
                            <span className="text-[8px] text-white/40 font-mono">🧲 256 μT</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-center py-[5px]" style={{ background: '#C5A059' }}>
                        <span className="text-[10px] font-black tracking-[0.15em] text-[#1A2B47] uppercase" style={{ fontFamily: 'sans-serif' }}>⚖ Click by Aasaan Kanoon ⚖</span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {videoRecording && (
                <div className="shrink-0 flex items-center justify-center gap-2 py-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                  <span className="text-red-400 text-sm font-mono font-bold">{formatVideoTime(videoTimer)}</span>
                  <span className="text-white/40 text-[10px] font-medium ml-1">REC</span>
                </div>
              )}

              <div className="shrink-0 py-3 px-4">
                <div className="flex items-center justify-center gap-3 mb-3">
                  <button
                    onClick={() => { if (!videoRecording) setCameraMode('photo'); }}
                    className={`px-4 py-1.5 rounded-full text-[11px] font-bold tracking-wide transition-all duration-200 ${
                      cameraMode === 'photo'
                        ? 'bg-[#C5A059] text-[#1A2B47]'
                        : 'bg-white/10 text-white/60'
                    }`}
                  >
                    PHOTO
                  </button>
                  <button
                    onClick={() => { if (!videoRecording) setCameraMode('video'); }}
                    className={`px-4 py-1.5 rounded-full text-[11px] font-bold tracking-wide transition-all duration-200 ${
                      cameraMode === 'video'
                        ? 'bg-red-500 text-white'
                        : 'bg-white/10 text-white/60'
                    }`}
                  >
                    VIDEO
                  </button>
                </div>

                <div className="flex items-center justify-center gap-8">
                  <button
                    onClick={() => { closeCamera(); setView('gallery'); }}
                    className="w-12 h-12 rounded-full flex items-center justify-center active:scale-90 transition-transform"
                    style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.1)' }}
                    data-testid="button-open-gallery"
                  >
                    <Image size={20} className="text-white/80" />
                  </button>

                  {cameraMode === 'photo' ? (
                    <button
                      onClick={() => { try { navigator.vibrate?.(50); } catch {} capturePhoto(); }}
                      className="w-[72px] h-[72px] rounded-full flex items-center justify-center transition-transform active:scale-95"
                      style={{ background: 'rgba(255,255,255,0.1)', border: '4px solid #C5A059' }}
                      data-testid="button-capture"
                    >
                      <div className="w-14 h-14 rounded-full" style={{ background: '#C5A059' }} />
                    </button>
                  ) : (
                    <button
                      onClick={() => { videoRecording ? stopVideoRecording() : startVideoRecording(); }}
                      className="w-[72px] h-[72px] rounded-full flex items-center justify-center transition-transform active:scale-95"
                      style={{ background: 'rgba(255,255,255,0.1)', border: `4px solid ${videoRecording ? '#EF4444' : '#EF4444'}` }}
                      data-testid="button-record"
                    >
                      {videoRecording ? (
                        <div className="w-8 h-8 rounded-md bg-red-500" />
                      ) : (
                        <div className="w-14 h-14 rounded-full bg-red-500" />
                      )}
                    </button>
                  )}

                  <button
                    onClick={closeCamera}
                    className="w-12 h-12 rounded-full flex items-center justify-center active:scale-90 transition-transform"
                    style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.1)' }}
                    data-testid="button-close-camera-alt"
                  >
                    <X size={20} className="text-white/80" />
                  </button>
                </div>

                {fileSaveSuccess && (
                  <div
                    className="mt-3 py-2.5 rounded-xl text-sm text-center font-medium flex items-center justify-center gap-2"
                    style={{ background: 'rgba(34,197,94,0.1)', color: '#4ade80', border: '1px solid rgba(34,197,94,0.2)' }}
                  >
                    <Check size={14} />
                    File Manager mein save ho gaya — GPS tagged
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        <LoginWall open={showLoginWall} onOpenChange={setShowLoginWall} />
      </>
    );
  }

  if (view !== 'dashboard') {
    return (
      <Layout>
        <div className="space-y-4 pb-6">
          <button
            onClick={goBack}
            className="flex items-center gap-2 text-[#1A2B47] dark:text-gray-100 font-medium text-sm mb-2"
            data-testid="button-back-safety"
          >
            <ArrowLeft size={18} className="text-current" /> {t('safety', 'backToSafety')}
          </button>

          <>

            {view === 'gallery' && (
              <div key="gallery">
                <div className="flex items-center gap-2 mb-1">
                  <h2 className="text-xl font-bold text-[#1A2B47] dark:text-gray-100" style={{ fontFamily: 'Poppins, sans-serif' }}>{t('safety', 'fileManager')}</h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-medium flex items-center gap-1" style={{ background: 'rgba(197,160,89,0.12)', color: '#C5A059', border: '1px solid rgba(197,160,89,0.2)' }}>
                    <FolderOpen size={10} /> Local
                  </span>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">{t('safety', 'fileManagerDesc')}</p>

                <FileManagerGallery
                  images={fileManager.images}
                  videos={fileManager.videos}
                  onDelete={async (ids) => { await fileManager.deleteFiles(ids); }}
                  onShare={async (ids) => { await fileManager.shareFiles(ids); }}
                />

                <div className="mt-6">
                  <FileManagerAudioList
                    audios={fileManager.audios}
                    onDelete={async (ids) => { await fileManager.deleteFiles(ids); }}
                    onShare={async (ids) => { await fileManager.shareFiles(ids); }}
                  />
                </div>

                <button
                  onClick={openCamera}
                  className="w-full mt-4 py-3 rounded-xl text-white text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
                  style={{ background: '#1A2B47' }}
                  data-testid="button-start-capture"
                >
                  <Camera size={16} />
                  {t('safety', 'openCamera')}
                </button>
              </div>
            )}

            {view === 'safezones' && (
              <div key="safezones">
                <h2 className="text-xl font-sans font-bold text-[#1A2B47] dark:text-gray-100 mb-1">{t('safety', 'safeZones')}</h2>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">{t('safety', 'nearestHelp')}</p>

                <div className="rounded-2xl overflow-hidden dark:mb-4 relative bg-blue-50 dark:bg-blue-900/20" style={{ height: 200 }}>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="relative">
                      <div className="w-4 h-4 bg-blue-600 rounded-full border-2 border-white z-10 relative" />
                      <div className="absolute inset-0 w-4 h-4 bg-blue-400 rounded-full animate-ping" />
                    </div>
                  </div>
                  {MOCK_SAFE_ZONES.slice(0, 3).map((zone, i) => {
                    const positions = [
                      { top: '20%', left: '25%' },
                      { top: '30%', right: '20%' },
                      { bottom: '25%', left: '35%' },
                    ];
                    const colors = { police: 'bg-blue-500', hospital: 'bg-red-500', fire: 'bg-[#C5A059]' };
                    const icons = { police: '🚔', hospital: '🏥', fire: '🚒' };
                    return (
                      <div
                        key={zone.id}
                        className="absolute flex items-center gap-1"
                        style={positions[i] as any}
                      >
                        <div className={`w-6 h-6 ${colors[zone.type]} rounded-full flex items-center justify-center text-xs`}>
                          {icons[zone.type]}
                        </div>
                      </div>
                    );
                  })}
                  <div className="absolute bottom-2 left-2 bg-white/80 dark:bg-black/50 rounded-lg px-2 py-1 text-[10px] text-gray-600 dark:text-gray-300 font-medium">
                    {userLocation ? `📍 ${userLocation.lat.toFixed(4)}, ${userLocation.lng.toFixed(4)}` : 'Getting location...'}
                  </div>
                  <div className="absolute top-2 right-2 bg-white/80 dark:bg-black/50 rounded-lg px-2 py-1 text-[10px] text-gray-500 dark:text-gray-400">
                    Live Map (Mock)
                  </div>
                </div>

                <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
                  {(['all', 'police', 'hospital', 'fire'] as const).map(f => (
                    <button
                      key={f}
                      onClick={() => setSafeZoneFilter(f)}
                      className={`px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                        safeZoneFilter === f
                          ? 'bg-[#1A2B47] text-white'
                          : 'bg-[#F5F5F5] dark:bg-[#1e2433] text-gray-600 dark:text-gray-300 dark:'
                      }`}
                      data-testid={`filter-${f}`}
                    >
                      {f === 'all' ? t('common', 'all') : f === 'police' ? '🚔 Police' : f === 'hospital' ? '🏥 Hospital' : '🚒 Fire'}
                    </button>
                  ))}
                </div>

                <div className="space-y-3">
                  {filteredZones.map((zone) => {
                    const icons = { police: Navigation, hospital: Hospital, fire: Flame };
                    const colors = { police: 'text-blue-600 bg-blue-50 dark:bg-blue-900/20', hospital: 'text-red-600 bg-red-50 dark:bg-red-900/20', fire: 'text-[#C5A059] bg-orange-50 dark:bg-orange-900/20' };
                    const IconComp = icons[zone.type];
                    return (
                      <div key={zone.id} className="flex items-center gap-3 p-4 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] dark:">
                        <div className={`p-3 rounded-xl ${colors[zone.type].split(' ').slice(1).join(' ')}`}>
                          <IconComp size={20} className={colors[zone.type].split(' ')[0]} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-bold text-sm text-[#1A2B47] dark:text-gray-100 truncate">{zone.name}</h4>
                          <p className="text-xs text-gray-500 dark:text-gray-400">{zone.distance} away</p>
                        </div>
                        <a
                          href={`tel:${zone.phone}`}
                          className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center active:scale-90 transition-transform"
                          data-testid={`button-call-${zone.id}`}
                        >
                          <Phone size={16} className="text-green-700 dark:text-green-400" />
                        </a>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {view === 'stealth' && (
              <div key="stealth">
                <div className="flex items-center gap-2 mb-1">
                  <Mic size={20} className="text-purple-600 dark:text-purple-400" />
                  <h2 className="text-xl font-sans font-bold text-[#1A2B47] dark:text-gray-100">Voice Recording</h2>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-6">Chupke se record karein — kisi ko pata nahi chalega</p>

                <div className="flex flex-col items-center py-8">
                  {stealthRecording ? (
                    <>
                      <button
                        onClick={() => { stopStealthRecording(); setStealthFakeScreen(false); }}
                        className="w-32 h-32 rounded-full bg-[#F5F5F5] dark:bg-[#1e2433] dark:flex flex-col items-center justify-center border-2 border-red-400 dark:border-red-700"
                        data-testid="button-stop-recording"
                      >
                        <div>
                          <MicOff size={32} className="text-red-500 mb-2" />
                        </div>
                        <span className="text-xs font-bold text-red-600 dark:text-red-400">Band karein</span>
                      </button>

                      <div className="mt-6 flex items-center gap-2">
                        <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                        <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">Recording chal rahi hai...</span>
                      </div>

                      <div className="mt-4 p-3 rounded-xl bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-100 dark:border-yellow-800/30 max-w-xs text-center">
                        <p className="text-xs text-yellow-700 dark:text-yellow-400">Phone normal rakhein. Recording chupke se ho rahi hai.</p>
                      </div>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => { triggerHaptic(); setStealthFakeScreen(true); setTimeout(() => startStealthRecording(), 1200); }}
                        className="w-32 h-32 rounded-full bg-[#F5F5F5] dark:bg-[#1e2433] dark:flex flex-col items-center justify-center active:transition-all"
                        data-testid="button-start-recording"
                      >
                        <Mic size={32} className="text-purple-600 dark:text-purple-400 mb-2" />
                        <span className="text-xs font-bold text-[#1A2B47] dark:text-gray-200">Ek tap mein shuru</span>
                      </button>

                      <p className="mt-6 text-sm text-gray-400 text-center max-w-xs">
                        Ek tap se chupke se recording shuru. Files File Manager mein device par safe hoti hain.
                      </p>

                      <div className="mt-3 flex items-center gap-2 justify-center">
                        <Shield size={14} className="text-green-600" />
                        <span className="text-[11px] text-green-700 dark:text-green-400 font-medium">AES-256 Encrypted Storage</span>
                      </div>
                    </>
                  )}
                </div>

                <div className="mt-4 p-4 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433]">
                  <div className="flex items-center gap-2 mb-2">
                    <h4 className="font-bold text-sm text-[#1A2B47] dark:text-gray-100">{t('safety', 'fileManager')}</h4>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium" style={{ background: 'rgba(197,160,89,0.12)', color: '#C5A059' }}>Local</span>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {fileManager.audios.length} audio recording(s) surakshit hain
                  </p>
                  <button
                    onClick={() => setView('gallery')}
                    className="mt-2 text-[#C5A059] dark:text-orange-400 text-xs font-medium flex items-center gap-1"
                  >
                    File Manager Kholein <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}

            {view === 'rights' && (
              <div key="rights">
                <h2 className="text-xl font-sans font-bold text-[#1A2B47] dark:text-gray-100 mb-1">{t('safety', 'knowYourRights')}</h2>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">{t('safety', 'knowYourRightsDesc')}</p>

                <div className="space-y-3">
                  {RIGHTS_GUIDES.map((guide) => (
                    <div key={guide.id} className="bg-[#F5F5F5] dark:bg-[#1e2433] rounded-2xl dark:overflow-hidden">
                      <button
                        onClick={() => setExpandedRight(expandedRight === guide.id ? null : guide.id)}
                        className="w-full flex items-center gap-3 p-4 active:bg-gray-50 dark:active:bg-[#2a3040] transition-colors"
                        data-testid={`button-right-${guide.id}`}
                      >
                        <span className="text-2xl">{guide.icon}</span>
                        <div className="flex-1 text-left">
                          <h4 className="font-bold text-sm text-[#1A2B47] dark:text-gray-100">{guide.title}</h4>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{guide.titleHi}</p>
                        </div>
                        <ChevronRight
                          size={18}
                          className={`text-gray-400 transition-transform ${expandedRight === guide.id ? 'rotate-90' : ''}`}
                        />
                      </button>

                      <>
                        {expandedRight === guide.id && (
                          <div
                            className="overflow-hidden"
                          >
                            <div className="px-4 pb-4 space-y-2">
                              {guide.steps.map((step, i) => (
                                <div key={i} className="flex gap-3 p-3 rounded-xl bg-white dark:bg-[#0f1219]/60 border border-white/80 dark:border-white/5">
                                  <div className="w-6 h-6 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center text-xs font-bold text-orange-700 dark:text-orange-400 shrink-0 mt-0.5">
                                    {i + 1}
                                  </div>
                                  <div>
                                    <p className="text-sm text-[#1A2B47] dark:text-gray-200 font-medium">{step.en}</p>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{step.hi}</p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    </div>
                  ))}
                </div>

                <SituationSolver />
              </div>
            )}

            {view === 'contacts' && (
              <div key="contacts">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-xl font-sans font-bold text-[#1A2B47] dark:text-gray-100">{t('safety', 'emergencyContacts')}</h2>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{contacts.length}/5 {t('safety', 'contactsSaved')}</p>
                  </div>
                  {contacts.length < 5 && (
                    <button
                      onClick={() => setShowAddContact(true)}
                      className="w-10 h-10 rounded-full bg-[#1A2B47] flex items-center justify-center active:scale-90 transition-transform"
                      data-testid="button-add-contact"
                    >
                      <Plus size={20} className="text-white" />
                    </button>
                  )}
                </div>

                {showAddContact && (
                  <div
                    className="bg-[#F5F5F5] dark:bg-[#1e2433] rounded-2xl dark:p-4 mb-4 space-y-3"
                  >
                    <input
                      data-testid="input-contact-name"
                      type="text"
                      value={contactForm.name}
                      onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                      placeholder={t('safety', 'contactName')}
                      className="w-full h-12 px-4 rounded-xl bg-[#F5F5F5] dark:bg-[#0f1219] dark:border-none focus:outline-none focus:ring-2 focus:ring-orange-300 text-[#1A2B47] dark:text-gray-200 placeholder:text-gray-400 text-sm"
                    />
                    <input
                      data-testid="input-contact-phone"
                      type="tel"
                      value={contactForm.phone}
                      onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                      placeholder={t('safety', 'mobileNumber')}
                      className="w-full h-12 px-4 rounded-xl bg-[#F5F5F5] dark:bg-[#0f1219] dark:border-none focus:outline-none focus:ring-2 focus:ring-orange-300 text-[#1A2B47] dark:text-gray-200 placeholder:text-gray-400 text-sm"
                      maxLength={10}
                    />
                    <input
                      data-testid="input-contact-relation"
                      type="text"
                      value={contactForm.relation}
                      onChange={(e) => setContactForm({ ...contactForm, relation: e.target.value })}
                      placeholder={t('safety', 'relation')}
                      className="w-full h-12 px-4 rounded-xl bg-[#F5F5F5] dark:bg-[#0f1219] dark:border-none focus:outline-none focus:ring-2 focus:ring-orange-300 text-[#1A2B47] dark:text-gray-200 placeholder:text-gray-400 text-sm"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => setShowAddContact(false)}
                        className="flex-1 h-10 rounded-xl bg-[#F5F5F5] dark:bg-[#0f1219] dark:text-sm font-medium text-gray-600 dark:text-gray-300 active:scale-95 transition-transform"
                      >
                        {t('safety', 'cancel')}
                      </button>
                      <button
                        onClick={() => {
                          if (contactForm.name && contactForm.phone.length === 10) {
                            addContactMutation.mutate({
                              name: contactForm.name,
                              phone: contactForm.phone,
                              relation: contactForm.relation || undefined,
                            });
                          }
                        }}
                        disabled={!contactForm.name || contactForm.phone.length !== 10}
                        className="flex-1 h-10 rounded-xl bg-[#1A2B47] text-white text-sm font-medium active:scale-95 transition-transform disabled:opacity-50"
                        data-testid="button-save-contact"
                      >
                        {t('safety', 'saveContact')}
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-3 mb-4">
                  {contacts.length === 0 && !showAddContact ? (
                    <div className="text-center py-10 bg-[#F5F5F5] dark:bg-[#1e2433] rounded-2xl dark:">
                      <UserPlus size={36} className="mx-auto text-gray-300 dark:text-gray-600 mb-3" />
                      <p className="text-gray-400 text-sm mb-3">{t('safety', 'noContacts')}</p>
                      <button
                        onClick={() => setShowAddContact(true)}
                        className="px-6 py-2 bg-[#1A2B47] text-white rounded-xl text-sm font-medium"
                        data-testid="button-add-first-contact"
                      >
                        {t('safety', 'addFirstContact')}
                      </button>
                    </div>
                  ) : (
                    contacts.map((contact) => (
                      <div key={contact.id} className="flex items-center gap-3 p-4 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] dark:">
                        <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center shrink-0">
                          <span className="text-lg font-bold text-blue-700 dark:text-blue-400">{contact.name[0]}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-bold text-sm text-[#1A2B47] dark:text-gray-100 truncate">{contact.name}</h4>
                          <p className="text-xs text-gray-500 dark:text-gray-400">+91 {contact.phone} {contact.relation ? `• ${contact.relation}` : ''}</p>
                        </div>
                        <a
                          href={`tel:${contact.phone}`}
                          className="w-9 h-9 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center active:scale-90 transition-transform mr-1"
                        >
                          <Phone size={14} className="text-green-700 dark:text-green-400" />
                        </a>
                        <button
                          onClick={() => deleteContactMutation.mutate(contact.id)}
                          className="w-9 h-9 rounded-full bg-red-50 dark:bg-red-900/20 flex items-center justify-center active:scale-90 transition-transform"
                          data-testid={`button-delete-contact-${contact.id}`}
                        >
                          <Trash2 size={14} className="text-red-500 dark:text-red-400" />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <div className="p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-900/15 border border-blue-100 dark:border-blue-800/30">
                  <h4 className="font-bold text-sm text-[#1A2B47] dark:text-gray-100 mb-2">{t('safety', 'govtHelplines')}</h4>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: 'Police', number: '100', emoji: '🚔' },
                      { label: 'Ambulance', number: '108', emoji: '🚑' },
                      { label: 'Fire', number: '101', emoji: '🚒' },
                      { label: 'Women', number: '1091', emoji: '🙋‍♀️' },
                      { label: 'Child', number: '1098', emoji: '👶' },
                      { label: 'Anti-Corruption', number: '1031', emoji: '⚖️' },
                    ].map(h => (
                      <a
                        key={h.number}
                        href={`tel:${h.number}`}
                        className="flex flex-col items-center p-2 rounded-xl bg-[#F5F5F5] dark:bg-[#1e2433] dark:active:scale-95 transition-transform text-center"
                        data-testid={`helpline-${h.number}`}
                      >
                        <span className="text-lg">{h.emoji}</span>
                        <span className="text-[10px] font-bold text-[#1A2B47] dark:text-gray-200 mt-1">{h.label}</span>
                        <span className="text-[10px] text-[#C5A059] dark:text-orange-400 font-medium">{h.number}</span>
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        </div>
        <LoginWall open={showLoginWall} onOpenChange={setShowLoginWall} />
      </Layout>
    );
  }

  const isAdvocateMode = user?.isAdvocate || user?.role === 'advocate' || user?.role === 'both';
  const activeRole = useAppStore.getState().activeRole;
  const isAdvocateSide = isAdvocateMode && (activeRole === 'advocate');

  const cardBg = isAdvocateSide ? 'bg-[#121212]' : 'bg-[#000080]';
  const cardBorder = isAdvocateSide ? 'border-[#C5A059]/40' : 'border-[#FF9933]/30';
  const cardShadow = isAdvocateSide
    ? ''
    : '';
  const accentColor = isAdvocateSide ? '#C5A059' : '#FF9933';
  const labelColor = isAdvocateSide ? 'text-[#C5A059]' : 'text-[#FF9933]';

  const guestActionsExhausted = mode === 'guest' && actionsCount >= maxGuestActions;

  const handleGPSCamera = async () => {
    triggerHaptic();
    if (mode === 'guest') {
      const allowed = await incrementAction();
      if (!allowed) { setShowLoginWall(true); return; }
    }
    openCamera();
  };

  const handleRecording = async () => {
    triggerHaptic();
    if (mode === 'guest') {
      const allowed = await incrementAction();
      if (!allowed) { setShowLoginWall(true); return; }
    }
    if (stealthRecording) {
      stopStealthRecording();
      setStealthFakeScreen(false);
    } else {
      setStealthFakeScreen(true);
      setTimeout(async () => {
        await startStealthRecording();
      }, 1200);
    }
  };

  const handleSOS = () => {
    triggerHaptic();
    if (mode === 'guest') { setShowLoginWall(true); return; }
  };

  const secondaryFeatures = [
    { icon: MapPin, titleKey: "safeZones" as const, descKey: "safeZonesDesc" as const, color: "text-green-600", bg: "bg-green-50 dark:bg-green-900/20", action: () => setView('safezones') },
    { icon: BookOpen, titleKey: "knowYourRights" as const, descKey: "knowYourRightsDesc" as const, color: "text-indigo-600 dark:text-indigo-400", bg: "bg-indigo-50 dark:bg-indigo-900/20", action: () => setView('rights') },
    { icon: Phone, titleKey: "emergencyContacts" as const, descKey: "emergencyContacts" as const, color: "text-[#C5A059]", bg: "bg-orange-50 dark:bg-orange-900/20", action: () => requireLogin(() => setView('contacts')) },
    { icon: FolderOpen, titleKey: "fileManager" as const, descKey: "fileManagerDesc" as const, color: "text-[#C5A059]", bg: "bg-amber-50 dark:bg-amber-900/20", action: () => setView('gallery') },
  ];

  return (
    <Layout>
      <div className="space-y-6 pb-6 relative">
        <div className="absolute inset-0 pointer-events-none opacity-[0.03] overflow-hidden">
          <svg className="w-full h-full" viewBox="0 0 400 800" fill="none">
            <circle cx="200" cy="400" r="280" stroke={accentColor} strokeWidth="0.5"/>
            <circle cx="200" cy="400" r="220" stroke={accentColor} strokeWidth="0.4"/>
            <circle cx="200" cy="400" r="160" stroke={accentColor} strokeWidth="0.3"/>
            <circle cx="200" cy="400" r="100" stroke={accentColor} strokeWidth="0.3"/>
            {Array.from({length: 16}).map((_, i) => {
              const a = (i * 22.5 * Math.PI) / 180;
              return <line key={i} x1={200 + 80 * Math.cos(a)} y1={400 + 80 * Math.sin(a)} x2={200 + 280 * Math.cos(a)} y2={400 + 280 * Math.sin(a)} stroke={accentColor} strokeWidth="0.2" />;
            })}
            {Array.from({length: 8}).map((_, i) => {
              const a = (i * 45 * Math.PI) / 180;
              const cx = 200 + 190 * Math.cos(a);
              const cy = 400 + 190 * Math.sin(a);
              return <g key={`p${i}`}>
                <ellipse cx={cx} cy={cy} rx="18" ry="10" transform={`rotate(${i * 45} ${cx} ${cy})`} stroke={accentColor} strokeWidth="0.3" fill="none"/>
                <ellipse cx={cx} cy={cy} rx="10" ry="18" transform={`rotate(${i * 45} ${cx} ${cy})`} stroke={accentColor} strokeWidth="0.3" fill="none"/>
              </g>;
            })}
            <circle cx="200" cy="120" r="60" stroke={accentColor} strokeWidth="0.4" fill="none"/>
            <circle cx="200" cy="120" r="40" stroke={accentColor} strokeWidth="0.3" fill="none"/>
            <path d="M200 60 L200 40 M200 200 L200 180 M140 120 L120 120 M280 120 L260 120" stroke={accentColor} strokeWidth="0.3"/>
          </svg>
        </div>

        <div className="mt-2 relative z-10">
          <h2 className="text-2xl font-sans font-bold text-[#1A2B47] dark:text-gray-100">{t('safety', 'title')}</h2>
          <p className="text-gray-500 dark:text-gray-400 text-sm">{t('safety', 'subtitle')}</p>
        </div>

        {stealthFakeScreen && !stealthRecording && (
          <div
            className="fixed inset-0 z-50 bg-white dark:bg-[#0f1219] flex flex-col items-center justify-center"
          >
            <Loader2 className="w-10 h-10 text-gray-400 animate-spin mb-4" />
            <p className="text-gray-500 text-sm font-medium">Processing...</p>
            <p className="text-gray-400 text-xs mt-1">Please wait</p>
          </div>
        )}

        <>
          {sosActive ? (
            <div key="sos-active" className="flex flex-col items-center py-6 relative z-10">
              <button
                onClick={stopSOS}
                data-testid="button-sos-stop"
                className="w-44 h-44 rounded-full bg-red-600 flex flex-col items-center justify-center border-4 border-red-300/60"
              >
                <X className="w-10 h-10 text-white mb-1" />
                <span className="text-white font-bold text-lg">{t('safety', 'sosStop')}</span>
              </button>
              <div className="mt-4 flex items-center gap-2 px-4 py-2 rounded-full bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800/30">
                <Volume2 className="w-4 h-4 text-red-500 animate-pulse" />
                <span className="text-xs text-red-700 dark:text-red-400 font-medium">{t('safety', 'sosActive')}</span>
              </div>
            </div>
          ) : (
            <div key="dashboard-cards" className="relative z-10">
              <div className="flex flex-col gap-3">
                <button
                  onPointerDown={() => { handleSOS(); startSosHold(); }}
                  onPointerUp={cancelSosHold}
                  onPointerLeave={cancelSosHold}
                  data-testid="button-sos"
                  className="relative w-full rounded-2xl bg-white dark:bg-[#1e2433] border border-gray-100 dark:border-gray-700/50 p-5 flex items-center justify-between text-left active:scale-[0.98] transition-all overflow-hidden"
                >
                  {sosHoldProgress > 0 && (
                    <div className="absolute bottom-0 left-0 right-0 bg-red-500/10 transition-all" style={{ height: `${sosHoldProgress}%` }} />
                  )}
                  <div className="flex flex-col gap-0.5 z-10">
                    <span className="text-red-500 font-bold uppercase tracking-widest text-[10px]">Priority 1</span>
                    <h3 className="text-xl font-bold text-[#1A2B47] dark:text-white">SOS Help</h3>
                    <p className="text-gray-500 dark:text-gray-400 text-sm">Hold for 3s to notify authorities</p>
                  </div>
                  <div className="w-14 h-14 rounded-xl bg-red-500 flex items-center justify-center flex-shrink-0">
                    <AlertTriangle size={28} className="text-white" />
                  </div>
                  {guestActionsExhausted && (
                    <div className="absolute top-3 right-3 w-5 h-5 rounded-full bg-black/60 flex items-center justify-center">
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="2.5"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                    </div>
                  )}
                </button>

                <button
                  onClick={handleGPSCamera}
                  data-testid="button-gps-camera"
                  className="relative w-full rounded-2xl bg-white dark:bg-[#1e2433] border border-gray-100 dark:border-gray-700/50 p-5 flex items-center justify-between text-left active:scale-[0.98] transition-all"
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="text-blue-600 font-bold uppercase tracking-widest text-[10px]">Surveillance</span>
                    <h3 className="text-xl font-bold text-[#1A2B47] dark:text-white">GPS Camera</h3>
                    <p className="text-gray-500 dark:text-gray-400 text-sm">Stream live video & coordinates</p>
                  </div>
                  <div className="w-14 h-14 rounded-xl bg-blue-600 flex items-center justify-center flex-shrink-0">
                    <Camera size={28} className="text-white" />
                  </div>
                  {guestActionsExhausted && (
                    <div className="absolute top-3 right-3 w-5 h-5 rounded-full bg-black/60 flex items-center justify-center">
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="2.5"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                    </div>
                  )}
                </button>

                <button
                  onClick={() => setShowVoiceRecorder(true)}
                  data-testid="button-voice-recording"
                  className={`relative w-full rounded-2xl bg-white dark:bg-[#1e2433] border p-5 flex items-center justify-between text-left active:scale-[0.98] transition-all ${stealthRecording ? 'border-red-300 dark:border-red-700/50' : 'border-gray-100 dark:border-gray-700/50'}`}
                >
                  <div className="flex flex-col gap-0.5">
                    <span className={`font-bold uppercase tracking-widest text-[10px] ${stealthRecording ? 'text-red-500' : 'text-orange-500'}`}>
                      {stealthRecording ? 'Recording...' : 'Evidence'}
                    </span>
                    <h3 className="text-xl font-bold text-[#1A2B47] dark:text-white">Voice Record</h3>
                    <p className="text-gray-500 dark:text-gray-400 text-sm">Discreet cloud-synced audio capture</p>
                  </div>
                  <div className={`w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0 ${stealthRecording ? 'bg-red-500' : 'bg-orange-500'}`}>
                    <Mic size={28} className="text-white" />
                  </div>
                  {stealthRecording && (
                    <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2 py-1 rounded-full bg-red-500">
                      <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
                      <span className="text-[9px] text-white font-bold">REC</span>
                    </div>
                  )}
                  {guestActionsExhausted && !stealthRecording && (
                    <div className="absolute top-3 right-3 w-5 h-5 rounded-full bg-black/60 flex items-center justify-center">
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="2.5"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                    </div>
                  )}
                </button>
              </div>

              {stealthRecording && (
                <div className="mt-4 flex items-center gap-2 px-4 py-2 rounded-full bg-red-50/60 dark:bg-red-900/20 border border-red-100 dark:border-red-800/30 w-fit mx-auto">
                  <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                  <span className="text-[11px] text-red-600 dark:text-red-400 font-medium">Recording chal rahi hai — File Manager mein save hogi</span>
                </div>
              )}

              {mode === 'guest' && (
                <div className="mt-4 px-4 py-3 rounded-2xl bg-orange-50 dark:bg-orange-900/15 border border-orange-200/50 dark:border-orange-800/20 text-center">
                  <p className="text-xs text-orange-700 dark:text-orange-400 font-medium">
                    Guest Mode — {maxGuestActions - actionsCount} actions baaki hain
                  </p>
                </div>
              )}
            </div>
          )}
        </>

        <div className="space-y-3 relative z-10">
          <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 px-1 text-left">Be Safe</h3>
          {secondaryFeatures.map((feature, idx) => (
            <button
              key={feature.titleKey}
              data-testid={`button-safety-${feature.titleKey}`}
              onClick={feature.action}
              className="w-full flex items-center gap-4 p-4 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] dark:active:dark:active:active:scale-[0.99] transition-all border border-white/40 dark:border-white/5 text-[20px]"
            >
              <div className={`p-3 rounded-xl ${feature.bg} flex-shrink-0`}>
                <feature.icon className={`w-6 h-6 ${feature.color}`} />
              </div>
              <div className="text-left flex-1">
                <h4 className="font-bold text-sm text-[#1A2B47] dark:text-gray-100">{t('safety', feature.titleKey)}</h4>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{t('safety', feature.descKey)}</p>
              </div>
              <ChevronRight size={16} className="text-gray-300 dark:text-gray-600 shrink-0" />
            </button>
          ))}
        </div>
      </div>
      <>
        {showVoiceRecorder && (
          <div
            className="fixed inset-0 z-[60] flex flex-col"
            style={{ background: '#0A0A12' }}
          >
            <div className="shrink-0 px-4 pt-4 pb-3 flex items-center justify-between">
              <button
                onClick={() => {
                  if (stealthRecording) {
                    stopStealthRecording();
                    setStealthFakeScreen(false);
                    if (recordingTimerRef.current) { clearInterval(recordingTimerRef.current); recordingTimerRef.current = null; }
                    setRecordingTimer(0);
                  }
                  setShowVoiceRecorder(false);
                }}
                className="w-10 h-10 rounded-full flex items-center justify-center active:scale-90 transition-transform"
                style={{ background: 'rgba(255,255,255,0.08)' }}
                data-testid="button-close-voice-recorder"
              >
                <ArrowLeft size={20} className="text-white" />
              </button>
              <h1 className="text-base font-bold text-white" style={{ fontFamily: 'sans-serif' }}>
                Voice Recorder
              </h1>
              <div className="w-10 h-10 rounded-full flex items-center justify-center"
                   style={{ background: 'rgba(139,92,246,0.15)' }}>
                <Shield size={18} className="text-purple-400" />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              <div className="flex flex-col items-center pt-8 pb-6 px-6">
                <div
                  className={`relative mb-3 transition-transform duration-200 ${stealthRecording ? 'scale-[1.02]' : ''}`}
                >
                  {stealthRecording && (
                    <>
                      <div
                        className="absolute inset-0 rounded-full"
                        style={{ border: '2px solid rgba(239,68,68,0.3)' }}
                      />
                      <div
                        className="absolute inset-0 rounded-full"
                        style={{ border: '2px solid rgba(239,68,68,0.2)' }}
                      />
                    </>
                  )}
                  <div
                    className="w-36 h-36 rounded-full flex items-center justify-center"
                    style={{
                      background: stealthRecording
                        ? 'rgba(239,68,68,0.12)'
                        : 'rgba(139,92,246,0.09)',
                      border: stealthRecording ? '2px solid rgba(239,68,68,0.4)' : '2px solid rgba(139,92,246,0.2)',
                    }}
                  >
                    {stealthRecording ? (
                      <div>
                        <MicOff size={48} className="text-red-400" />
                      </div>
                    ) : (
                      <Mic size={48} className="text-purple-400" />
                    )}
                  </div>
                </div>

                {stealthRecording && (
                  <div
                    className="flex items-center gap-3 mb-2"
                  >
                    <span className="w-2.5 h-2.5 bg-red-500 rounded-full animate-pulse" />
                    <span className="text-2xl font-mono text-white font-bold tracking-widest">
                      {String(Math.floor(recordingTimer / 60)).padStart(2, '0')}:{String(recordingTimer % 60).padStart(2, '0')}
                    </span>
                  </div>
                )}

                <h2 className="text-lg font-bold text-white mt-2 mb-1" style={{ fontFamily: 'sans-serif' }}>
                  {stealthRecording ? 'Recording Chal Rahi Hai...' : 'Stealth Voice Recorder'}
                </h2>
                <p className="text-xs text-gray-400 text-center max-w-[260px] mb-6">
                  {stealthRecording
                    ? 'Phone normal rakhein. Kisi ko pata nahi chalega.'
                    : 'Chupke se record karein — File Manager mein GPS ke saath save hoga'}
                </p>

                <button
                  onClick={async () => {
                    if (mode === 'guest') {
                      const allowed = await incrementAction();
                      if (!allowed) { setShowLoginWall(true); setShowVoiceRecorder(false); return; }
                    }
                    triggerHaptic();
                    if (stealthRecording) {
                      stopStealthRecording();
                      setStealthFakeScreen(false);
                      if (recordingTimerRef.current) { clearInterval(recordingTimerRef.current); recordingTimerRef.current = null; }
                      setRecordingTimer(0);
                    } else {
                      setRecordingTimer(0);
                      await startStealthRecording();
                      recordingTimerRef.current = setInterval(() => setRecordingTimer(t => t + 1), 1000);
                    }
                  }}
                  className="w-20 h-20 rounded-full flex items-center justify-center transition-all"
                  style={{
                    background: stealthRecording
                      ? '#EF4444'
                      : '#8B5CF6',
                  }}
                  data-testid="button-recorder-toggle"
                >
                  {stealthRecording ? (
                    <div className="w-7 h-7 rounded-md bg-white" />
                  ) : (
                    <Mic size={32} className="text-white" />
                  )}
                </button>
                <p className="text-[11px] text-gray-500 mt-3 font-medium">
                  {stealthRecording ? 'Rokne ke liye tapein' : 'Record shuru karein'}
                </p>

                <div className="flex items-center gap-2 mt-5 px-4 py-2.5 rounded-full"
                     style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)' }}>
                  <Shield size={13} className="text-emerald-400" />
                  <span className="text-[10px] text-emerald-400 font-medium">AES-256 Encrypted  •  GPS Tagged</span>
                </div>
              </div>

              <div className="px-4 pb-6">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-white">Saved Recordings</h3>
                  <span className="text-[10px] text-gray-500 font-medium">
                    {fileManager.audios.length} file(s)
                  </span>
                </div>

                {fileManager.audios.length === 0 ? (
                  <div className="py-10 rounded-2xl flex flex-col items-center"
                       style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                    <div className="w-16 h-16 rounded-full flex items-center justify-center mb-3"
                         style={{ background: 'rgba(139,92,246,0.1)' }}>
                      <Mic size={28} className="text-purple-400/50" />
                    </div>
                    <p className="text-sm text-gray-500 font-medium">Koi recording nahi hai</p>
                    <p className="text-[11px] text-gray-600 mt-1">Record karein — yahan dikhega</p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {fileManager.audios.map((file, idx) => (
                      <div
                        key={file.id}
                        className="p-3.5 rounded-2xl"
                        style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}
                      >
                        <div className="flex items-center gap-3 mb-2.5">
                          <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                               style={{ background: 'rgba(139,92,246,0.15)' }}>
                            <Mic size={18} className="text-purple-400" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className="text-sm font-bold text-white truncate">
                              Recording #{fileManager.audios.length - idx}
                            </h4>
                            <div className="flex items-center gap-2 mt-0.5">
                              <Clock size={10} className="text-gray-500" />
                              <span className="text-[10px] text-gray-500">
                                {new Date(file.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                              </span>
                            </div>
                          </div>
                        </div>

                        {file.objectUrl && (
                          <audio controls src={file.objectUrl} className="w-full h-9 rounded-lg" style={{ filter: 'invert(1) hue-rotate(180deg)' }} />
                        )}

                        <div className="flex items-center gap-3 mt-2.5">
                          {file.latitude && (
                            <div className="flex items-center gap-1">
                              <MapPin size={10} className="text-emerald-400" />
                              <span className="text-[9px] text-emerald-400/70">{file.latitude.toFixed(4)}, {file.longitude?.toFixed(4)}</span>
                            </div>
                          )}
                          <div className="flex-1" />
                          <button
                            onClick={() => fileManager.deleteFiles([file.id])}
                            className="px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all active:scale-95"
                            style={{ background: 'rgba(239,68,68,0.1)', color: '#F87171', border: '1px solid rgba(239,68,68,0.2)' }}
                            data-testid={`button-del-rec-${file.id}`}
                          >
                            <Trash2 size={10} className="inline mr-1" />Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  onClick={() => { setShowVoiceRecorder(false); setView('gallery'); }}
                  className="w-full mt-4 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.97] transition-all"
                  style={{ background: 'rgba(255,255,255,0.06)', color: '#C5A059', border: '1px solid rgba(212,175,55,0.2)' }}
                  data-testid="button-open-vault-from-recorder"
                >
                  <FolderOpen size={16} />
                  File Manager Kholein
                </button>
              </div>
            </div>
          </div>
        )}
      </>

      <LoginWall open={showLoginWall} onOpenChange={setShowLoginWall} />
    </Layout>
  );
}

function SituationSolver() {
  const [, navigate] = useLocation();
  const { user, guestToken, setAiLimitReached, setAiUsage } = useAppStore();
  const [situation, setSituation] = useState("");
  const [loading, setLoading] = useState(false);
  const [solution, setSolution] = useState<{
    adhikar: string;
    action: string;
    section: string;
    summary: string;
  } | null>(null);

  const handleSolve = async () => {
    if (!situation.trim() || loading) return;
    setLoading(true);
    setSolution(null);

    try {
      const bodyData: Record<string, unknown> = { situation: situation.trim() };
      if (user?.id) bodyData.userId = user.id;
      if (guestToken) bodyData.guestToken = guestToken;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (user?.id) headers['X-User-Id'] = user.id;
      if (guestToken) headers['X-Guest-Token'] = guestToken;
      const res = await fetch("/api/ai/situation-solver", {
        method: "POST",
        headers,
        body: JSON.stringify(bodyData),
        credentials: "include",
      });
      if (res.status === 429) {
        const errData = await res.json().catch(() => ({}));
        const aiUsage = errData.aiUsage || {};
        setAiUsage(aiUsage.remaining ?? 0, aiUsage.limit ?? 0);
        setAiLimitReached(true);
        setLoading(false);
        return;
      }
      const data = await res.json();
      if (data.success && data.solution) {
        setSolution(data.solution);
      }
    } catch {
      setSolution({
        adhikar: "Kuch technical problem aa gayi. Kripya dobara try karein.",
        action: "Page refresh karein aur dobara try karein.",
        section: "N/A",
        summary: "Error",
      });
    }
    setLoading(false);
  };

  return (
    <div className="mt-6">
      <div className="p-4 rounded-2xl bg-orange-50 dark:bg-orange-900/15 dark:border border-[#C5A059]/20/50 dark:border-orange-800/30">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-8 h-8 rounded-full bg-[#C5A059] flex items-center justify-center">
            <Scale size={16} className="text-white" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-[#1A2B47] dark:text-gray-100">Apni Situation Batayein</h3>
            <p className="text-[10px] text-gray-500 dark:text-gray-400">AI aapke adhikaar batayega</p>
          </div>
        </div>

        <div className="flex gap-2">
          <textarea
            data-testid="input-situation"
            value={situation}
            onChange={(e) => setSituation(e.target.value)}
            placeholder="Jaise: Police ne bina warrant ke ghar mein ghus ke phone check kiya..."
            className="flex-1 h-20 px-3 py-2 rounded-xl bg-white/80 dark:bg-[#0f1219]/80 dark:border border-white/60 dark:border-white/5 text-sm text-[#1A2B47] dark:text-gray-200 placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-orange-300 resize-none"
            disabled={loading}
          />
        </div>

        <button
          data-testid="button-solve-situation"
          onClick={handleSolve}
          disabled={!situation.trim() || loading}
          className="mt-3 w-full py-3 rounded-xl bg-[#1A2B47] dark:bg-[#C5A059] text-white font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-50"
        >
          {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={14} />}
          {loading ? "Analyzing..." : "Mera Adhikaar Batao"}
        </button>
      </div>

      <>
        {solution && (
          <div
            className="mt-4 space-y-3"
          >
            <div className="text-center mb-2">
              <span className="inline-block px-3 py-1 rounded-full bg-navy-100 dark:bg-[#1A2B47]/30 text-[#1A2B47] dark:text-gray-200 text-xs font-bold">
                {solution.summary}
              </span>
            </div>

            {[
              { label: "Aapka Adhikaar", emoji: "⚖️", content: solution.adhikar, bg: "bg-blue-50 dark:bg-blue-900/20", border: "border-blue-100 dark:border-blue-800/30" },
              { label: "Abhi Yeh Karein", emoji: "👉", content: solution.action, bg: "bg-green-50 dark:bg-green-900/20", border: "border-green-100 dark:border-green-800/30" },
              { label: "Kanooni Dhara", emoji: "📜", content: solution.section, bg: "bg-orange-50 dark:bg-orange-900/20", border: "border-[#C5A059]/20 dark:border-orange-800/30" },
            ].map((card, i) => (
              <div
                key={card.label}
                className={`p-4 rounded-2xl ${card.bg} ${card.border} border dark:`}
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-lg">{card.emoji}</span>
                  <span className="text-xs font-bold text-[#1A2B47] dark:text-gray-200 uppercase tracking-wide">{card.label}</span>
                </div>
                <p className="text-sm text-[#1A2B47] dark:text-gray-300 leading-relaxed">{card.content}</p>
              </div>
            ))}

            <button
              data-testid="button-contact-advocate"
              onClick={() => navigate("/chat")}
              className="w-full mt-3 py-3 rounded-xl bg-[#1A2B47] text-white font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
            >
              <Phone size={14} />
              Is Vakeel se Baat Karein
            </button>

            <p className="text-[10px] text-gray-400 text-center mt-2">
              ⚠️ Yeh AI-powered jankari hai, final salah ke liye vakeel se milein
            </p>
          </div>
        )}
      </>
    </div>
  );
}
