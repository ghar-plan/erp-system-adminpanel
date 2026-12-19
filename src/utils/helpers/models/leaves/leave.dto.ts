import type { Employee } from "../employees/employee.dto";

export type LeaveStatus = "pending" | "approved" | "rejected" | "cancelled";
export type LeaveType = "casual" | "medical" | "emergency" | "half_day";

export const LEAVE_TYPE_OPTIONS: Array<{ value: LeaveType; label: string }> = [
  { value: "casual", label: "Casual Leave" },
  { value: "medical", label: "Medical Leave" },
  { value: "emergency", label: "Emergency Leave" },
  { value: "half_day", label: "Half Day Leave" },
];

export function leaveTypeLabel(type?: string) {
  return LEAVE_TYPE_OPTIONS.find((item) => item.value === type)?.label || "Casual Leave";
}

export interface LeaveQuotaBucket {
  quota: number;
  used: number;
  remaining: number;
}

export interface LeaveQuotaSummary {
  year: number;
  casual: LeaveQuotaBucket;
  medical: LeaveQuotaBucket;
  emergency: LeaveQuotaBucket;
  halfDay: LeaveQuotaBucket;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  startDate: string;
  endDate: string;
  leaveType?: LeaveType;
  days?: number;
  reason: string;
  status: LeaveStatus;
  reviewNote?: string | null;
  reviewedByUserId?: string | null;
  reviewedAt?: string | null;
  created_at?: string;
  updated_at?: string;
  employee?: Employee;
  reviewedBy?: {
    id: string;
    fullName?: string;
  } | null;
}
