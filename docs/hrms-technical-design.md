# HR Management System Technical Design

## 1. Conceptual Database Schema

### Users
- `id` String PK
- `employeeId` String unique
- `username` String unique
- `email` String unique
- `phone` String? unique
- `passwordHash` String
- `name` String
- `address` String?
- `position` String?
- `departmentName` String?
- `role` String (`SUPER_ADMIN`, `HR_ADMIN`, `MANAGER`, `EMPLOYEE`)
- `status` String (`ACTIVE`, `INACTIVE`, `TERMINATED`)
- `isActive` Boolean
- `joinDate` DateTime?
- `profilePhoto` String?
- `departmentId` String?
- `createdAt` DateTime
- `updatedAt` DateTime

### EmployeeRecord
- `id` String PK
- `employeeId` String unique
- `name` String
- `email` String unique
- `phone` String? unique
- `address` String?
- `position` String?
- `departmentName` String?
- `role` String
- `status` String
- `isActive` Boolean
- `joinDate` DateTime?
- `createdAt` DateTime
- `updatedAt` DateTime

### Department
- `id` String PK
- `name` String unique
- `code` String unique
- `description` String?
- `status` String (`ACTIVE`, `INACTIVE`)
- `headId` String? FK -> `User.id`
- `createdAt` DateTime
- `updatedAt` DateTime

### LeavePolicy
- `id` String PK
- `name` String
- `description` String?
- `annualLeaveLimit` Float
- `approvalWorkflow` String
- `carryForwardEnabled` Boolean
- `maxCarryForwardDays` Float
- `targetRoles` String? (comma-separated roles or `ALL`)
- `isActive` Boolean
- `createdAt` DateTime
- `updatedAt` DateTime

### LeaveTypeConfig
- `id` String PK
- `policyId` String FK -> `LeavePolicy.id`
- `code` String
- `displayName` String
- `maxDaysPerYear` Float
- `requiresDocument` Boolean
- `createdAt` DateTime
- `updatedAt` DateTime

### LeaveRequest
- `id` String PK
- `userId` String FK -> `User.id`
- `leaveType` String
- `startDate` DateTime
- `endDate` DateTime
- `totalDays` Float
- `isHalfDay` Boolean
- `medicalDocument` String?
- `status` String (`PENDING`, `APPROVED`, `REJECTED`)
- `reason` String?
- `managerNotes` String?
- `reviewedBy` String?
- `reviewedAt` DateTime?
- `createdAt` DateTime
- `updatedAt` DateTime

### LeaveBalance
- `id` String PK
- `userId` String FK -> `User.id`
- `leaveType` String
- `allocatedDays` Float
- `usedDays` Float
- `remainingDays` Float
- `carriedForward` Float

### CompanyHoliday
- `id` String PK
- `name` String
- `date` DateTime unique
- `description` String?

### Notification
- `id` String PK
- `userId` String FK -> `User.id`
- `title` String
- `message` String
- `isRead` Boolean
- `link` String?
- `createdAt` DateTime

### AuditLog
- `id` String PK
- `actorId` String? FK -> `User.id`
- `action` String
- `entityType` String
- `entityId` String?
- `details` String?
- `ipAddress` String?
- `createdAt` DateTime

### HR Admin Permissions
- `id` String PK
- `userId` String unique FK -> `User.id`
- `canApproveLeave` Boolean
- `canManageEmployees` Boolean
- `canViewReports` Boolean
- `canManagePolicies` Boolean
- `canManageDepartments` Boolean

## 2. Leave Entitlement Business Logic

### Annual Leave Entitlement
```
function calculateYearsOfService(joinDate, referenceDate = new Date()) {
  const start = new Date(joinDate);
  const end = new Date(referenceDate);
  let years = end.getFullYear() - start.getFullYear();
  if (end.getMonth() < start.getMonth() ||
      (end.getMonth() === start.getMonth() && end.getDate() < start.getDate())) {
    years -= 1;
  }
  return Math.max(years, 0);
}

function calculateAnnualLeaveEntitlement(joinDate) {
  const years = calculateYearsOfService(joinDate);
  if (years < 1) return 0;
  if (years < 3) return 10;
  if (years === 4) return 11;
  if (years === 5) return 12;
  if (years === 6) return 13;
  if (years === 7) return 14;
  if (years === 8) return 15;
  return 16;
}
```

### Casual Leave Entitlement
```
function calculateCasualLeaveEntitlement(joinDate) {
  return calculateAnnualLeaveEntitlement(joinDate) / 2;
}
```

### Medical Leave
- Paid medical leave limit: 10 days/year.
- Unpaid Leave: up to 30 days.
- Submission must include `medicalDocument` file if `leaveType === 'MEDICAL'`.

### Marriage Leave
- Fixed entitlement: 3 days per occurrence.
- Stored as a leave request with `leaveType === 'MARRIAGE'`.

### Examination Leave
- Up to 5 days per calendar year.

### Maternity Leave
- Total entitlement: 56 days (8 weeks).
- Paid for first two childbirths.
- Subsequent maternity leave requests should be flagged as unpaid.

### Social / Bereavement Leave
- Fixed entitlement: 3 days per occurrence.

## 3. UI / UX Workflow

### Dashboard
- Top navigation bar with quick actions: Leave, Reports, Attendance, Policies, Profile.
- Sidebar navigation for role-specific pages.
- User profile summary card.
- Notification center panel showing latest system, leave, attendance, overtime alerts.
- Quick-access cards for Apply Leave, View Leave Balance, Submit Overtime, Attendance.
- KPI cards: Total Leave Taken, Remaining Balance, Reports Submitted, Pending Requests, Overtime Hours.

### Staff Leave Policies Page
- Dedicated policy page under `/staff/policies`.
- Displays role-filtered policies based on `targetRoles`.
- Shows leave categories: Annual, Casual, Medical, Maternity / Special.
- Policy cards list details and applicable role labels.

### Leave Request Flow
1. Employee selects a leave type from the policy navigation bar.
2. Requests are submitted with start/end dates, leave type, and attachment when needed.
3. System validates business rules and daily allowance.
4. Pending requests appear with hover tooltips showing counts and summaries.
5. HR/manager approves or rejects requests.
6. Approved days automatically decrement the user's remaining balance.

### Soft Delete / Reset
- Employee/manager deletion sets `isActive = false` and `status = 'TERMINATED'`.
- Records remain in the database for audit and reporting.
- Inactive users are hidden from active UI lists, while historical leave and attendance stay preserved.

## 4. API Endpoints

### Policy and Notification APIs
- `GET /api/staff/policies` — fetch active policies filtered by role.
- `GET /api/staff/notifications` — fetch latest user notifications.
- `POST /api/leave/request` — submit leave request.
- `PUT /api/leave/request/:id/approve` — approve a leave request.
- `PUT /api/leave/request/:id/reject` — reject a leave request.
- `GET /api/leave/history?userId=...&type=...` — leave history search.

### Soft Delete / Reset API
- `POST /api/hr-admin/employee-status`
  - payload: `{ userId, isActive }`
  - behavior: toggles employee active state and updates status to `ACTIVE` or `TERMINATED`.

### HR Dashboard / Metrics
- `GET /api/hr-admin/dashboard`
  - returns total employee count, total staff count, pending leave requests, and HR policy summary.

## 5. Recommended Role-Based Policy Display

- Store `LeavePolicy.targetRoles` as a comma-separated string or JSON string.
- If value is `ALL`, policy is visible to every authenticated user.
- Example role assignments:
  - `EMPLOYEE`
  - `MANAGER`
  - `HR_ADMIN`
  - `SUPER_ADMIN`

## 6. Notes on Implementation

- Soft delete uses `isActive` + `status` to preserve records.
- Policy visibility uses role matching and defaults to `ALL`.
- Leave balances are adjusted only after approval.
- `LeaveTypeConfig` stores type-specific daily entitlements and document requirements.
- The design is consistent across roles via shared UI components and layout shells.
