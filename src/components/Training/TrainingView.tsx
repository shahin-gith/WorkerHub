import React, { useMemo, useState } from 'react';
import { GraduationCap, ExternalLink, Search, ArrowRight } from 'lucide-react';
import { Language, TrainingCourse } from '../../types';
import { getTranslation } from '../../services/i18n';
import { SG_TRAINING_COURSES } from '../../services/sgWorkerInfoData';

interface TrainingViewProps {
  language: Language;
}

const SECTOR_LABELS: Record<TrainingCourse['sector'], { en: string; bn: string }> = {
  construction: { en: 'Construction Safety & Skills', bn: 'কনস্ট্রাকশন সেফটি ও স্কিল' },
  marine: { en: 'Marine & Process', bn: 'মেরিন শিপইয়ার্ড ও প্রসেস' },
  upgrading: { en: 'BCA R1 Upgrading', bn: 'BCA R1 গ্রেড উন্নতি' },
  language_it: { en: 'Free English & IT', bn: 'ফ্রি ইংরেজি ও কম্পিউটার' },
};

export const TrainingView: React.FC<TrainingViewProps> = ({ language }) => {
  const t = getTranslation(language);
  const [query, setQuery] = useState('');
  const [sectorFilter, setSectorFilter] = useState<'all' | TrainingCourse['sector']>('all');

  const filteredCourses = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SG_TRAINING_COURSES.filter((c) => {
      if (sectorFilter !== 'all' && c.sector !== sectorFilter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.provider.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.benefits.toLowerCase().includes(q)
      );
    });
  }, [query, sectorFilter]);

  return (
    <div className="space-y-6 pb-24 max-w-6xl mx-auto px-4 sm:px-6 pt-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <GraduationCap className="w-6 h-6 text-amber-500 shrink-0" />
            <span>{t.trainingTitle}</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
            {t.trainingSubtitle}
          </p>
        </div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
          {filteredCourses.length} courses & pathways
        </div>
      </div>

      {/* Career Progression Overview */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="text-xs font-bold text-slate-900 dark:text-white">
          {language === 'bn'
            ? 'সিঙ্গাপুরে স্কিল ও বেতন বৃদ্ধির ধাপ (R2 → R1 পথ)'
            : 'Singapore Construction & Marine Career Progression (R2 Basic → R1 Higher-Skilled)'}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70">
            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <span>01. Mandatory Safety</span>
              <ArrowRight className="w-3.5 h-3.5 text-amber-500" />
            </div>
            <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
              Pass CSOC (Construction) or SSIC / MSOC (Marine Shipyard) before starting work. Recertify every 2 or 4 years.
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70">
            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <span>02. Basic & Multi-Skill (SEC-K)</span>
              <ArrowRight className="w-3.5 h-3.5 text-amber-500" />
            </div>
            <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
              Pass BCA SEC(K) or Multi-Skilling in Steel Fixer, Formwork, Electrical, Welding, or Rigging to lower levy & boost pay.
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70">
            <div className="font-bold text-slate-900 dark:text-white">
              03. CoreTrade R1 & Free English/IT
            </div>
            <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
              Upgrade to R1 Higher-Skilled Tradesman/Foreman and join free weekend English & IT classes via SDI Academy or MWC.
            </p>
          </div>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search CSOC, SSIC, CoreTrade, SEC(K), welding, English, computer..."
            className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              { id: 'all', label: language === 'bn' ? 'সব কোর্স' : 'All Programs' },
              { id: 'construction', label: SECTOR_LABELS.construction[language] },
              { id: 'marine', label: SECTOR_LABELS.marine[language] },
              { id: 'upgrading', label: SECTOR_LABELS.upgrading[language] },
              { id: 'language_it', label: SECTOR_LABELS.language_it[language] },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSectorFilter(tab.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                sectorFilter === tab.id
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Courses List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredCourses.map((course) => (
          <article
            key={course.id}
            className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-4 hover:border-amber-400 dark:hover:border-amber-600 transition-colors"
          >
            <div className="space-y-2.5">
              {/* Zero-pill metadata */}
              <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-amber-700 dark:text-amber-400">
                  {SECTOR_LABELS[course.sector][language]}
                </span>
                <span aria-hidden="true">·</span>
                <span>{course.validity}</span>
              </div>

              <h2 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                {course.title}
              </h2>

              <div className="text-xs text-slate-500 dark:text-slate-400">
                Provider: <span className="font-medium text-slate-700 dark:text-slate-300">{course.provider}</span>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {course.description}
              </p>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 text-xs">
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">Benefit: </span>
                  <span className="text-slate-600 dark:text-slate-300">{course.benefits}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">Access / Fee: </span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">{course.feeOrAccess}</span>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end">
              <a
                href={course.officialUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <span>Official Details</span>
                <ExternalLink className="w-3.5 h-3.5 text-amber-500" />
              </a>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
