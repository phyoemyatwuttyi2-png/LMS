export type UserRole = "SUPER_ADMIN" | "HR_ADMIN" | "MANAGER" | "EMPLOYEE";
export type DepartmentStatus = "ACTIVE" | "INACTIVE";
export type LeaveTypeCode =
  | "CASUAL"
  | "MEDICAL"
  | "UNPAID_MEDICAL"
  | "ANNUAL"
  | "MATERNITY"
  | "EMERGENCY"
  | "MARRIAGE"
  | "EXAMINATION"
  | "SOCIAL"
  | "BEREAVEMENT"
  | "SOCIAL_BEREAVEMENT"
  | "REPLACEMENT";
export type RequestStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
export type ApprovalWorkflow = "MANAGER_ONLY" | "HR_THEN_MANAGER" | "HR_ONLY";
