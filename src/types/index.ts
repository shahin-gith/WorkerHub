export type Language = 'en' | 'bn';

export type SalaryCalculationBasis = 'monthly' | 'daily' | 'hourly';
export type SectorPreset = 'construction' | 'marine' | 'general';
export type HourlyRateMode = 'mom_statutory' | 'custom_hourly';
export type RestDayWorkRule = 'employer_full' | 'employer_half' | 'worker_request';

export interface AllowanceDeductionItem {
  id: string;
  name: string;
  amount: number;
}

export interface SalarySettings {
  sector: SectorPreset;
  calculationBasis: SalaryCalculationBasis;
  basicSalary: number;
  hourlyRateMode: HourlyRateMode;
  customHourlyBasicRate: number; // Existing custom rate default $2.50 / hr
  workingDaysPerWeek: number;
  normalHoursPerDay: number;
  otMultiplierNormal: number; // MOM minimum 1.5x
  restDayWorkRule: RestDayWorkRule;
  otMultiplierPublicHoliday: number; // MOM: +1 extra day basic pay
  allowancesList: AllowanceDeductionItem[];
  deductionsList: AllowanceDeductionItem[];
}

export interface ManualWorkSummary {
  workingDaysCount: number;
  totalNormalHours: number;
  totalOtHours: number;
  restDaysWorkedCount: number;
  publicHolidaysWorkedCount: number;
  unpaidLeaveDaysCount: number;
}

export interface MonthlySummary {
  year: number;
  month: number;
  workingDaysCount: number;
  restDaysWorkedCount: number;
  publicHolidaysWorkedCount: number;
  paidLeaveDaysCount: number;
  unpaidLeaveDaysCount: number;
  totalNormalHours: number;
  totalOtHours: number;
  totalWorkingHours: number;
}

export interface FormulaStep {
  label: string;
  formula: string;
  amount: number;
  explanation: string;
}

export interface SalaryBreakdown {
  sector: SectorPreset;
  calculationBasis: SalaryCalculationBasis;
  hourlyRateMode: HourlyRateMode;
  basicSalary: number;
  partIVSalaryCap: number;
  cappedBasicForOt: number;
  exceedsPartIVCap: boolean;
  exceedsMom72HrLimit: boolean;
  deductionsExceed50Pct: boolean;
  hourlyRate: number;
  hourlyRateFormula: string;
  dailyRate: number;
  normalHoursTotal: number;
  normalPayTotal: number;
  otHoursTotal: number;
  otPayTotal: number;
  sundayRestDaysTotal: number;
  sundayRestPayTotal: number;
  phDaysTotal: number;
  phPayTotal: number;
  paidLeaveDaysTotal: number;
  paidLeavePayTotal: number;
  unpaidLeaveDaysTotal: number;
  unpaidLeaveDeductionTotal: number;
  allowancesTotal: number;
  deductionsTotal: number;
  estimatedGrossSalary: number;
  estimatedTakeHomeSalary: number;
  formulaSteps: FormulaStep[];
}

export interface CompanyHistoryItem {
  id: string;
  companyName: string;
  jobTitle: string;
  startDate: string;
  endDate?: string;
  isCurrent: boolean;
  basicSalary?: number;
  worksite?: string;
  responsibilities: string;
  reasonForLeaving?: string;
  notes?: string;
}

export interface WorkExperienceEntry {
  id: string;
  company: string;
  role: string;
  duration: string;
  responsibilities: string;
}

export interface SingaporeCV {
  fullName: string;
  contactNumber: string;
  email: string;
  residentialArea: string;
  nationality: string;
  passType: string;
  yearsInSingapore: number;
  professionalSummary: string;
  workExperience: WorkExperienceEntry[];
  skills: string[];
  education: Array<{
    id: string;
    institution: string;
    qualification: string;
    year: string;
  }>;
  languages: Array<{
    id: string;
    name: string;
    level: string;
  }>;
  drivingLicence: {
    hasLicence: boolean;
    licenceClass: string;
  };
  certificates: Array<{
    id: string;
    name: string;
    issuer: string;
    year: string;
  }>;
}

export interface HelpArticle {
  id: string;
  title: string;
  category: 'salary' | 'safety' | 'medical' | 'housing' | 'remittance' | 'general';
  summary: string;
  content: string;
  language: Language;
  authorLabel: string;
  sourceUrl?: string;
  likesCount: number;
  likedByMe?: boolean;
  isOwner?: boolean;
  createdAt: number;
}

export interface ExplorePlace {
  id: string;
  name: string;
  nameBn: string;
  category: 'parks' | 'culture' | 'food_shopping' | 'libraries';
  area: string;
  nearestMrt: string;
  cost: string;
  bestTime: string;
  highlights: string;
  facilities: string;
}

export interface TrainingCourse {
  id: string;
  title: string;
  sector: 'construction' | 'marine' | 'upgrading' | 'language_it';
  provider: string;
  validity: string;
  feeOrAccess: string;
  description: string;
  benefits: string;
  officialUrl: string;
}

export interface WorkerFacility {
  id: string;
  name: string;
  category: 'recreation_centre' | 'sports_library' | 'clinic_welfare' | 'digital_remit';
  region: string;
  addressOrAccess: string;
  amenities: string;
  howToUse: string;
  officialUrl?: string;
}

export interface DashboardCardConfig {
  showSalaryEstimate: boolean;
  showQuickActions: boolean;
  showEmergencyHelp: boolean;
}

export type PostCategory =
  | 'general'
  | 'work_tips'
  | 'housing'
  | 'food_hangout'
  | 'question'
  | 'safety';

export type DiscordEmojiKey =
  | 'thumbsup'
  | 'heart'
  | 'fire'
  | 'laugh'
  | 'pray'
  | 'clap';

export interface CommunityPost {
  id: string;
  authorId: string;
  authorName: string;
  authorPhotoUrl?: string;
  category: PostCategory;
  title: string;
  content: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorPhotoUrl?: string;
  content: string;
  createdAtMs: number;
}

export interface PostReaction {
  id: string;
  postId: string;
  userId: string;
  userName: string;
  emojiKey: DiscordEmojiKey;
  createdAtMs: number;
}

export type ListingType = 'sell' | 'buy' | 'rent';
export type MarketCategory =
  | 'room_housing'
  | 'electronics'
  | 'furniture'
  | 'kitchen'
  | 'bicycle_mobility'
  | 'clothing_ppe'
  | 'daily_essentials'
  | 'other';
export type PricePeriod = 'fixed' | 'per_month' | 'per_week' | 'per_day';
export type ItemCondition = 'new' | 'like_new' | 'good' | 'fair' | 'na';
export type ListingStatus = 'available' | 'reserved' | 'closed';
export type ContactPolicy = 'signed_in_terms' | 'owner_approval' | 'hidden';
export type ContactAccessStatus = 'pending' | 'approved' | 'declined';

export interface MarketListing {
  id: string;
  ownerId: string;
  ownerName: string;
  listingType: ListingType;
  category: MarketCategory;
  title: string;
  description: string;
  price: number;
  pricePeriod: PricePeriod;
  negotiable: boolean;
  condition: ItemCondition;
  location: string;
  status: ListingStatus;
  contactPolicy: ContactPolicy;
  contactConditions: string;
  imageDataUrl?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ListingPrivateContact {
  ownerId: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  preferredTime?: string;
  pickupNote?: string;
  updatedAtMs?: number;
}

export interface ListingContactAccess {
  id: string;
  listingId: string;
  listingOwnerId: string;
  requesterId: string;
  requesterName: string;
  acceptedTerms: boolean;
  note?: string;
  status: ContactAccessStatus;
  createdAtMs: number;
  updatedAtMs: number;
}

export type SalatMethodId = 'muis_shafii' | 'muis_hanafi' | 'karachi_hanafi';

