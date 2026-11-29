import React, { useState, useMemo } from 'react';
import {
  Calculator,
  HelpCircle,
  Plus,
  Trash2,
  Info,
  FileText,
  Clock,
  AlertTriangle,
  Check,
  BarChart3,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import {
  SalarySettings,
  ManualWorkSummary,
  MonthlySummary,
  Language,
  SalaryCalculationBasis,
  SectorPreset,
  HourlyRateMode,
  RestDayWorkRule,
  AllowanceDeductionItem,
} from '../../types';
import { getTranslation } from '../../services/i18n';
import { calculateMonthlySalary, STATUTORY_NOTICE } from '../../services/salaryEngine';

interface SalaryCalculatorViewProps {
  language: Language;
  salarySettings: SalarySettings;
  onUpdateSalarySettings: (settings: SalarySettings) => void;
  manualWorkSummary: ManualWorkSummary;
  onUpdateManualWorkSummary: (summary: ManualWorkSummary) => void;
}

const SECTOR_OPTIONS: Array<{ id: SectorPreset; label: string; capText: string }> = [
  { id: 'construction', label: 'Construction Sector', capText: 'Workman · Part IV cap $4,500' },
  { id: 'marine', label: 'Marine Shipyard Sector', capText: 'Workman · Part IV cap $4,500' },
  { id: 'general', label: 'General / Non-Workman', capText: 'Non-workman · Part IV cap $2,600' },
];

const ALLOWANCE_PRESETS: Array<{ id: string; label: string; labelBn: string }> = [
  { id: 'preset_al_house', label: 'House Allowance', labelBn: 'বাসা ভাতা (House)' },
  { id: 'preset_al_transport', label: 'Transport Allowance', labelBn: 'যাতায়াত ভাতা (Transport)' },
  { id: 'preset_al_ot', label: 'OT Allowance', labelBn: 'ওটি ভাতা (OT)' },
  { id: 'preset_al_phone', label: 'Phone Allowance', labelBn: 'ফোন ভাতা (Phone)' },
  { id: 'preset_al_extra', label: 'Extra Allowance', labelBn: 'অতিরিক্ত ভাতা (Extra)' },
  { id: 'preset_al_other_claim', label: 'Any Other Claim', labelBn: 'অন্যান্য ক্লেইম (Other Claim)' },
];

const DEDUCTION_PRESETS: Array<{ id: string; label: string; labelBn: string }> = [
  { id: 'preset_de_utilities', label: 'House Utilities', labelBn: 'বাসা / ইউটিলিটি (Utilities)' },
  { id: 'preset_de_medical', label: 'Medical', labelBn: 'মেডিকেল খরচ (Medical)' },
  { id: 'preset_de_borrow', label: 'Borrow / Advance', labelBn: 'ধার / অগ্রিম (Borrow)' },
];

interface ChartDatum {
  name: string;
  amount: number;
  color: string;
  shareLabel?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ChartDatum }>;
}

const SalaryChartTooltip: React.FC<CustomTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 shadow-lg text-xs">
      <div className="font-semibold text-slate-900 dark:text-white">{item.name}</div>
      <div className="font-bold tabular-nums text-slate-800 dark:text-slate-200 mt-0.5">
        ${item.amount.toFixed(2)} SGD
      </div>
      {item.shareLabel && (
        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
          {item.shareLabel}
        </div>
      )}
    </div>
  );
};

export const SalaryCalculatorView: React.FC<SalaryCalculatorViewProps> = ({
  language,
  salarySettings,
  onUpdateSalarySettings,
  manualWorkSummary,
  onUpdateManualWorkSummary,
}) => {
  const t = getTranslation(language);

  const [showFormulasModal, setShowFormulasModal] = useState(false);
  const [chartViewMode, setChartViewMode] = useState<'base_vs_ot' | 'all'>('base_vs_ot');

  const [newAllowanceName, setNewAllowanceName] = useState('');
  const [newAllowanceAmount, setNewAllowanceAmount] = useState('');

  const [newDeductionName, setNewDeductionName] = useState('');
  const [newDeductionAmount, setNewDeductionAmount] = useState('');

  const monthSummary = useMemo<MonthlySummary>(() => {
    const now = new Date();
    return {
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      workingDaysCount: manualWorkSummary.workingDaysCount,
      restDaysWorkedCount: manualWorkSummary.restDaysWorkedCount,
      publicHolidaysWorkedCount: manualWorkSummary.publicHolidaysWorkedCount,
      paidLeaveDaysCount: 0,
      unpaidLeaveDaysCount: manualWorkSummary.unpaidLeaveDaysCount,
      totalNormalHours: manualWorkSummary.totalNormalHours,
      totalOtHours: manualWorkSummary.totalOtHours,
      totalWorkingHours: manualWorkSummary.totalNormalHours + manualWorkSummary.totalOtHours,
    };
  }, [manualWorkSummary]);

  const breakdown = useMemo(() => {
    return calculateMonthlySalary(salarySettings, monthSummary);
  }, [salarySettings, monthSummary]);

  const baseAndOtTotal = breakdown.normalPayTotal + breakdown.otPayTotal;
  const baseSharePct =
    baseAndOtTotal > 0 ? Math.round((breakdown.normalPayTotal / baseAndOtTotal) * 100) : 0;
  const otSharePct = baseAndOtTotal > 0 ? Math.max(0, 100 - baseSharePct) : 0;

  const chartData = useMemo<ChartDatum[]>(() => {
    if (chartViewMode === 'base_vs_ot') {
      return [
        {
          name: language === 'bn' ? 'মূল বেতন (Base)' : 'Base Salary',
          amount: breakdown.normalPayTotal,
          color: '#f59e0b',
          shareLabel: `${baseSharePct}% of Base + OT`,
        },
        {
          name: language === 'bn' ? 'ওভারটাইম (OT)' : 'Overtime Pay',
          amount: breakdown.otPayTotal,
          color: '#10b981',
          shareLabel: `${otSharePct}% of Base + OT`,
        },
      ];
    }

    return [
      {
        name: language === 'bn' ? 'মূল বেতন' : 'Base Salary',
        amount: breakdown.normalPayTotal,
        color: '#f59e0b',
      },
      {
        name: language === 'bn' ? 'ওভারটাইম' : 'Overtime',
        amount: breakdown.otPayTotal,
        color: '#10b981',
      },
      {
        name: language === 'bn' ? 'রেস্ট / ছুটি' : 'Rest & PH',
        amount: breakdown.sundayRestPayTotal + breakdown.phPayTotal,
        color: '#0ea5e9',
      },
      {
        name: language === 'bn' ? 'ভাতা (Allowances)' : 'Allowances',
        amount: breakdown.allowancesTotal,
        color: '#8b5cf6',
      },
      {
        name: language === 'bn' ? 'কর্তন' : 'Deductions',
        amount: breakdown.deductionsTotal + breakdown.unpaidLeaveDeductionTotal,
        color: '#ef4444',
      },
    ];
  }, [chartViewMode, breakdown, language, baseSharePct, otSharePct]);

  const handleSectorChange = (sector: SectorPreset) => {
    onUpdateSalarySettings({
      ...salarySettings,
      sector,
    });
  };

  const handleBasisChange = (calculationBasis: SalaryCalculationBasis) => {
    onUpdateSalarySettings({
      ...salarySettings,
      calculationBasis,
    });
  };

  const handleRateModeChange = (hourlyRateMode: HourlyRateMode) => {
    onUpdateSalarySettings({
      ...salarySettings,
      hourlyRateMode,
      customHourlyBasicRate: salarySettings.customHourlyBasicRate ?? 2.5,
    });
  };

  const toggleAllowancePreset = (preset: { id: string; label: string; labelBn: string }) => {
    const current = salarySettings.allowancesList || [];
    const exists = current.some((a) => a.id === preset.id);
    if (exists) {
      onUpdateSalarySettings({
        ...salarySettings,
        allowancesList: current.filter((a) => a.id !== preset.id),
      });
    } else {
      const nextItem: AllowanceDeductionItem = {
        id: preset.id,
        name: preset.label,
        amount: 0,
      };
      onUpdateSalarySettings({
        ...salarySettings,
        allowancesList: [...current, nextItem],
      });
    }
  };

  const updateAllowanceItem = (id: string, patch: Partial<AllowanceDeductionItem>) => {
    onUpdateSalarySettings({
      ...salarySettings,
      allowancesList: (salarySettings.allowancesList || []).map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    });
  };

  const handleAddAllowance = () => {
    if (!newAllowanceName.trim() || !newAllowanceAmount) return;
    const item = {
      id: `al-${Date.now()}`,
      name: newAllowanceName.trim(),
      amount: Math.max(0, parseFloat(newAllowanceAmount) || 0),
    };
    onUpdateSalarySettings({
      ...salarySettings,
      allowancesList: [...(salarySettings.allowancesList || []), item],
    });
    setNewAllowanceName('');
    setNewAllowanceAmount('');
  };

  const handleRemoveAllowance = (id: string) => {
    onUpdateSalarySettings({
      ...salarySettings,
      allowancesList: (salarySettings.allowancesList || []).filter((a) => a.id !== id),
    });
  };

  const toggleDeductionPreset = (preset: { id: string; label: string; labelBn: string }) => {
    const current = salarySettings.deductionsList || [];
    const exists = current.some((d) => d.id === preset.id);
    if (exists) {
      onUpdateSalarySettings({
        ...salarySettings,
        deductionsList: current.filter((d) => d.id !== preset.id),
      });
    } else {
      const nextItem: AllowanceDeductionItem = {
        id: preset.id,
        name: preset.label,
        amount: 0,
      };
      onUpdateSalarySettings({
        ...salarySettings,
        deductionsList: [...current, nextItem],
      });
    }
  };

  const updateDeductionItem = (id: string, patch: Partial<AllowanceDeductionItem>) => {
    onUpdateSalarySettings({
      ...salarySettings,
      deductionsList: (salarySettings.deductionsList || []).map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    });
  };

  const handleAddDeduction = () => {
    if (!newDeductionName.trim() || !newDeductionAmount) return;
    const item = {
      id: `de-${Date.now()}`,
      name: newDeductionName.trim(),
      amount: Math.max(0, parseFloat(newDeductionAmount) || 0),
    };
    onUpdateSalarySettings({
      ...salarySettings,
      deductionsList: [...(salarySettings.deductionsList || []), item],
    });
    setNewDeductionName('');
    setNewDeductionAmount('');
  };

  const handleRemoveDeduction = (id: string) => {
    onUpdateSalarySettings({
      ...salarySettings,
      deductionsList: (salarySettings.deductionsList || []).filter((d) => d.id !== id),
    });
  };

  const showCustomHourlyInput =
    salarySettings.hourlyRateMode === 'custom_hourly' ||
    salarySettings.calculationBasis === 'hourly';

  return (
    <div className="space-y-5 pb-24 max-w-6xl mx-auto px-4 sm:px-6 pt-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <Calculator className="w-6 h-6 text-amber-500 shrink-0" />
            <span>{t.salaryTitle}</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {t.salarySubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowFormulasModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <HelpCircle className="w-4 h-4 text-amber-500" />
          <span>{t.stepByStepFormula}</span>
        </button>
      </div>

      {/* MOM Part IV Guidance Notice */}
      <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 flex items-start gap-3">
        <Info className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <span className="font-bold text-slate-900 dark:text-white block mb-0.5">
            Singapore Ministry of Manpower (MOM) Rules
          </span>
          {STATUTORY_NOTICE}
        </div>
      </div>

      {/* Work Hours & Days Input */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-500" />
            <span>Work Hours & Days Worked</span>
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {manualWorkSummary.totalNormalHours}h normal · {manualWorkSummary.totalOtHours}h OT
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Working Days
            </label>
            <input
              type="number"
              min="0"
              max="31"
              step="1"
              value={manualWorkSummary.workingDaysCount}
              onChange={(e) =>
                onUpdateManualWorkSummary({
                  ...manualWorkSummary,
                  workingDaysCount: Math.max(0, parseFloat(e.target.value) || 0),
                })
              }
              className="w-full px-3 py-2 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Normal Hours
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={manualWorkSummary.totalNormalHours}
              onChange={(e) =>
                onUpdateManualWorkSummary({
                  ...manualWorkSummary,
                  totalNormalHours: Math.max(0, parseFloat(e.target.value) || 0),
                })
              }
              className="w-full px-3 py-2 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-1">
              OT Hours
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={manualWorkSummary.totalOtHours}
              onChange={(e) =>
                onUpdateManualWorkSummary({
                  ...manualWorkSummary,
                  totalOtHours: Math.max(0, parseFloat(e.target.value) || 0),
                })
              }
              className="w-full px-3 py-2 text-xs font-bold rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 text-slate-900 dark:text-white tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Rest Days Worked
            </label>
            <input
              type="number"
              min="0"
              max="10"
              step="1"
              value={manualWorkSummary.restDaysWorkedCount}
              onChange={(e) =>
                onUpdateManualWorkSummary({
                  ...manualWorkSummary,
                  restDaysWorkedCount: Math.max(0, parseFloat(e.target.value) || 0),
                })
              }
              className="w-full px-3 py-2 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Public Holidays
            </label>
            <input
              type="number"
              min="0"
              max="11"
              step="1"
              value={manualWorkSummary.publicHolidaysWorkedCount}
              onChange={(e) =>
                onUpdateManualWorkSummary({
                  ...manualWorkSummary,
                  publicHolidaysWorkedCount: Math.max(0, parseFloat(e.target.value) || 0),
                })
              }
              className="w-full px-3 py-2 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Unpaid Leave Days
            </label>
            <input
              type="number"
              min="0"
              max="31"
              step="0.5"
              value={manualWorkSummary.unpaidLeaveDaysCount}
              onChange={(e) =>
                onUpdateManualWorkSummary({
                  ...manualWorkSummary,
                  unpaidLeaveDaysCount: Math.max(0, parseFloat(e.target.value) || 0),
                })
              }
              className="w-full px-3 py-2 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white tabular-nums"
            />
          </div>
        </div>

        {/* MOM 72-Hour OT Limit Warning */}
        {breakdown.exceedsMom72HrLimit && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <span>
              MOM Legal Limit Alert: Total overtime ({manualWorkSummary.totalOtHours} hrs) exceeds the standard MOM statutory limit of <strong>72 overtime hours per month</strong> (unless your employer holds a valid MOM exemption).
            </span>
          </div>
        )}
      </div>

      {/* Sector + Formula Mode + Salary Configuration */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-5">
        {/* Sector Preset Selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <label className="text-xs font-bold text-slate-900 dark:text-white">
              Industry Sector (Singapore MOM Part IV Rule)
            </label>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {SECTOR_OPTIONS.find((s) => s.id === (salarySettings.sector || 'construction'))?.capText}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {SECTOR_OPTIONS.map((sec) => {
              const active = (salarySettings.sector || 'construction') === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => handleSectorChange(sec.id)}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    active
                      ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-500 text-slate-900 dark:text-white'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="text-xs font-bold">{sec.label}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{sec.capText}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Formula Mode Switch: MOM Statutory vs Existing $2.50/hr */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-900 dark:text-white mb-1.5">
              {t.calculationBasis}
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              {(['monthly', 'daily', 'hourly'] as const).map((basis) => (
                <button
                  key={basis}
                  type="button"
                  onClick={() => handleBasisChange(basis)}
                  className={`py-2 px-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    salarySettings.calculationBasis === basis
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {basis === 'monthly'
                    ? t.basisMonthly
                    : basis === 'daily'
                      ? t.basisDaily
                      : t.basisHourly}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-900 dark:text-white mb-1.5">
              Hourly Basic Rate Formula
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => handleRateModeChange('mom_statutory')}
                className={`py-2 px-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  salarySettings.hourlyRateMode !== 'custom_hourly'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                MOM Formula (12×Basic÷2288)
              </button>
              <button
                type="button"
                onClick={() => handleRateModeChange('custom_hourly')}
                className={`py-2 px-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  salarySettings.hourlyRateMode === 'custom_hourly'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Existing Rate ($2.50 / hr)
              </button>
            </div>
          </div>
        </div>

        {/* Inputs Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {salarySettings.calculationBasis !== 'hourly' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {salarySettings.calculationBasis === 'monthly'
                  ? t.basicSalaryLabel
                  : 'Daily Basic Rate (SGD)'}
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400">$</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={salarySettings.basicSalary || ''}
                  onChange={(e) =>
                    onUpdateSalarySettings({
                      ...salarySettings,
                      basicSalary: parseFloat(e.target.value) || 0,
                    })
                  }
                  placeholder={
                    salarySettings.calculationBasis === 'monthly'
                      ? 'e.g. 650 or 1200'
                      : 'e.g. 32'
                  }
                  className="w-full pl-7 pr-3 py-2 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white tabular-nums"
                />
              </div>
              {salarySettings.calculationBasis === 'monthly' && (
                <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                  {[550, 650, 800, 1200, 2600].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        onUpdateSalarySettings({
                          ...salarySettings,
                          basicSalary: preset,
                        })
                      }
                      className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-amber-100 dark:hover:bg-amber-950/50 tabular-nums"
                    >
                      ${preset}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {showCustomHourlyInput && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Hourly Basic Rate (SGD / hr)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400">$</span>
                <input
                  type="number"
                  min="0"
                  step="0.05"
                  value={salarySettings.customHourlyBasicRate ?? 2.5}
                  onChange={(e) =>
                    onUpdateSalarySettings({
                      ...salarySettings,
                      customHourlyBasicRate: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full pl-7 pr-12 py-2 text-xs font-bold rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-slate-900 dark:text-white tabular-nums"
                />
                <span className="absolute right-3 top-2.5 text-xs text-slate-500">/ hr</span>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t.workingDaysPerWeek}
            </label>
            <select
              value={salarySettings.workingDaysPerWeek}
              onChange={(e) =>
                onUpdateSalarySettings({
                  ...salarySettings,
                  workingDaysPerWeek: parseFloat(e.target.value),
                })
              }
              className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            >
              <option value={6}>6 days / week</option>
              <option value={5.5}>5.5 days / week (Alt Sat)</option>
              <option value={5}>5 days / week (Mon - Fri)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t.normalHoursPerDay}
            </label>
            <select
              value={salarySettings.normalHoursPerDay}
              onChange={(e) =>
                onUpdateSalarySettings({
                  ...salarySettings,
                  normalHoursPerDay: parseFloat(e.target.value),
                })
              }
              className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            >
              <option value={8}>8 hours / day</option>
              <option value={8.8}>8.8 hours / day (5-day week)</option>
              <option value={9}>9 hours / day</option>
            </select>
          </div>
        </div>

        {/* MOM OT & Rest Day & Public Holiday Rules */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t.otMultiplierNormal}
            </label>
            <select
              value={salarySettings.otMultiplierNormal}
              onChange={(e) =>
                onUpdateSalarySettings({
                  ...salarySettings,
                  otMultiplierNormal: parseFloat(e.target.value),
                })
              }
              className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            >
              <option value={1.5}>1.5x (MOM Minimum OT Rate)</option>
              <option value={2.0}>2.0x (Double Time)</option>
              <option value={1.0}>1.0x (Flat / Custom)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t.otMultiplierSunday}
            </label>
            <select
              value={salarySettings.restDayWorkRule || 'employer_full'}
              onChange={(e) =>
                onUpdateSalarySettings({
                  ...salarySettings,
                  restDayWorkRule: e.target.value as RestDayWorkRule,
                })
              }
              className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            >
              <option value="employer_full">Employer Req (&gt;Half Day = 2x Daily)</option>
              <option value="employer_half">Employer Req (≤Half Day = 1x Daily)</option>
              <option value="worker_request">Worker Request (1x Daily Pay)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t.otMultiplierPH}
            </label>
            <select
              value={salarySettings.otMultiplierPublicHoliday}
              onChange={(e) =>
                onUpdateSalarySettings({
                  ...salarySettings,
                  otMultiplierPublicHoliday: parseFloat(e.target.value),
                })
              }
              className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            >
              <option value={1.0}>MOM Rule: +1 Extra Day Basic Pay</option>
              <option value={2.0}>2x Extra Daily Pay</option>
            </select>
          </div>
        </div>

        {/* Part IV Cap Alert */}
        {breakdown.exceedsPartIVCap && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-200">
            MOM Part IV Cap Applied: Statutory OT hourly rate is calculated using the ${breakdown.partIVSalaryCap.toLocaleString()} monthly cap ({salarySettings.sector === 'general' ? 'Non-Workman' : 'Workman'}).
          </div>
        )}

        {/* Active Formula Summary Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
          <div>
            <div className="text-slate-500 dark:text-slate-400">{t.hourlyRateDisplay}</div>
            <div className="text-base font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
              ${breakdown.hourlyRate.toFixed(2)} / hr
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {breakdown.hourlyRateFormula}
            </div>
          </div>

          <div>
            <div className="text-slate-500 dark:text-slate-400">
              Overtime Rate ({salarySettings.otMultiplierNormal}x)
            </div>
            <div className="text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
              ${(breakdown.hourlyRate * (salarySettings.otMultiplierNormal || 1.5)).toFixed(2)} / hr
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Hourly Basic × {salarySettings.otMultiplierNormal}
            </div>
          </div>

          <div>
            <div className="text-slate-500 dark:text-slate-400">{t.dailyRateDisplay}</div>
            <div className="text-base font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
              ${breakdown.dailyRate.toFixed(2)} / day
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Used for Rest Day, PH & Unpaid Leave
            </div>
          </div>
        </div>
      </div>

      {/* Optional Allowances & Deductions (Show only what user enables) */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {language === 'bn'
              ? 'ঐচ্ছিক ভাতা ও কর্তন (শুধু প্রয়োজনীয়গুলো সিলেক্ট করুন)'
              : 'Optional Allowances & Deductions (Select only what applies to you)'}
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            +${breakdown.allowancesTotal.toFixed(2)} {language === 'bn' ? 'ভাতা' : 'allowances'} · -${breakdown.deductionsTotal.toFixed(2)} {language === 'bn' ? 'কর্তন' : 'deductions'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Allowances Opt-In Card */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
            <div>
              <span className="text-xs font-bold text-slate-900 dark:text-white block">
                {t.allowancesSection}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {language === 'bn'
                  ? 'আপনি যে ভাতা পান শুধু সেটিতে ট্যাপ করুন — বাকিগুলো হিসাবের বাইরে থাকবে।'
                  : 'Tap only the allowances you receive so unused items stay hidden.'}
              </span>
            </div>

            {/* Opt-in Toggle Buttons */}
            <div className="flex flex-wrap gap-1.5">
              {ALLOWANCE_PRESETS.map((preset) => {
                const isSelected = (salarySettings.allowancesList || []).some(
                  (a) => a.id === preset.id
                );
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => toggleAllowancePreset(preset)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-emerald-500'
                    }`}
                  >
                    {isSelected ? <Check className="w-3 h-3 shrink-0" /> : <Plus className="w-3 h-3 shrink-0" />}
                    <span>{language === 'bn' ? preset.labelBn : preset.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Selected Allowances */}
            {(salarySettings.allowancesList || []).length > 0 && (
              <div className="space-y-2 pt-1">
                {(salarySettings.allowancesList || []).map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 gap-2"
                  >
                    <input
                      type="text"
                      value={a.name}
                      onChange={(e) => updateAllowanceItem(a.id, { name: e.target.value })}
                      aria-label="Allowance label"
                      className="flex-1 min-w-0 bg-transparent font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:underline"
                    />
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">+$</span>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        placeholder="0.00"
                        value={a.amount || ''}
                        onChange={(e) =>
                          updateAllowanceItem(a.id, {
                            amount: Math.max(0, parseFloat(e.target.value) || 0),
                          })
                        }
                        aria-label={`${a.name} amount`}
                        className="w-20 px-2 py-1 text-xs font-bold rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white tabular-nums text-right"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveAllowance(a.id)}
                        className="text-slate-400 hover:text-red-500 p-1"
                        title="Remove allowance"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Custom Allowance Input */}
            <div className="flex items-center gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-700/60">
              <input
                type="text"
                placeholder={language === 'bn' ? 'অন্য ভাতার নাম...' : 'Add custom allowance...'}
                value={newAllowanceName}
                onChange={(e) => setNewAllowanceName(e.target.value)}
                className="flex-1 min-w-0 px-2.5 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
              <input
                type="number"
                min="0"
                placeholder="Amt"
                value={newAllowanceAmount}
                onChange={(e) => setNewAllowanceAmount(e.target.value)}
                className="w-20 px-2 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white tabular-nums"
              />
              <button
                type="button"
                onClick={handleAddAllowance}
                className="p-2 rounded-lg bg-emerald-600 text-white shrink-0 hover:bg-emerald-700"
                title={t.addAllowance}
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Deductions Opt-In Card */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
            <div>
              <span className="text-xs font-bold text-slate-900 dark:text-white block">
                {t.deductionsSection}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {language === 'bn'
                  ? 'ইউটিলিটি, মেডিকেল বা ধার থাকলে শুধু সেটি সিলেক্ট করুন।'
                  : 'Tap only the deductions that apply (utilities, medical, borrow).'}
              </span>
            </div>

            {/* Opt-in Toggle Buttons */}
            <div className="flex flex-wrap gap-1.5">
              {DEDUCTION_PRESETS.map((preset) => {
                const isSelected = (salarySettings.deductionsList || []).some(
                  (d) => d.id === preset.id
                );
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => toggleDeductionPreset(preset)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-rose-600 border-rose-600 text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-rose-500'
                    }`}
                  >
                    {isSelected ? <Check className="w-3 h-3 shrink-0" /> : <Plus className="w-3 h-3 shrink-0" />}
                    <span>{language === 'bn' ? preset.labelBn : preset.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Selected Deductions */}
            {(salarySettings.deductionsList || []).length > 0 && (
              <div className="space-y-2 pt-1">
                {(salarySettings.deductionsList || []).map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 gap-2"
                  >
                    <input
                      type="text"
                      value={d.name}
                      onChange={(e) => updateDeductionItem(d.id, { name: e.target.value })}
                      aria-label="Deduction label"
                      className="flex-1 min-w-0 bg-transparent font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:underline"
                    />
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-rose-600 dark:text-rose-400 font-bold">-$</span>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        placeholder="0.00"
                        value={d.amount || ''}
                        onChange={(e) =>
                          updateDeductionItem(d.id, {
                            amount: Math.max(0, parseFloat(e.target.value) || 0),
                          })
                        }
                        aria-label={`${d.name} amount`}
                        className="w-20 px-2 py-1 text-xs font-bold rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white tabular-nums text-right"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveDeduction(d.id)}
                        className="text-slate-400 hover:text-red-500 p-1"
                        title="Remove deduction"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Custom Deduction Input */}
            <div className="flex items-center gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-700/60">
              <input
                type="text"
                placeholder={language === 'bn' ? 'অন্য কর্তনের নাম...' : 'Add custom deduction...'}
                value={newDeductionName}
                onChange={(e) => setNewDeductionName(e.target.value)}
                className="flex-1 min-w-0 px-2.5 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
              <input
                type="number"
                min="0"
                placeholder="Amt"
                value={newDeductionAmount}
                onChange={(e) => setNewDeductionAmount(e.target.value)}
                className="w-20 px-2 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white tabular-nums"
              />
              <button
                type="button"
                onClick={handleAddDeduction}
                className="p-2 rounded-lg bg-rose-600 text-white shrink-0 hover:bg-rose-700"
                title={t.addDeduction}
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Salary Breakdown + Recharts Visualization Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Recharts Base Salary vs Overtime Pay Visualization */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-amber-500 shrink-0" />
                <span>
                  {language === 'bn'
                    ? 'মূল বেতন বনাম ওভারটাইম চার্ট'
                    : 'Base Salary vs Overtime Pay'}
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {language === 'bn' ? 'মূল বেতন' : 'Base'}: ${breakdown.normalPayTotal.toFixed(2)} ·{' '}
                {language === 'bn' ? 'ওটি' : 'OT'}: ${breakdown.otPayTotal.toFixed(2)}
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setChartViewMode('base_vs_ot')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md whitespace-nowrap transition-colors ${
                  chartViewMode === 'base_vs_ot'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Base vs OT
              </button>
              <button
                type="button"
                onClick={() => setChartViewMode('all')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md whitespace-nowrap transition-colors ${
                  chartViewMode === 'all'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                All Items
              </button>
            </div>
          </div>

          {breakdown.normalPayTotal === 0 && breakdown.otPayTotal === 0 && chartViewMode === 'base_vs_ot' ? (
            <div className="h-64 flex flex-col items-center justify-center text-center px-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700">
              <BarChart3 className="w-7 h-7 text-slate-400 mb-2" />
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Enter your basic salary and work hours above to visualize Base Salary vs Overtime Pay.
              </p>
            </div>
          ) : (
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 12, right: 12, left: 0, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" strokeOpacity={0.22} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `$${v}`}
                    width={54}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(148, 163, 184, 0.1)' }}
                    content={<SalaryChartTooltip />}
                  />
                  <Bar dataKey="amount" radius={[8, 8, 0, 0]} maxBarSize={68}>
                    {chartData.map((entry, idx) => (
                      <Cell key={`cell-${idx}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Share Split Ratio Indicator */}
          <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs tabular-nums">
              <span className="font-semibold text-amber-600 dark:text-amber-400">
                {language === 'bn' ? 'মূল বেতন' : 'Base Salary'}: {baseSharePct}%
              </span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {language === 'bn' ? 'ওভারটাইম আয়' : 'Overtime Pay'}: {otSharePct}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 flex">
              <div
                className="bg-amber-500 transition-all duration-300"
                style={{ width: `${baseSharePct}%` }}
              />
              <div
                className="bg-emerald-500 transition-all duration-300"
                style={{ width: `${otSharePct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right: Salary Breakdown Summary Card */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {t.salaryBreakdown}
            </h2>
            <button
              type="button"
              onClick={() => setShowFormulasModal(true)}
              className="text-xs text-amber-600 dark:text-amber-400 font-semibold hover:underline"
            >
              View Step-by-Step Math
            </button>
          </div>

          {breakdown.deductionsExceed50Pct && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-800 dark:text-red-200">
              MOM Deduction Cap Alert: Authorized deductions exceed 50% of gross salary, which is generally restricted under the Singapore Employment Act.
            </div>
          )}

          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-400">1. {t.basicPay}</span>
              <span className="font-bold tabular-nums text-slate-900 dark:text-white shrink-0">
                ${breakdown.normalPayTotal.toFixed(2)}
              </span>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-400">2. Normal Working Hours</span>
              <span className="font-bold tabular-nums text-slate-700 dark:text-slate-300 shrink-0">
                {breakdown.normalHoursTotal.toFixed(1)} hrs
              </span>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-400">
                3. {t.otEarnings} ({breakdown.otHoursTotal.toFixed(1)} hrs × ${breakdown.hourlyRate.toFixed(2)} × {salarySettings.otMultiplierNormal}x)
              </span>
              <span className="font-bold tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                +${breakdown.otPayTotal.toFixed(2)}
              </span>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-400">
                4. {t.restDayEarnings} ({breakdown.sundayRestDaysTotal} days)
              </span>
              <span className="font-bold tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                +${breakdown.sundayRestPayTotal.toFixed(2)}
              </span>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-400">
                5. {t.phEarnings} ({breakdown.phDaysTotal} days)
              </span>
              <span className="font-bold tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                +${breakdown.phPayTotal.toFixed(2)}
              </span>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-400">
                6. {t.totalAllowances}
                {(salarySettings.allowancesList || []).length > 0 && (
                  <span className="text-slate-400 dark:text-slate-500">
                    {' '}
                    ({(salarySettings.allowancesList || []).map((a) => a.name).join(', ')})
                  </span>
                )}
              </span>
              <span className="font-bold tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                +${breakdown.allowancesTotal.toFixed(2)}
              </span>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-400">
                7. {t.totalDeductions}
                {(salarySettings.deductionsList || []).length > 0 && (
                  <span className="text-slate-400 dark:text-slate-500">
                    {' '}
                    ({(salarySettings.deductionsList || []).map((d) => d.name).join(', ')})
                  </span>
                )}
                {breakdown.unpaidLeaveDaysTotal > 0
                  ? ` (incl. ${breakdown.unpaidLeaveDaysTotal}d unpaid leave)`
                  : ''}
              </span>
              <span className="font-bold tabular-nums text-red-600 dark:text-red-400 shrink-0">
                -${(breakdown.deductionsTotal + breakdown.unpaidLeaveDeductionTotal).toFixed(2)}
              </span>
            </div>

            <div className="py-3 flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/40 px-3.5 rounded-xl mt-2 font-bold">
              <span className="text-slate-800 dark:text-slate-200">8. {t.estimatedGross}</span>
              <span className="tabular-nums text-slate-900 dark:text-white text-sm shrink-0">
                ${breakdown.estimatedGrossSalary.toFixed(2)} SGD
              </span>
            </div>

            <div className="py-4 flex items-center justify-between gap-3 bg-amber-500/15 dark:bg-amber-950/40 px-4 rounded-xl mt-2 font-bold border border-amber-300 dark:border-amber-900/60">
              <div>
                <span className="text-amber-950 dark:text-amber-200 text-sm block">
                  9. {t.estimatedTakeHome}
                </span>
                <span className="text-[11px] text-amber-800 dark:text-amber-400 font-normal">
                  After authorized deductions & unpaid absences
                </span>
              </div>
              <span className="tabular-nums text-slate-950 dark:text-amber-400 text-xl font-extrabold shrink-0">
                ${breakdown.estimatedTakeHomeSalary.toFixed(2)} SGD
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Formula Proof Modal */}
      {showFormulasModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-amber-500" />
                {t.stepByStepFormula}
              </h3>
              <button
                type="button"
                onClick={() => setShowFormulasModal(false)}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800"
              >
                {t.close}
              </button>
            </div>

            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
              {breakdown.formulaSteps.map((step, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs"
                >
                  <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white mb-1 gap-2">
                    <span>{step.label}</span>
                    <span className="tabular-nums text-amber-600 dark:text-amber-400 shrink-0">
                      ${Math.abs(step.amount).toFixed(2)}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-200 dark:border-slate-800 break-words">
                    {step.formula}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                    {step.explanation}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
              * Entitlements must be matched against your In-Principle Approval (IPA) and Key Employment Terms (KETs).
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
