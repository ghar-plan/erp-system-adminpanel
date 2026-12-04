export enum ConstructionType {
  GREY_STRUCTURE = "Grey Structure Projects",
  FINISHING = "Finishing Projects",
  RENOVATION = "Renovation Projects",
}

export enum PaymentPlan {
  LUMP_SUM = "Lump Sum",
  MARKUP = "Markup",
}

export enum ProjectStatus {
  ACTIVE = "Active",
  COMPLETED = "Completed",
  CLOSED = "Closed",
}

export const paymentPlanLabel = (plan?: string | null) => {
  if (plan === PaymentPlan.MARKUP) return "Cost Plus";
  return plan || "--";
};

export const constructionTypeLabel = (type?: string | null) => {
  if (type === ConstructionType.GREY_STRUCTURE) return "Grey Structure";
  if (type === ConstructionType.FINISHING) return "Finishing";
  if (type === ConstructionType.RENOVATION) return "Renovation";
  return type || "--";
};

export const sanitizePercentageInput = (value: string): string => {
  const cleaned = value.replace(/[^0-9.]/g, "");
  const [whole, ...decimals] = cleaned.split(".");
  return decimals.length > 0 ? `${whole}.${decimals.join("")}` : whole;
};

export const sanitizeAmountInput = (value: string): string => {
  // Whole numbers only — strip any decimal portion
  return value.replace(/[^0-9]/g, "");
};

export { formatMoney as formatProjectAmount } from "@/utils/helpers/money";

export interface ProjectPaymentStage {
  id?: string;
  stage: string;
  amount: number | string;
  expectedDate: string;
  sortOrder?: number;
}

export interface Project {
  id: string;
  siteName: string;
  region: string;
  subregion: string;
  startDate?: string | null;
  constructionType?: ConstructionType | string | null;
  paymentPlan?: PaymentPlan | string | null;
  markupPercentage?: number | string | null;
  amount?: number | string | null;
  paymentStages?: ProjectPaymentStage[];
  mediaId?: string | null;
  media?: {
    id: string;
    url: string;
  } | null;
  cashflowsIn?: any[];
  cashflowsOut?: any[];
  guardName?: string | null;
  guardContactNumber?: string | null;
  supervisorName?: string | null;
  supervisorContactNumber?: string | null;
  managerName?: string | null;
  managerContactNumber?: string | null;
  status?: ProjectStatus | string | null;
  totalIn?: number | null;
  totalCost?: number | null;
  profitLoss?: number | null;
  isInLoss?: boolean;
  clientUserId?: string | null;
  client?: {
    id: string;
    fullName?: string;
    email?: string;
    phone?: string;
  } | null;
  contracts?: {
    id: string;
    type?: string;
    amount?: number | string;
    description?: string | null;
    created_at?: string;
    startDate?: string | null;
    endDate?: string | null;
    vendor?: { vendorName?: string } | null;
    activity?: { name?: string } | null;
    media?: { id: string; url: string } | null;
    drawingMedia?: { id: string; url: string } | null;
  }[];
  created_at: string;
}

export class ProjectDTO {
  id: string = "";
  siteName: string = "";
  region: string = "";
  subregion: string = "";
  startDate?: string | null = null;
  constructionType?: ConstructionType | string | null = null;
  paymentPlan?: PaymentPlan | string | null = null;
  markupPercentage?: number | string | null = null;
  amount?: number | string | null = null;
  mediaId?: string | null = null;
  media?: {
    id: string;
    url: string;
  } | null = null;
  created_at: string = "";
}
