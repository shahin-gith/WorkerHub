import {
  calculateHourlyRate,
  calculateMonthlySalary,
  DEFAULT_SALARY_SETTINGS,
} from '../salaryEngine';
import {
  calculateSalatTimes,
  computeQiblaBearing,
  getNextPrayerCountdown,
} from '../salatEngine';
import { DIRTY_DOZEN_SECURITY_MATRIX } from '../../../firestore.rules.test';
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
      basicSalary: 1040,
      workingDaysPerWeek: 6,
      restDayWorkRule: 'employer_full',
      otMultiplierPublicHoliday: 1.0,
    };
    const summary: MonthlySummary = {
      year: 2026,
      month: 11,
      workingDaysCount: 24,
      restDaysWorkedCount: 1,
      publicHolidaysWorkedCount: 1,
      paidLeaveDaysCount: 0,
      unpaidLeaveDaysCount: 1,
      totalNormalHours: 192,
      totalOtHours: 0,
      totalWorkingHours: 192,
    };
    const b = calculateMonthlySalary(settings, summary);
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
      totalOtHours: 80,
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
      basicSalary: 32,
      normalHoursPerDay: 8,
      otMultiplierNormal: 1.5,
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
      totalOtHours: 20,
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

  // Test 7: Opt-in Allowances & Deductions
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
      totalOtHours: 40,
      totalWorkingHours: 248,
    };
    const b = calculateMonthlySalary(optInSettings, summary);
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

  // Test 8: Singapore Salat Times chronological order & Qibla bearing
  {
    const shafii = calculateSalatTimes(2026, 11, 29, 'muis_shafii');
    const hanafi = calculateSalatTimes(2026, 11, 29, 'muis_hanafi');
    const qibla = computeQiblaBearing();
    const chronological =
      shafii.imsak < shafii.fajr &&
      shafii.fajr < shafii.sunrise &&
      shafii.sunrise < shafii.dhuhr &&
      shafii.dhuhr < shafii.asr &&
      shafii.asr < shafii.maghrib &&
      shafii.maghrib < shafii.isha;
    const hanafiLaterAsr = hanafi.asr.getTime() > shafii.asr.getTime();
    assert(
      'Singapore Salat schedule order (Imsak < Fajr < Sunrise < Dhuhr < Asr < Maghrib < Isha) & Hanafi Asr',
      chronological && hanafiLaterAsr && qibla >= 290 && qibla <= 295,
      'Valid chronological times, Hanafi Asr > Shafii Asr, Qibla ~292.9 deg',
      `chrono=${chronological}, hanafiLater=${hanafiLaterAsr}, qibla=${qibla}°`
    );
  }

  // Test 9: Next Prayer & Ramadan Sehri/Iftar live countdown
  {
    const noonSg = new Date(Date.UTC(2026, 10, 29, 4, 0, 0)); // 12:00 PM SGT
    const countdown = getNextPrayerCountdown(noonSg, 'muis_shafii');
    assert(
      'Salat live countdown computes positive remaining ms & Ramadan target',
      countdown.remainingMs > 0 &&
        countdown.ramadanRemainingMs > 0 &&
        countdown.progressPercent >= 0 &&
        countdown.progressPercent <= 100 &&
        (countdown.ramadanTargetName === 'Iftar (Maghrib)' ||
          countdown.ramadanTargetName === 'Sehri Ends (Imsak)'),
      'Positive countdown, valid progress %, valid Ramadan target',
      `Next=${countdown.nextPrayerName}, remMs=${countdown.remainingMs}, Ramadan=${countdown.ramadanTargetName}`
    );
  }

  // Test 10: Firestore Dirty Dozen security rule matrix verification
  {
    const allMatrixPassed =
      DIRTY_DOZEN_SECURITY_MATRIX.length >= 8 &&
      DIRTY_DOZEN_SECURITY_MATRIX.every((c) => c.check());
    assert(
      'Firestore Dirty Dozen Security Matrix invariants (8/8 exploit paths blocked)',
      allMatrixPassed,
      'All 8 Dirty Dozen checks return true',
      `${DIRTY_DOZEN_SECURITY_MATRIX.filter((c) => c.check()).length}/${DIRTY_DOZEN_SECURITY_MATRIX.length} blocked`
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

