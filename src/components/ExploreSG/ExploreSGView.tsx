import React, { useMemo, useState } from 'react';
import { Compass, ExternalLink, MapPin, Search, Train, Clock } from 'lucide-react';
import { ExplorePlace, Language } from '../../types';
import { getTranslation } from '../../services/i18n';
import { SG_EXPLORE_PLACES } from '../../services/sgWorkerInfoData';

interface ExploreSGViewProps {
  language: Language;
}

const CATEGORY_LABELS: Record<ExplorePlace['category'], { en: string; bn: string }> = {
  parks: { en: 'Parks & Beaches', bn: 'পার্ক ও সমুদ্র সৈকত' },
  culture: { en: 'Culture & City', bn: 'সংস্কৃতি ও শহর' },
  food_shopping: { en: 'Budget Food & Shopping', bn: 'সাশ্রয়ী খাবার ও শপিং' },
  libraries: { en: 'Free Libraries', bn: 'ফ্রি লাইব্রেরি' },
};

export const ExploreSGView: React.FC<ExploreSGViewProps> = ({ language }) => {
  const t = getTranslation(language);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | ExplorePlace['category']>('all');

  const filteredPlaces = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SG_EXPLORE_PLACES.filter((place) => {
      if (category !== 'all' && place.category !== category) return false;
      if (!q) return true;
      return (
        place.name.toLowerCase().includes(q) ||
        place.nameBn.toLowerCase().includes(q) ||
        place.area.toLowerCase().includes(q) ||
        place.nearestMrt.toLowerCase().includes(q) ||
        place.highlights.toLowerCase().includes(q) ||
        place.facilities.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  return (
    <div className="space-y-6 pb-24 max-w-6xl mx-auto px-4 sm:px-6 pt-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <Compass className="w-6 h-6 text-amber-500 shrink-0" />
            <span>{t.exploreTitle}</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
            {t.exploreSubtitle}
          </p>
        </div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
          {filteredPlaces.length} of {SG_EXPLORE_PLACES.length} places
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              language === 'bn'
                ? 'জায়গা, MRT স্টেশন বা এলাকা খুঁজুন (যেমন Little India, Jurong, Beach)...'
                : 'Search place, MRT station, or area (e.g. Marina, Little India, Jurong, Beach)...'
            }
            className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              { id: 'all', label: language === 'bn' ? 'সব জায়গা' : 'All Spots' },
              { id: 'parks', label: CATEGORY_LABELS.parks[language] },
              { id: 'culture', label: CATEGORY_LABELS.culture[language] },
              { id: 'food_shopping', label: CATEGORY_LABELS.food_shopping[language] },
              { id: 'libraries', label: CATEGORY_LABELS.libraries[language] },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setCategory(item.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                category === item.id
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Places Grid */}
      {filteredPlaces.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-200 dark:border-slate-800 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            No places match your filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('all');
            }}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-500 text-slate-950"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPlaces.map((place) => (
            <article
              key={place.id}
              className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-4 hover:border-amber-400 dark:hover:border-amber-600 transition-colors"
            >
              <div className="space-y-2.5">
                {/* Clean zero-pill metadata line */}
                <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-amber-700 dark:text-amber-400">
                    {CATEGORY_LABELS[place.category][language]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{place.area}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-emerald-700 dark:text-emerald-400">
                    {place.cost}
                  </span>
                </div>

                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                    {language === 'bn' ? place.nameBn : place.name}
                  </h2>
                  {language === 'bn' && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {place.name}
                    </div>
                  )}
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {place.highlights}
                </p>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs">
                  <div className="flex items-start gap-2 text-slate-700 dark:text-slate-300">
                    <Train className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                    <span>{place.nearestMrt}</span>
                  </div>
                  <div className="flex items-start gap-2 text-slate-500 dark:text-slate-400">
                    <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span>{place.bestTime}</span>
                  </div>
                  <div className="flex items-start gap-2 text-slate-500 dark:text-slate-400">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span>{place.facilities}</span>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    place.name + ' Singapore'
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <span>Open in Maps</span>
                  <ExternalLink className="w-3.5 h-3.5 text-amber-500" />
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
