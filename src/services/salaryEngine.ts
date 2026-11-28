import {
  SalaryBreakdown,
  SalarySettings,
  FormulaStep,
  MonthlySummary,
  SectorPreset,
} from '../types';

export const STATUTORY_NOTICE =
  'MOM Part IV Employment Act Notice: Statutory overtime, rest day, and public holiday pay rules apply to workmen (including Construction & Marine Shipyard workers) earning up to $4,500/month basic salary, and non-workmen earning up to $2,600/month. Monthly overtime is capped at 72 hours under MOM rules unless an exemption applies. Figures here are estimates—always verify against your Key Employment Terms (KETs), IPA, and itemised payslips.';

export function getPartIVCap(sector: SectorPreset): number {
  return sector === 'general' ? 2600 : 4500;
}

/**
 * Calculates Hourly Basic Rate of Pay and Daily Basic Rate of Pay
 * supporting both official MOM Employment Act Part IV formulas
 * and the existing/custom hourly rate mode ($2.50 / hr default).
 */
export function calculateHourlyRate(settings: SalarySettings): {
  hourlyRate: number;
  dailyRate: number;
  weeklyHours: number;
  partIVSalaryCap: number;
  cappedBasicForOt: number;
  exceedsPartIVCap: boolean;
  formulaDescription: string;
} {
  const daysPerWeek = Math.max(1, settings.workingDaysPerWeek || 6);
  const hoursPerDay = Math.max(1, settings.normalHoursPerDay || 8);
  const weeklyHours = Math.round(daysPerWeek * hoursPerDay * 10) / 10;
  const basic = Math.max(0, settings.basicSalary || 0);
  const sector: SectorPreset = settings.sector || 'construction';
  const partIVSalaryCap = getPartIVCap(sector);
  const exceedsPartIVCap =
    settings.calculationBasis === 'monthly' && basic > partIVSalaryCap;
  const cappedBasicForOt =
    settings.calculationBasis === 'monthly' ? Math.min(basic, partIVSalaryCap) : basic;

  const mode = settings.hourlyRateMode || 'mom_statutory';
  const customHourly = Math.max(0, settings.customHourlyBasicRate ?? 2.5);

  // Mode 1: Existing / Custom Hourly Rate (e.g. $2.50 / hr across all 3 sections)
  if (mode === 'custom_hourly') {
    const hourlyRate = Math.round(customHourly * 100) / 100;
    let dailyRate = Math.round(hourlyRate * hoursPerDay * 100) / 100;

    if (settings.calculationBasis === 'monthly' && basic > 0) {
      dailyRate = Math.round(((12 * basic) / (52 * daysPerWeek)) * 100) / 100;
    } else if (settings.calculationBasis === 'daily' && basic > 0) {
      dailyRate = Math.round(basic * 100) / 100;
    }

    return {
      hourlyRate,
      dailyRate,
      weeklyHours,
      partIVSalaryCap,
      cappedBasicForOt,
      exceedsPartIVCap,
      formulaDescription: `Existing / Custom Hourly Basic Rate: $${hourlyRate.toFixed(2)} / hr`,
    };
  }

  // Mode 2: Official MOM Employment Act Part IV Statutory Formulas
  if (settings.calculationBasis === 'hourly') {
    const hourlyRate = Math.round(customHourly * 100) / 100;
    const dailyRate = Math.round(hourlyRate * hoursPerDay * 100) / 100;
    return {
      hourlyRate,
      dailyRate,
      weeklyHours,
      partIVSalaryCap,
      cappedBasicForOt: hourlyRate,
      exceedsPartIVCap: false,
      formulaDescription: `Hourly-Rated Basic Pay: $${hourlyRate.toFixed(2)} / hr`,
    };
  }

  if (settings.calculationBasis === 'daily') {
    const dailyRate = Math.round(basic * 100) / 100;
    const hourlyRate =
      dailyRate > 0 ? Math.round((dailyRate / hoursPerDay) * 100) / 100 : 0;
    return {
      hourlyRate,
      dailyRate,
      weeklyHours,
      partIVSalaryCap,
      cappedBasicForOt: dailyRate,
      exceedsPartIVCap: false,
      formulaDescription:
        dailyRate > 0
          ? `MOM Daily-Rated Formula: $${dailyRate.toFixed(2)} / ${hoursPerDay} hrs = $${hourlyRate.toFixed(2)} / hr`
          : 'Enter daily basic rate to compute hourly rate',
    };
  }

  // Monthly-Rated MOM Formula: (12 × Monthly Basic Salary) / (52 × 44)
  const hourlyRate =
    cappedBasicForOt > 0
      ? Math.round(((12 * cappedBasicForOt) / (52 * 44)) * 100) / 100
      : 0;
  const dailyRate =
    basic > 0
      ? Math.round(((12 * basic) / (52 * daysPerWeek)) * 100) / 100
      : 0;

  return {
    hourlyRate,
    dailyRate,
    weeklyHours: 44,
    partIVSalaryCap,
    cappedBasicForOt,
    exceedsPartIVCap,
    formulaDescription:
      basic > 0
        ? `MOM Formula: (12 × $${cappedBasicForOt.toFixed(0)}) / (52 × 44) = $${hourlyRate.toFixed(2)} / hr`
        : 'MOM Formula: (12 × Monthly Basic) / (52 × 44)',
  };
}

/**
 * Calculates full MOM-compliant salary breakdown for Construction, Marine Shipyard, and General sectors.
 */
export function calculateMonthlySalary(
  settings: SalarySettings,
  summary: MonthlySummary
): SalaryBreakdown {
  const {
    hourlyRate,
    dailyRate,
    partIVSalaryCap,
    cappedBasicForOt,
    exceedsPartIVCap,
    formulaDescription,
  } = calculateHourlyRate(settings);

  const formulaSteps: FormulaStep[] = [];
  const sector: SectorPreset = settings.sector || 'construction';
  const mode = settings.hourlyRateMode || 'mom_statutory';
  const basicSalary = Math.max(0, settings.basicSalary || 0);

  // 1. Basic Pay Component
  let basicPayCalculated = basicSalary;
  if (settings.calculationBasis === 'daily') {
    basicPayCalculated = Math.round(dailyRate * summary.workingDaysCount * 100) / 100;
    formulaSteps.push({
      label: 'Basic Work Pay (Daily-Rated)',
      formula: `${summary.workingDaysCount} working days × $${dailyRate.toFixed(2)}/day`,
      amount: basicPayCalculated,
      explanation: 'Multiplies logged normal working days by your daily basic rate of pay.',
    });
  } else if (settings.calculationBasis === 'hourly') {
    basicPayCalculated = Math.round(hourlyRate * summary.totalNormalHours * 100) / 100;
    formulaSteps.push({
      label: 'Basic Work Pay (Hourly-Rated)',
      formula: `${summary.totalNormalHours.toFixed(1)} normal hours × $${hourlyRate.toFixed(2)}/hr`,
      amount: basicPayCalculated,
      explanation: 'Multiplies normal working hours by your hourly basic rate of pay.',
    });
  } else {
    formulaSteps.push({
      label: 'Monthly Basic Salary',
      formula: `Contract Monthly Basic: $${basicSalary.toFixed(2)}`,
      amount: basicSalary,
      explanation: formulaDescription,
    });
  }

  // 2. MOM Overtime Pay = Hourly basic rate of pay × 1.5 (minimum) × OT hours
  const otMultiplier = Math.max(1, settings.otMultiplierNormal || 1.5);
  const otPayTotal =
    Math.round(hourlyRate * otMultiplier * summary.totalOtHours * 100) / 100;

  formulaSteps.push({
    label: 'Overtime (OT) Pay',
    formula: `$${hourlyRate.toFixed(2)}/hr × ${otMultiplier} × ${summary.totalOtHours.toFixed(1)} OT hrs`,
    amount: otPayTotal,
    explanation: `MOM Part IV requires at least 1.5× hourly basic rate for overtime hours (${
      sector === 'general' ? 'non-workman cap $2,600' : 'workman cap $4,500'
    }).`,
  });

  // 3. MOM Rest Day (Sunday) Work Pay
  const restRule = settings.restDayWorkRule || 'employer_full';
  const restDayFactor = restRule === 'employer_full' ? 2.0 : 1.0;
  let sundayRestPayTotal = 0;
  if (summary.restDaysWorkedCount > 0 && dailyRate > 0) {
    sundayRestPayTotal =
      Math.round(summary.restDaysWorkedCount * dailyRate * restDayFactor * 100) / 100;
    const ruleDesc =
      restRule === 'employer_full'
        ? 'Employer requested (> half normal day): 2× daily basic pay'
        : restRule === 'employer_half'
          ? 'Employer requested (≤ half normal day): 1× daily basic pay'
          : 'Worker requested rest day work: 1× daily basic pay';
    formulaSteps.push({
      label: 'Rest Day (Sunday) Work Pay',
      formula: `${summary.restDaysWorkedCount} rest days × ${restDayFactor}× daily rate ($${dailyRate.toFixed(2)})`,
      amount: sundayRestPayTotal,
      explanation: ruleDesc,
    });
  }

  // 4. MOM Public Holiday Work Pay
  const phFactor = Math.max(1, settings.otMultiplierPublicHoliday || 1.0);
  let phPayTotal = 0;
  if (summary.publicHolidaysWorkedCount > 0 && dailyRate > 0) {
    phPayTotal =
      Math.round(summary.publicHolidaysWorkedCount * dailyRate * phFactor * 100) / 100;
    formulaSteps.push({
      label: 'Public Holiday Work Pay',
      formula: `${summary.publicHolidaysWorkedCount} PH worked × ${phFactor}× extra day pay ($${dailyRate.toFixed(2)})`,
      amount: phPayTotal,
      explanation:
        'Under MOM rules, working on a gazetted Singapore Public Holiday entitles you to an extra day’s basic pay on top of regular pay.',
    });
  }

  // 5. Unpaid Leave Deduction (MOM Incomplete Month)
  let unpaidLeaveDeductionTotal = 0;
  if (
    summary.unpaidLeaveDaysCount > 0 &&
    settings.calculationBasis === 'monthly' &&
    dailyRate > 0
  ) {
    unpaidLeaveDeductionTotal =
      Math.round(summary.unpaidLeaveDaysCount * dailyRate * 100) / 100;
    formulaSteps.push({
      label: 'Unpaid Leave Deduction',
      formula: `${summary.unpaidLeaveDaysCount} days × daily rate ($${dailyRate.toFixed(2)})`,
      amount: -unpaidLeaveDeductionTotal,
      explanation:
        'MOM incomplete month / unpaid absence deduction removes 1 daily basic rate for each unpaid leave day.',
    });
  }

  // 6. Allowances
  const allowancesTotal =
    Math.round(
      (settings.allowancesList || []).reduce(
        (acc, item) => acc + (Number(item.amount) || 0),
        0
      ) * 100
    ) / 100;

  if (allowancesTotal > 0) {
    formulaSteps.push({
      label: 'Allowances (Food / Housing / Transport)',
      formula: (settings.allowancesList || [])
        .map((a) => `${a.name}: $${Number(a.amount).toFixed(2)}`)
        .join(' + '),
      amount: allowancesTotal,
      explanation:
        'Fixed allowances are excluded from Basic Salary when calculating statutory OT rates under MOM guidelines.',
    });
  }

  // 7. Authorized Deductions
  const deductionsTotal =
    Math.round(
      (settings.deductionsList || []).reduce(
        (acc, item) => acc + (Number(item.amount) || 0),
        0
      ) * 100
    ) / 100;

  if (deductionsTotal > 0) {
    formulaSteps.push({
      label: 'Authorized Deductions',
      formula: (settings.deductionsList || [])
        .map((d) => `${d.name}: -$${Number(d.amount).toFixed(2)}`)
        .join(' + '),
      amount: -deductionsTotal,
      explanation:
        'MOM allows only authorized deductions (capped at 50% of total salary, max 25% for accommodation/food).',
    });
  }

  // 8. Totals
  const grossSalary =
    Math.round(
      (basicPayCalculated +
        otPayTotal +
        sundayRestPayTotal +
        phPayTotal +
        allowancesTotal -
        unpaidLeaveDeductionTotal) *
        100
    ) / 100;

  const takeHomeSalary = Math.max(
    0,
    Math.round((grossSalary - deductionsTotal) * 100) / 100
  );

  return {
    sector,
    calculationBasis: settings.calculationBasis,
    hourlyRateMode: mode,
    basicSalary,
    partIVSalaryCap,
    cappedBasicForOt,
    exceedsPartIVCap,
    exceedsMom72HrLimit: summary.totalOtHours > 72,
    deductionsExceed50Pct: grossSalary > 0 && deductionsTotal > grossSalary * 0.5,
    hourlyRate,
    hourlyRateFormula: formulaDescription,
    dailyRate,
    normalHoursTotal: summary.totalNormalHours,
    normalPayTotal: basicPayCalculated,
    otHoursTotal: summary.totalOtHours,
    otPayTotal,
    sundayRestDaysTotal: summary.restDaysWorkedCount,
    sundayRestPayTotal,
    phDaysTotal: summary.publicHolidaysWorkedCount,
    phPayTotal,
    paidLeaveDaysTotal: summary.paidLeaveDaysCount,
    paidLeavePayTotal: 0,
    unpaidLeaveDaysTotal: summary.unpaidLeaveDaysCount,
    unpaidLeaveDeductionTotal,
    allowancesTotal,
    deductionsTotal,
    estimatedGrossSalary: grossSalary,
    estimatedTakeHomeSalary: takeHomeSalary,
    formulaSteps,
  };
}

export const DEFAULT_SALARY_SETTINGS: SalarySettings = {
  sector: 'construction',
  calculationBasis: 'monthly',
  basicSalary: 650,
  hourlyRateMode: 'mom_statutory',
  customHourlyBasicRate: 2.5,
  workingDaysPerWeek: 6,
  normalHoursPerDay: 8,
  otMultiplierNormal: 1.5,
  restDayWorkRule: 'employer_full',
  otMultiplierPublicHoliday: 1.0,
  allowancesList: [],
  deductionsList: [],
};
