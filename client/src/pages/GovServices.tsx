import React, { useState } from 'react';
import { 
  Landmark, Gavel, ShieldCheck, CreditCard, 
  Banknote, Car, HeartPulse, Globe, ExternalLink, ChevronLeft, X, ArrowLeft, RefreshCw, Loader2
} from 'lucide-react';
import { useLocation } from 'wouter';

const GovServices = () => {
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [browserUrl, setBrowserUrl] = useState<string | null>(null);
  const [browserTitle, setBrowserTitle] = useState('');
  const [iframeLoading, setIframeLoading] = useState(false);
  const [iframeError, setIframeError] = useState(false);
  const [, setLocation] = useLocation();

  const categories = [
    {
      id: 1, title: 'Revenue (Rajaswa)', icon: <Landmark />, 
      upLinks: [
        { name: 'UP Bhulekh (Khasra/Khatauni)', url: 'https://upbhulekh.gov.in' },
        { name: 'UP Bhunaksh', url: 'https://upbhunaksha.gov.in/home' },
        { name: 'IGRSUP (Registry/Stamp)', url: 'https://igrsup.gov.in' },
        { name: 'IGRSUP Deed Details', url: 'https://igrsup.gov.in/igrsup/newPropertySearchAction' },
        { name: 'Revenue Court (V वाद)', url: 'https://vaad.up.nic.in/Search_CaseAutoNo.aspx' },
      ],
      nationalLinks: [{ name: 'Digital India Land Records', url: 'https://dilrmp.gov.in' }]
    },
    {
      id: 2, title: 'Court & Legal', icon: <Gavel />, 
      upLinks: [
        { name: 'Allahabad High Court', url: 'https://www.allahabadhighcourt.in' },
        { name: 'UP District Courts', url: 'https://ecourts.gov.in/up/uttarpradesh' },
      ],
      nationalLinks: [
        { name: 'Supreme Court of India', url: 'https://sci.gov.in' },
        { name: 'National e-Courts Services', url: 'https://services.ecourts.gov.in' },
        { name: 'NCLT (Company Law)', url: 'https://nclt.gov.in' },
      ]
    },
    {
      id: 3, title: 'Police & Cyber', icon: <ShieldCheck />, 
      upLinks: [
        { name: 'UP Police (Citizen Services)', url: 'https://uppolice.gov.in' },
        { name: 'UP Cop (e-FIR/Verification)', url: 'https://upcop.gov.in' },
      ],
      nationalLinks: [
        { name: 'National Cyber Crime Portal', url: 'https://cybercrime.gov.in' },
        { name: 'National Police Search', url: 'https://digitalpolice.gov.in' },
      ]
    },
    {
      id: 4, title: 'Identity & Docs', icon: <CreditCard />, 
      upLinks: [
        { name: 'UP Ration Card List', url: 'https://fcs.up.gov.in' },
        { name: 'UP Family Register', url: 'https://edistrict.up.gov.in' },
      ],
      nationalLinks: [
        { name: 'Aadhaar Card (UIDAI)', url: 'https://uidai.gov.in' },
        { name: 'PAN Card Portal', url: 'https://onlineservices.nsdl.com' },
        { name: 'Voter Service Portal', url: 'https://voters.eci.gov.in' },
        { name: 'DigiLocker', url: 'https://www.digilocker.gov.in' },
      ]
    },
    {
      id: 5, title: 'Finance (Vitta)', icon: <Banknote />, 
      upLinks: [{ name: 'Koshvani (UP Treasury)', url: 'https://koshvani.up.nic.in' }],
      nationalLinks: [
        { name: 'Income Tax India', url: 'https://www.incometax.gov.in' },
        { name: 'GST Portal', url: 'https://www.gst.gov.in' },
        { name: 'EPFO (Provident Fund)', url: 'https://www.epfindia.gov.in' },
      ]
    },
    {
      id: 6, title: 'Transport', icon: <Car />, 
      upLinks: [{ name: 'UP Sarathi (License)', url: 'https://sarathi.parivahan.gov.in' }],
      nationalLinks: [
        { name: 'Parivahan Sewa (National)', url: 'https://parivahan.gov.in' },
        { name: 'Vahan (Vehicle Details)', url: 'https://vahan.parivahan.gov.in' },
      ]
    },
    {
      id: 7, title: 'Welfare & Health', icon: <HeartPulse />, 
      upLinks: [
        { name: 'UP Pension Portal', url: 'https://sspy-up.gov.in' },
        { name: 'Kanya Sumangala Yojna', url: 'https://mksy.up.gov.in' },
        { name: 'UP Scholarship', url: 'https://scholarship.up.gov.in' },
      ],
      nationalLinks: [
        { name: 'Ayushman Bharat (NHA)', url: 'https://nha.gov.in' },
        { name: 'PM Kisan Samman Nidhi', url: 'https://pmkisan.gov.in' },
      ]
    },
    {
      id: 8, title: 'Digital Services', icon: <Globe />, 
      upLinks: [{ name: 'e-District UP (Jan Sewa)', url: 'https://edistrict.up.gov.in' }],
      nationalLinks: [
        { name: 'National Portal of India', url: 'https://www.india.gov.in' },
        { name: 'UMANG Portal', url: 'https://web.umang.gov.in' },
      ]
    }
  ];

  const openInBrowser = (url: string, title: string) => {
    setBrowserUrl(url);
    setBrowserTitle(title);
    setIframeLoading(true);
    setIframeError(false);
  };

  const closeBrowser = () => {
    setBrowserUrl(null);
    setBrowserTitle('');
    setIframeLoading(false);
    setIframeError(false);
  };

  if (browserUrl) {
    return (
      <div
        className="fixed inset-0 z-[60] flex flex-col bg-[#121212] animate-slideUp"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#C5A059]/20 bg-[#0f1219]">
          <button
            onClick={closeBrowser}
            className="w-9 h-9 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center active:scale-95 transition-transform"
          >
            <X size={18} className="text-white" />
          </button>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-white truncate">{browserTitle}</p>
            <p className="text-[10px] text-gray-400 truncate">{browserUrl}</p>
          </div>
          <a
            href={browserUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 rounded-xl bg-[#C5A059] flex items-center gap-2 active:scale-95 transition-transform"
          >
            <ExternalLink size={14} className="text-[#121212]" />
            <span className="text-xs font-bold text-[#121212]">Open</span>
          </a>
        </div>

        {iframeLoading && !iframeError && (
          <div className="flex items-center justify-center gap-2 py-2 bg-[#1A2B47]">
            <Loader2 size={14} className="text-[#C5A059] animate-spin" />
            <span className="text-[11px] text-gray-400 font-medium">Loading...</span>
          </div>
        )}

        {iframeError ? (
          <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
            <div className="w-16 h-16 rounded-2xl bg-[#C5A059]/10 flex items-center justify-center mb-4">
              <Globe size={28} className="text-[#C5A059]" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Cannot Load Here</h3>
            <p className="text-sm text-gray-400 mb-6 max-w-xs">
              This website doesn't allow loading inside other apps. Tap below to open it directly.
            </p>
            <a
              href={browserUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-3 rounded-xl bg-[#C5A059] flex items-center gap-2 active:scale-95 transition-transform"
            >
              <ExternalLink size={16} className="text-[#121212]" />
              <span className="text-sm font-bold text-[#121212]">Open in Browser</span>
            </a>
            <button
              onClick={closeBrowser}
              className="mt-4 px-4 py-2 text-sm text-gray-400 font-medium active:scale-95"
            >
              Go Back
            </button>
          </div>
        ) : (
          <iframe
            src={browserUrl}
            className="flex-1 w-full bg-white"
            onLoad={() => setIframeLoading(false)}
            onError={() => { setIframeError(true); setIframeLoading(false); }}
            title={browserTitle}
          />
        )}

        {!iframeError && !iframeLoading && (
          <div className="px-4 py-2 bg-[#0f1219] border-t border-white/5 flex items-center justify-center">
            <p className="text-[10px] text-gray-500">
              Site not loading? Tap "Open" button above to view in browser
            </p>
          </div>
        )}
      </div>
    );
  }

  if (selectedCategory) {
    const category = categories.find(c => c.id === selectedCategory);
    if (!category) return null;
    return (
      <div className="min-h-screen bg-[#121212] text-white">
        <div className="sticky top-0 z-10 bg-[#121212] border-b border-white/5 px-4 py-3 flex items-center gap-3">
          <button 
            onClick={() => setSelectedCategory(null)}
            className="w-9 h-9 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center active:scale-95 transition-transform"
          >
            <ArrowLeft size={18} className="text-white" />
          </button>
          <h2 className="text-lg font-bold text-[#C5A059]">{category.title}</h2>
        </div>

        <div className="p-4 space-y-6">
          <section>
            <h3 className="text-xs font-semibold text-gray-400 mb-3 tracking-widest uppercase px-1">UP Special</h3>
            <div className="space-y-2">
              {category.upLinks.map((link, idx) => (
                <button 
                  key={idx}
                  onClick={() => openInBrowser(link.url, link.name)}
                  className="w-full flex justify-between items-center p-4 bg-[#1A2B47] border border-[#1A2B47] hover:border-[#C5A059] transition-all rounded-xl active:scale-[0.98] text-left"
                >
                  <span className="text-sm font-medium">{link.name}</span>
                  <ExternalLink size={16} className="text-[#C5A059] flex-shrink-0" />
                </button>
              ))}
            </div>
          </section>

          <section>
            <h3 className="text-xs font-semibold text-gray-400 mb-3 tracking-widest uppercase px-1">National / India</h3>
            <div className="space-y-2">
              {category.nationalLinks.map((link, idx) => (
                <button 
                  key={idx}
                  onClick={() => openInBrowser(link.url, link.name)}
                  className="w-full flex justify-between items-center p-4 bg-[#1A2B47] border border-[#1A2B47] hover:border-[#C5A059] transition-all rounded-xl active:scale-[0.98] text-left"
                >
                  <span className="text-sm font-medium">{link.name}</span>
                  <ExternalLink size={16} className="text-[#C5A059] flex-shrink-0" />
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#121212]">
      <div className="sticky top-0 z-10 bg-[#121212] border-b border-white/5 px-4 py-3 flex items-center gap-3">
        <button 
          onClick={() => setLocation('/')}
          className="w-9 h-9 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center active:scale-95 transition-transform"
        >
          <ArrowLeft size={18} className="text-white" />
        </button>
        <h1 className="text-lg font-bold text-[#C5A059]">Government Services</h1>
      </div>

      <div className="p-4 grid grid-cols-2 gap-3">
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategory(cat.id)}
            className="flex flex-col items-center justify-center p-6 bg-[#1A2B47] border border-transparent hover:border-[#C5A059] transition-all aspect-square text-center rounded-2xl active:scale-[0.97]"
          >
            <div className="text-[#C5A059] mb-3 scale-125">
              {cat.icon}
            </div>
            <span className="text-white text-sm font-medium">{cat.title}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default GovServices;
