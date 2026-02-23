import { Layout } from "@/components/Layout";
import { ArrowLeft, Newspaper, ExternalLink, Clock, Loader2, RefreshCw, X, Scale, BookOpen, Share2, TrendingUp } from "lucide-react";
import { useState, useEffect } from "react";
import { useLocation } from "wouter";

interface NewsArticle {
  title: string;
  link: string;
  source: string;
  publishedAt: string;
  summary: string;
  image: string | null;
}

const PLACEHOLDER_THUMBS = [
  "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=400&h=300&fit=crop&q=80",
  "https://images.unsplash.com/photo-1505664194779-8beaceb93744?w=400&h=300&fit=crop&q=80",
  "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?w=400&h=300&fit=crop&q=80",
  "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=400&h=300&fit=crop&q=80",
  "https://images.unsplash.com/photo-1436450412740-6b988f486c6b?w=400&h=300&fit=crop&q=80",
  "https://images.unsplash.com/photo-1479142506502-19b3a3b7ff33?w=400&h=300&fit=crop&q=80",
];

export default function News() {
  const [, setLocation] = useLocation();
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);
  const [imgErrors, setImgErrors] = useState<Set<number>>(new Set());

  const fetchNews = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/legal-news");
      const data = await res.json();
      if (data && data.articles) setArticles(data.articles);
    } catch (err) {
      console.error("News fetch error:", err);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchNews();
  }, []);

  const formatTime = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      if (diffMins < 1) return "अभी";
      if (diffMins < 60) return `${diffMins} मिनट पहले`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours} घंटे पहले`;
      const diffDays = Math.floor(diffHours / 24);
      if (diffDays === 1) return "कल";
      return `${diffDays} दिन पहले`;
    } catch {
      return "";
    }
  };

  const getThumb = (article: NewsArticle, idx: number) => {
    if (article.image && !imgErrors.has(idx)) return article.image;
    return PLACEHOLDER_THUMBS[idx % PLACEHOLDER_THUMBS.length];
  };

  const handleShare = async (article: NewsArticle, e: React.MouseEvent) => {
    e.stopPropagation();
    if (navigator.share) {
      try {
        await navigator.share({ title: article.title, url: article.link });
      } catch {}
    } else {
      navigator.clipboard?.writeText(article.link);
    }
  };

  return (
    <Layout>
      <div className="flex flex-col gap-5 py-2 pb-24">
        <div className="flex items-center gap-2 px-1">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1A2B47] dark:bg-[#C5A059]">
            <TrendingUp size={12} className="text-white" />
            <span className="text-[11px] font-bold text-white">Legal Only</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10">
            <BookOpen size={12} className="text-gray-500 dark:text-gray-400" />
            <span className="text-[11px] font-medium text-gray-600 dark:text-gray-400">{articles.length} Articles</span>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="w-16 h-16 rounded-2xl bg-[#C5A059]/10 flex items-center justify-center mb-4">
              <Loader2 size={28} className="text-[#C5A059] animate-spin" />
            </div>
            <p className="text-sm font-medium text-gray-500 dark:text-gray-400">खबरें लोड हो रही हैं...</p>
            <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-1">Legal news loading</p>
          </div>
        ) : articles.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="w-20 h-20 rounded-3xl bg-gray-100 dark:bg-[#1A2B47] flex items-center justify-center mb-4 border border-gray-200 dark:border-[#2A3F5F]">
              <Newspaper size={36} className="text-gray-300 dark:text-gray-600" />
            </div>
            <p className="text-sm font-medium text-[#1A2B47] dark:text-gray-300">कोई खबर उपलब्ध नहीं है</p>
            <p className="text-xs text-gray-400 mt-1">No news available right now</p>
            <button
              onClick={fetchNews}
              className="mt-4 px-5 py-2.5 bg-[#C5A059] text-white rounded-xl text-sm font-bold active:scale-95 transition-transform"
            >
              पुनः प्रयास करें
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {articles[0] && (
              <button
                onClick={() => setSelectedArticle(articles[0])}
                className="w-full bg-white dark:bg-[#1A2B47] border border-gray-200 dark:border-[#2A3F5F] rounded-2xl overflow-hidden text-left active:scale-[0.98] transition-transform"
              >
                <div className="relative w-full h-48 overflow-hidden bg-gray-100 dark:bg-[#0f1219]">
                  <img
                    src={getThumb(articles[0], 0)}
                    alt=""
                    className="w-full h-full object-cover"
                    onError={() => setImgErrors(prev => new Set(prev).add(0))}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-[10px] text-white font-bold bg-[#C5A059] px-2 py-0.5 rounded-full">
                        {articles[0].source}
                      </span>
                      <div className="flex items-center gap-1 text-white/70">
                        <Clock size={10} />
                        <span className="text-[10px]">{formatTime(articles[0].publishedAt)}</span>
                      </div>
                    </div>
                    <h3 className="text-base font-bold text-white leading-snug line-clamp-2">
                      {articles[0].title}
                    </h3>
                  </div>
                </div>
                {articles[0].summary && (
                  <div className="px-4 py-3 border-t border-gray-100 dark:border-[#2A3F5F]">
                    <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2 leading-relaxed">
                      {articles[0].summary}
                    </p>
                  </div>
                )}
              </button>
            )}

            {articles.slice(1).map((article, idx) => {
              const realIdx = idx + 1;
              return (
                <button
                  key={realIdx}
                  onClick={() => setSelectedArticle(article)}
                  className="w-full bg-white dark:bg-[#1A2B47] border border-gray-200 dark:border-[#2A3F5F] rounded-2xl overflow-hidden text-left active:scale-[0.98] transition-transform"
                >
                  <div className="flex gap-3 p-3">
                    <div className="flex-shrink-0 w-24 h-20 rounded-xl overflow-hidden bg-gray-100 dark:bg-[#0f1219]">
                      <img
                        src={getThumb(article, realIdx)}
                        alt=""
                        className="w-full h-full object-cover"
                        onError={() => setImgErrors(prev => new Set(prev).add(realIdx))}
                      />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                      <h3 className="text-[13px] font-bold text-[#1A2B47] dark:text-gray-100 leading-snug line-clamp-2">
                        {article.title}
                      </h3>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className="text-[10px] text-[#C5A059] font-bold bg-[#C5A059]/10 px-2 py-0.5 rounded-full truncate max-w-[100px]">
                          {article.source}
                        </span>
                        <div className="flex items-center gap-1 text-gray-400 dark:text-gray-500">
                          <Clock size={10} />
                          <span className="text-[10px]">{formatTime(article.publishedAt)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {selectedArticle && (
        <>
          <div
            className="fixed inset-0 bg-black/50 dark:bg-black/70 z-50 animate-fadeIn"
            onClick={() => setSelectedArticle(null)}
          />
          <div className="fixed inset-x-0 bottom-0 z-50 bg-white dark:bg-[#0f1219] border-t border-gray-200 dark:border-[#2A3F5F] rounded-t-3xl max-h-[85vh] flex flex-col animate-slideUp">
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full bg-gray-300 dark:bg-gray-600" />
            </div>

            <div className="flex-1 overflow-y-auto px-5 pb-8">
              {selectedArticle.image && (
                <div className="w-full h-48 rounded-2xl overflow-hidden mb-4 bg-gray-100 dark:bg-[#1A2B47]">
                  <img
                    src={selectedArticle.image}
                    alt=""
                    className="w-full h-full object-cover"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                  />
                </div>
              )}

              <div className="flex items-center gap-2 mb-3 flex-wrap">
                <span className="text-[11px] font-bold text-white bg-[#C5A059] px-2.5 py-1 rounded-full">
                  {selectedArticle.source}
                </span>
                <div className="flex items-center gap-1 text-gray-400">
                  <Clock size={12} />
                  <span className="text-[11px] font-medium">{formatTime(selectedArticle.publishedAt)}</span>
                </div>
              </div>

              <h2 className="text-lg font-bold text-[#1A2B47] dark:text-gray-100 leading-snug mb-4" style={{ fontFamily: 'Playfair Display, serif' }}>
                {selectedArticle.title}
              </h2>

              {selectedArticle.summary && (
                <div className="mb-5">
                  <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-2">Summary</p>
                  <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                    {selectedArticle.summary}
                  </p>
                </div>
              )}

              <div className="flex gap-3 mt-2">
                <a
                  href={selectedArticle.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl bg-[#1A2B47] dark:bg-[#C5A059] text-white font-bold text-sm active:scale-[0.98] transition-transform"
                >
                  <ExternalLink size={16} />
                  पूरी खबर पढ़ें
                </a>
                <button
                  onClick={(e) => handleShare(selectedArticle, e)}
                  className="w-12 h-12 rounded-xl bg-gray-100 dark:bg-[#1A2B47] border border-gray-200 dark:border-[#2A3F5F] flex items-center justify-center active:scale-95 transition-transform"
                >
                  <Share2 size={18} className="text-[#C5A059]" />
                </button>
                <button
                  onClick={() => setSelectedArticle(null)}
                  className="w-12 h-12 rounded-xl bg-gray-100 dark:bg-[#1A2B47] border border-gray-200 dark:border-[#2A3F5F] flex items-center justify-center active:scale-95 transition-transform"
                >
                  <X size={18} className="text-gray-500 dark:text-gray-400" />
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </Layout>
  );
}
