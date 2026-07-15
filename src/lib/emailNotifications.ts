import { sendNotificationEmail } from '@/lib/mailer';

// Types for convenience
interface Person {
  name: string;
  email: string;
}

/**
 * Send an alert to managers when a staff member submits a leave request.
 */
export async function sendLeaveRequestAlert(staff: Person, managerEmails: string[], requestId: string) {
  await sendNotificationEmail({
    to: managerEmails,
    subject: `Leave request from ${staff.name}`,
    template: 'leave-request',
    data: {
      staffName: staff.name,
      staffEmail: staff.email,
      requestId,
    },
  });
}

/**
 * Send an alert to managers when a staff member submits an overtime request.
 */
export async function sendOvertimeRequestAlert(staff: Person, managerEmails: string[], requestId: string) {
  await sendNotificationEmail({
    to: managerEmails,
    subject: `Overtime request from ${staff.name}`,
    template: 'overtime-request',
    data: {
      staffName: staff.name,
      staffEmail: staff.email,
      requestId,
    },
  });
}

/**
 * Notify staff when their request (leave/overtime) is approved or rejected.
 */
export async function sendRequestStatusAlert(
  staff: Person,
  requestId: string,
  type: 'leave' | 'overtime',
  status: 'APPROVED' | 'REJECTED',
  managerName: string,
  comment?: string
) {
  await sendNotificationEmail({
    to: staff.email,
    subject: `${type.charAt(0).toUpperCase() + type.slice(1)} request ${status.toLowerCase()}`,
    template: 'request-status',
    data: {
      staffName: staff.name,
      requestId,
      type,
      status,
      managerName,
      comment: comment || '',
    },
  });
}

/**
 * Send a welcome email when HR creates a new employee account.
 */
export async function sendWelcomeEmail(employee: Person, temporaryPassword: string) {
  await sendNotificationEmail({
    to: employee.email,
    subject: 'Welcome to the Company',
    template: 'welcome',
    data: {
      employeeName: employee.name,
      temporaryPassword,
    },
  });
}

/**
 * Notify the Super Admin when an employee resigns.
 */
export async function sendResignationNotification(employeeName: string, superAdminEmail: string) {
  await sendNotificationEmail({
    to: superAdminEmail,
    subject: `Resignation notice: ${employeeName}`,
    template: 'resignation',
    data: {
      employeeName,
    },
  });
}
