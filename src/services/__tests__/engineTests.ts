import {
  calculateHourlyRate,
  calculateMonthlySalary,
  DEFAULT_SALARY_SETTINGS,
} from '../salaryEngine';
import { SalarySettings, MonthlySummary } from '../../types';

export interface TestResult {
  name: string;
  passed: boolean;
  expected: string;
  actual: string;
  details?: string;
}

export function runAllEngineTests(): {
  total: number;
  passed: number;
  failed: number;
  results: TestResult[];
} {
  const results: TestResult[] = [];

  function assert(
    name: string,
    condition: boolean,
    expected: string,
    actual: string,
    details?: string
  ) {
    results.push({ name, passed: condition, expected, actual, details });
  }

  // Test 1: Official MOM Statutory Formula = (12 * Monthly Basic) / (52 * 44)
  {
    const momSettings: SalarySettings = {
      ...DEFAULT_SALARY_SETTINGS,
      sector: 'construction',
      calculationBasis: 'monthly',
      hourlyRateMode: 'mom_statutory',
      basicSalary: 2600,
    };
    const res = calculateHourlyRate(momSettings);
    // (12 * 2600) / (52 * 44) = 31200 / 2288 = 13.6363 -> 13.64
    assert(
      'MOM Monthly Hourly Basic Rate formula (12 × $2,600) / (52 × 44) = $13.64/hr',
      res.hourlyRate === 13.64 && !res.exceedsPartIVCap,
      '$13.64/hr',
      `$${res.hourlyRate.toFixed(2)}/hr`
    );
  }

  // Test 2: Construction & Marine Workman Cap ($4,500) vs General Non-Workman Cap ($2,600)
  {
    const marineHighBasic: SalarySettings = {
      ...DEFAULT_SALARY_SETTINGS,
      sector: 'marine',
      calculationBasis: 'monthly',
      hourlyRateMode: 'mom_statutory',
      basicSalary: 3500,
    };
    const generalHighBasic: SalarySettings = {
      ...DEFAULT_SALARY_SETTINGS,
      sector: 'general',
      calculationBasis: 'monthly',
      hourlyRateMode: 'mom_statutory',
      basicSalary: 3500,
    };
    const marineRes = calculateHourlyRate(marineHighBasic);
    const generalRes = calculateHourlyRate(generalHighBasic);
    // Marine workman $3,500 <= $4,500 cap (full $3,500 used -> 18.36/hr)
    // General non-workman $3,500 > $2,600 cap (capped at $2,600 -> 13.64/hr)
    assert(
      'Construction/Marine ($4,500 workman cap) vs General ($2,600 non-workman cap)',
      marineRes.hourlyRate === 18.36 &&
        !marineRes.exceedsPartIVCap &&
        generalRes.hourlyRate === 13.64 &&
        generalRes.exceedsPartIVCap,
      'Marine: $18.36/hr (no cap), General: $13.64/hr (capped at $2,600)',
      `Marine: $${marineRes.hourlyRate.toFixed(2)} (cap=${marineRes.exceedsPartIVCap}), General: $${generalRes.hourlyRate.toFixed(2)} (cap=${generalRes.exceedsPartIVCap})`
    );
  }

  // Test 3: Existing / Custom Hourly Rate ($2.50 / hr) works across Monthly, Daily, Hourly
  {
    const m: SalarySettings = {
      ...DEFAULT_SALARY_SETTINGS,
      calculationBasis: 'monthly',
      hourlyRateMode: 'custom_hourly',
      customHourlyBasicRate: 2.5,
      basicSalary: 600,
    };
    const d: SalarySettings = {
      ...DEFAULT_SALARY_SETTINGS,
      calculationBasis: 'daily',
      hourlyRateMode: 'custom_hourly',
      customHourlyBasicRate: 2.5,
      basicSalary: 45,
    };
    const h: SalarySettings = {
      ...DEFAULT_SALARY_SETTINGS,
      calculationBasis: 'hourly',
      hourlyRateMode: 'custom_hourly',
      customHourlyBasicRate: 2.5,
    };
    const rM = calculateHourlyRate(m);
    const rD = calculateHourlyRate(d);
    const rH = calculateHourlyRate(h);
    assert(
      'Existing / Custom Hourly Basic Rate ($2.50 / hr) across all 3 sections',
      rM.hourlyRate === 2.5 &&
        rD.hourlyRate === 2.5 &&
        rD.dailyRate === 45 &&
        rH.hourlyRate === 2.5,
      '$2.50/hr across Monthly, Daily, Hourly',
      `M:$${rM.hourlyRate}, D:$${rD.hourlyRate}, H:$${rH.hourlyRate}`
    );
  }

  // Test 4: MOM Rest Day 2x pay + Public Holiday +1x extra day + Unpaid Leave Deduction
  {
    const settings: SalarySettings = {
      ...DEFAULT_SALARY_SETTINGS,
      sector: 'construction',
      calculationBasis: 'monthly',
      hourlyRateMode: 'mom_statutory',
      basicSalary: 1040, // dailyRate = (12 * 1040) / (52 * 6) = $40/day
      workingDaysPerWeek: 6,
      restDayWorkRule: 'employer_full', // 2x daily rate = $80
      otMultiplierPublicHoliday: 1.0, // +1x daily rate = $40
    };
    const summary: MonthlySummary = {
      year: 2026,
      month: 11,
      workingDaysCount: 24,
      restDaysWorkedCount: 1,
      publicHolidaysWorkedCount: 1,
      paidLeaveDaysCount: 0,
      unpaidLeaveDaysCount: 1, // -$40
      totalNormalHours: 192,
      totalOtHours: 0,
      totalWorkingHours: 192,
    };
    const b = calculateMonthlySalary(settings, summary);
    // 1040 + 80 (rest day) + 40 (PH) - 40 (unpaid) = 1120
    assert(
      'MOM Rest Day (2x = $80), Public Holiday (+1x = $40), and Unpaid Leave (-$40)',
      b.sundayRestPayTotal === 80 &&
        b.phPayTotal === 40 &&
        b.unpaidLeaveDeductionTotal === 40 &&
        b.estimatedGrossSalary === 1120,
      'Rest: $80, PH: $40, Unpaid: -$40, Gross: $1120',
      `Rest: $${b.sundayRestPayTotal}, PH: $${b.phPayTotal}, Unpaid: -$${b.unpaidLeaveDeductionTotal}, Gross: $${b.estimatedGrossSalary}`
    );
  }

  // Test 5: MOM 72-hour OT limit warning flag & existing $2.50 OT calculation
  {
    const settings: SalarySettings = {
      ...DEFAULT_SALARY_SETTINGS,
      sector: 'marine',
      calculationBasis: 'monthly',
      hourlyRateMode: 'custom_hourly',
      customHourlyBasicRate: 2.5,
      basicSalary: 600,
      otMultiplierNormal: 1.5,
      allowancesList: [{ id: 'a1', name: 'Food', amount: 100 }],
      deductionsList: [{ id: 'd1', name: 'Dorm', amount: 50 }],
    };
    const summary: MonthlySummary = {
      year: 2026,
      month: 11,
      workingDaysCount: 26,
      restDaysWorkedCount: 0,
      publicHolidaysWorkedCount: 0,
      paidLeaveDaysCount: 0,
      unpaidLeaveDaysCount: 0,
      totalNormalHours: 208,
      totalOtHours: 80, // > 72h MOM limit -> 80 * 2.5 * 1.5 = $300
      totalWorkingHours: 288,
    };
    const b = calculateMonthlySalary(settings, summary);
    assert(
      'OT Calculation ($2.50 × 1.5 × 80h = $300) + MOM 72hr cap flag',
      b.otPayTotal === 300 &&
        b.exceedsMom72HrLimit &&
        b.estimatedGrossSalary === 1000 &&
        b.estimatedTakeHomeSalary === 950,
      'OT: $300, >72h: true, Gross: $1000, Net: $950',
      `OT: $${b.otPayTotal}, >72h: ${b.exceedsMom72HrLimit}, Gross: $${b.estimatedGrossSalary}, Net: $${b.estimatedTakeHomeSalary}`
    );
  }

  // Test 6: Daily-rated MOM calculation
  {
    const dailySettings: SalarySettings = {
      ...DEFAULT_SALARY_SETTINGS,
      sector: 'construction',
      calculationBasis: 'daily',
      hourlyRateMode: 'mom_statutory',
      basicSalary: 32, // $32/day / 8h = $4.00/hr
      normalHoursPerDay: 8,
      otMultiplierNormal: 1.5, // $6.00/hr OT
    };
    const summary: MonthlySummary = {
      year: 2026,
      month: 11,
      workingDaysCount: 25,
      restDaysWorkedCount: 0,
      publicHolidaysWorkedCount: 0,
      paidLeaveDaysCount: 0,
      unpaidLeaveDaysCount: 0,
      totalNormalHours: 200,
      totalOtHours: 20, // 20 * 4 * 1.5 = $120
      totalWorkingHours: 220,
    };
    const b = calculateMonthlySalary(dailySettings, summary);
    assert(
      'MOM Daily-Rated Basis ($32/day -> $4.00/hr, 25d + 20h OT = $920)',
      b.hourlyRate === 4.0 &&
        b.normalPayTotal === 800 &&
        b.otPayTotal === 120 &&
        b.estimatedTakeHomeSalary === 920,
      'Hourly: $4.00, Normal: $800, OT: $120, Net: $920',
      `Hourly: $${b.hourlyRate}, Normal: $${b.normalPayTotal}, OT: $${b.otPayTotal}, Net: $${b.estimatedTakeHomeSalary}`
    );
  }

  // Test 7: Opt-in Allowances & Deductions (House, Transport, OT, Phone, Extra, Other Claim; Utilities, Medical, Borrow)
  {
    const optInSettings: SalarySettings = {
      ...DEFAULT_SALARY_SETTINGS,
      sector: 'construction',
      calculationBasis: 'monthly',
      hourlyRateMode: 'custom_hourly',
      customHourlyBasicRate: 2.5,
      basicSalary: 700,
      otMultiplierNormal: 1.5,
      allowancesList: [
        { id: 'preset_al_house', name: 'House Allowance', amount: 150 },
        { id: 'preset_al_transport', name: 'Transport Allowance', amount: 60 },
        { id: 'preset_al_ot', name: 'OT Allowance', amount: 40 },
        { id: 'preset_al_phone', name: 'Phone Allowance', amount: 25 },
        { id: 'preset_al_extra', name: 'Extra Allowance', amount: 50 },
        { id: 'preset_al_other_claim', name: 'Any Other Claim', amount: 35 },
      ],
      deductionsList: [
        { id: 'preset_de_utilities', name: 'House Utilities', amount: 45 },
        { id: 'preset_de_medical', name: 'Medical', amount: 20 },
        { id: 'preset_de_borrow', name: 'Borrow / Advance', amount: 100 },
      ],
    };
    const summary: MonthlySummary = {
      year: 2026,
      month: 11,
      workingDaysCount: 26,
      restDaysWorkedCount: 0,
      publicHolidaysWorkedCount: 0,
      paidLeaveDaysCount: 0,
      unpaidLeaveDaysCount: 0,
      totalNormalHours: 208,
      totalOtHours: 40, // 40 * 2.5 * 1.5 = $150
      totalWorkingHours: 248,
    };
    const b = calculateMonthlySalary(optInSettings, summary);
    // Allowances = 150 + 60 + 40 + 25 + 50 + 35 = 360
    // Deductions = 45 + 20 + 100 = 165
    // Gross = 700 + 150 + 360 = 1210
    // Take-home = 1210 - 165 = 1045
    assert(
      'Opt-in Allowances ($360) & Deductions (Utilities/Medical/Borrow = $165) total count',
      b.allowancesTotal === 360 &&
        b.deductionsTotal === 165 &&
        b.estimatedGrossSalary === 1210 &&
        b.estimatedTakeHomeSalary === 1045,
      'Allowances: $360, Deductions: $165, Gross: $1210, Net: $1045',
      `Allowances: $${b.allowancesTotal}, Deductions: $${b.deductionsTotal}, Gross: $${b.estimatedGrossSalary}, Net: $${b.estimatedTakeHomeSalary}`
    );
  }

  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;

  return {
    total: results.length,
    passed,
    failed,
    results,
  };
}
