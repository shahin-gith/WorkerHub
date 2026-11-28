import React, { useState, useMemo } from 'react';
import {
  PhoneCall,
  Copy,
  Check,
  ExternalLink,
  ShieldAlert,
  MapPin,
  LifeBuoy,
  AlertOctagon,
  Search,
  BookOpen,
  Plus,
  ThumbsUp,
  Trash2,
  X,
  Building2,
} from 'lucide-react';
import { VERIFIED_RESOURCES } from '../../services/verifiedResources';
import { OFFLINE_HELP_GUIDES, SG_WORKER_FACILITIES } from '../../services/sgWorkerInfoData';
import { HelpArticle, Language, WorkerFacility } from '../../types';
import { getTranslation } from '../../services/i18n';
import { copyToClipboard } from '../../utils/clipboard';

interface WorkerHelpViewProps {
  language: Language;
  articles: HelpArticle[];
  onPostArticle: (article: {
    title: string;
    category: HelpArticle['category'];
    summary: string;
    content: string;
    language: Language;
    sourceUrl?: string;
  }) => void;
  onLikeArticle: (id: string) => void;
  onDeleteArticle: (id: string) => void;
}

const FACILITY_CATEGORY_LABELS: Record<WorkerFacility['category'], string> = {
  recreation_centre: 'MOM Recreation Centre',
  sports_library: 'ActiveSG & Libraries',
  clinic_welfare: 'Subsidized Clinics & Care',
  digital_remit: 'Official Apps & Banking',
};

export const WorkerHelpView: React.FC<WorkerHelpViewProps> = ({
  language,
  articles,
  onPostArticle,
  onLikeArticle,
  onDeleteArticle,
}) => {
  const t = getTranslation(language);

  const [sectionTab, setSectionTab] = useState<'all' | 'facilities' | 'articles' | 'helplines'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [facilityQuery, setFacilityQuery] = useState('');
  const [facilityCat, setFacilityCat] = useState<'all' | WorkerFacility['category']>('all');
  const [articleQuery, setArticleQuery] = useState('');
  const [articleCatFilter, setArticleCatFilter] = useState<string>('all');

  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [articleNotice, setArticleNotice] = useState<string | null>(null);
  const [expandedArticleId, setExpandedArticleId] = useState<string | null>(null);
  const [postForm, setPostForm] = useState<{
    title: string;
    category: HelpArticle['category'];
    summary: string;
    content: string;
    sourceUrl: string;
  }>({
    title: '',
    category: 'general',
    summary: '',
    content: '',
    sourceUrl: '',
  });

  const handleCopy = async (id: string, text: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const handleCreateArticle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!postForm.title.trim() || !postForm.content.trim()) return;

    onPostArticle({
      title: postForm.title.trim(),
      category: postForm.category,
      summary: postForm.summary.trim() || postForm.content.trim().substring(0, 140),
      content: postForm.content.trim(),
      language,
      sourceUrl: postForm.sourceUrl.trim() || undefined,
    });

    setIsPostModalOpen(false);
    setPostForm({ title: '', category: 'general', summary: '', content: '', sourceUrl: '' });
    setArticleNotice('Your note was saved to your browser storage.');
  };

  const filteredFacilities = useMemo(() => {
    const q = facilityQuery.trim().toLowerCase();
    return SG_WORKER_FACILITIES.filter((f) => {
      if (facilityCat !== 'all' && f.category !== facilityCat) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.region.toLowerCase().includes(q) ||
        f.amenities.toLowerCase().includes(q) ||
        f.addressOrAccess.toLowerCase().includes(q)
      );
    });
  }, [facilityQuery, facilityCat]);

  const filteredResources = VERIFIED_RESOURCES.filter((res) => {
    const matchesCat = selectedCat === 'all' || res.category === selectedCat;
    const matchesSearch =
      res.titleEn.toLowerCase().includes(searchQuery.toLowerCase()) ||
      res.titleBn.toLowerCase().includes(searchQuery.toLowerCase()) ||
      res.descEn.toLowerCase().includes(searchQuery.toLowerCase()) ||
      res.descBn.toLowerCase().includes(searchQuery.toLowerCase()) ||
      res.phoneDisplay.includes(searchQuery);
    return matchesCat && matchesSearch;
  });

  const allArticles = useMemo(() => {
    const combined = [...articles, ...OFFLINE_HELP_GUIDES];
    const q = articleQuery.trim().toLowerCase();
    return combined.filter((art) => {
      const catOk = articleCatFilter === 'all' || art.category === articleCatFilter;
      if (!catOk) return false;
      if (!q) return true;
      return (
        art.title.toLowerCase().includes(q) ||
        art.summary.toLowerCase().includes(q) ||
        art.content.toLowerCase().includes(q) ||
        art.category.toLowerCase().includes(q)
      );
    });
  }, [articles, articleQuery, articleCatFilter]);

  return (
    <div className="space-y-6 pb-24 max-w-6xl mx-auto px-4 sm:px-6 pt-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <LifeBuoy className="w-6 h-6 text-amber-500 shrink-0" />
            <span>{t.helpTitle}</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {t.helpSubtitle}
          </p>
        </div>

        <button
          onClick={() => setIsPostModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 transition-colors self-start sm:self-auto whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add Personal Guide</span>
        </button>
      </div>

      {/* Section Switcher */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { id: 'all', label: 'All Help & Facilities' },
          { id: 'facilities', label: `Facilities & RCs (${SG_WORKER_FACILITIES.length})` },
          { id: 'articles', label: `Rights & Guides (${allArticles.length})` },
          { id: 'helplines', label: `Emergency & Helplines (${VERIFIED_RESOURCES.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSectionTab(tab.id as typeof sectionTab)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
              sectionTab === tab.id
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {articleNotice && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
          <span>{articleNotice}</span>
          <button onClick={() => setArticleNotice(null)} className="text-xs font-bold shrink-0">
            {t.close}
          </button>
        </div>
      )}

      {/* Independence Notice */}
      <div className="p-4 rounded-2xl bg-amber-500/10 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-900/60 text-xs text-amber-950 dark:text-amber-200 flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold block mb-0.5">Community Independence Notice</span>
          {t.officialDisclaimer}
        </div>
      </div>

      {/* RECREATION CENTRES & WORKER FACILITIES */}
      {(sectionTab === 'all' || sectionTab === 'facilities') && (
        <section className="space-y-4">
          <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Building2 className="w-4 h-4 text-amber-500" />
                <span>MOM Recreation Centres, Sports Halls, Clinics & Banking</span>
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {filteredFacilities.length} facilities
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search Tuas, Penjuru, Kranji, Kaki Bukit, ActiveSG, HealthServe..."
                  value={facilityQuery}
                  onChange={(e) => setFacilityQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <select
                value={facilityCat}
                onChange={(e) => setFacilityCat(e.target.value as typeof facilityCat)}
                className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                <option value="all">All Facility Types</option>
                <option value="recreation_centre">MOM Recreation Centres</option>
                <option value="sports_library">ActiveSG & Libraries</option>
                <option value="clinic_welfare">Clinics & Counseling</option>
                <option value="digital_remit">Apps & Banking</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredFacilities.map((fac) => (
              <div
                key={fac.id}
                className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-amber-700 dark:text-amber-400">
                      {FACILITY_CATEGORY_LABELS[fac.category]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{fac.region}</span>
                  </div>

                  <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                    {fac.name}
                  </h3>

                  <div className="flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span>{fac.addressOrAccess}</span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {fac.amenities}
                  </p>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
                    {fac.howToUse}
                  </p>
                </div>

                {fac.officialUrl && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                    <a
                      href={fac.officialUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:underline"
                    >
                      <span>Official Website</span>
                      <ExternalLink className="w-3.5 h-3.5 text-amber-500" />
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* WORKER RIGHTS & GUIDES */}
      {(sectionTab === 'all' || sectionTab === 'articles') && (
        <section className="space-y-4">
          <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Singapore Worker Rights, WICA & Safety Guides</span>
              </h2>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search topic (salary, WICA, passport, dormitory, remittance)..."
                  value={articleQuery}
                  onChange={(e) => setArticleQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <select
                value={articleCatFilter}
                onChange={(e) => setArticleCatFilter(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                <option value="all">All Topics</option>
                <option value="salary">Salary & OT</option>
                <option value="safety">Safety & WICA</option>
                <option value="housing">Dormitory & Housing</option>
                <option value="remittance">Remittance</option>
                <option value="medical">Medical</option>
                <option value="general">General / Permits</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {allArticles.map((art) => {
              const isCustom = !art.id.startsWith('guide-');
              const isExpanded = expandedArticleId === art.id;

              return (
                <div
                  key={art.id}
                  className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-amber-700 dark:text-amber-400 capitalize">
                        {art.category}
                      </span>
                      <span>{art.authorLabel}</span>
                    </div>

                    <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      {art.title}
                    </h3>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {isExpanded ? art.content : art.summary}
                    </p>

                    {art.content.length > art.summary.length && (
                      <button
                        type="button"
                        onClick={() => setExpandedArticleId(isExpanded ? null : art.id)}
                        className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline"
                      >
                        {isExpanded ? 'Show Less' : 'Read Full Guide'}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div>
                      {isCustom ? (
                        <button
                          type="button"
                          onClick={() => onLikeArticle(art.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition-colors ${
                            art.likedByMe
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <ThumbsUp className="w-3 h-3" />
                          <span>{art.likesCount || 0}</span>
                        </button>
                      ) : (
                        <span className="text-slate-400 text-[11px]">Verified Guide</span>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      {art.sourceUrl && (
                        <a
                          href={art.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200 font-semibold hover:underline"
                        >
                          <span>Official Reference</span>
                          <ExternalLink className="w-3 h-3 text-amber-500" />
                        </a>
                      )}
                      {isCustom && art.isOwner && (
                        <button
                          type="button"
                          onClick={() => onDeleteArticle(art.id)}
                          className="text-red-500 hover:text-red-600 font-semibold flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* HELPLINES & EMERGENCY */}
      {(sectionTab === 'all' || sectionTab === 'helplines') && (
        <section className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-red-600 text-white p-5 rounded-2xl flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-red-100 text-xs font-bold">
                  <AlertOctagon className="w-4 h-4 shrink-0" />
                  <span>Medical & Fire Emergency</span>
                </div>
                <div className="text-2xl font-black mt-1 tabular-nums">SCDF 995</div>
                <div className="text-xs text-red-100 mt-0.5">
                  Worksite injuries, falls, life threats (24/7 Free)
                </div>
              </div>
              <a
                href="tel:995"
                className="px-4 py-2.5 rounded-xl bg-white text-red-700 font-extrabold text-xs shrink-0 hover:bg-red-50 transition-colors"
              >
                {t.callNow}
              </a>
            </div>

            <div className="bg-blue-600 text-white p-5 rounded-2xl flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-blue-100 text-xs font-bold">
                  <PhoneCall className="w-4 h-4 shrink-0" />
                  <span>Police Emergency</span>
                </div>
                <div className="text-2xl font-black mt-1 tabular-nums">Police 999</div>
                <div className="text-xs text-blue-100 mt-0.5">
                  Immediate danger, assaults, crimes (24/7 Free)
                </div>
              </div>
              <a
                href="tel:999"
                className="px-4 py-2.5 rounded-xl bg-white text-blue-700 font-extrabold text-xs shrink-0 hover:bg-blue-50 transition-colors"
              >
                {t.callNow}
              </a>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search helpline or service..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
              {[
                { id: 'all', label: 'All Services' },
                { id: 'mom', label: 'MOM Ministry' },
                { id: 'embassy', label: 'Bangladesh Embassy' },
                { id: 'ngo', label: 'MWC / TWC2 / HOME' },
                { id: 'medical', label: 'Health Clinics' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCat(cat.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                    selectedCat === cat.id
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredResources.map((res) => (
              <div
                key={res.id}
                className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                        {language === 'bn' ? res.titleBn : res.titleEn}
                      </h3>
                      {language === 'bn' && (
                        <div className="text-[11px] text-slate-500 font-medium">
                          {res.titleEn}
                        </div>
                      )}
                    </div>

                    {res.is24Hours && (
                      <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                        24/7
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-3">
                    {language === 'bn' ? res.descBn : res.descEn}
                  </p>

                  {res.address && (
                    <div className="flex items-start gap-1.5 text-[11px] text-slate-500 mb-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span>{res.address}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-slate-100 dark:border-slate-800 gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                      {res.phoneDisplay}
                    </span>
                    <button
                      onClick={() => handleCopy(res.id, res.phone)}
                      className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      title={t.copyNumber}
                    >
                      {copiedId === res.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    {res.website && (
                      <a
                        href={res.website}
                        target="_blank"
                        rel="noreferrer"
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                        title="Visit Official Website"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <a
                      href={`tel:${res.phone}`}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs transition-colors whitespace-nowrap"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      <span>{t.callNow}</span>
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Post Article Modal */}
      {isPostModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 my-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-amber-500" />
                Add Personal Guide or Note
              </h2>
              <button
                onClick={() => setIsPostModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateArticle} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dormitory clinic timing or site safety reminder"
                  value={postForm.title}
                  onChange={(e) => setPostForm({ ...postForm, title: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={postForm.category}
                    onChange={(e) =>
                      setPostForm({
                        ...postForm,
                        category: e.target.value as HelpArticle['category'],
                      })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="salary">Salary & OT</option>
                    <option value="safety">Safety & WICA</option>
                    <option value="medical">Medical & Clinics</option>
                    <option value="housing">Dormitory & Housing</option>
                    <option value="remittance">Remittance & Banking</option>
                    <option value="general">General Tip</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Reference Link (Optional)
                  </label>
                  <input
                    type="url"
                    placeholder="https://www.mom.gov.sg/..."
                    value={postForm.sourceUrl}
                    onChange={(e) => setPostForm({ ...postForm, sourceUrl: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Short Summary
                </label>
                <input
                  type="text"
                  placeholder="One-sentence summary"
                  value={postForm.summary}
                  onChange={(e) => setPostForm({ ...postForm, summary: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Details *
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="Write helpful steps or notes..."
                  value={postForm.content}
                  onChange={(e) => setPostForm({ ...postForm, content: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPostModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 transition-colors"
                >
                  Save Note
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
