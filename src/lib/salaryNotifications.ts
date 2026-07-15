export type SalaryNotificationRecipient = {
  id: string;
  name?: string | null;
  email?: string | null;
  role?: string | null;
  kind: "employee" | "manager" | "super_admin";
};

export function collectSalaryNotificationRecipients(
  employee: { id: string; name?: string | null; email?: string | null; role?: string | null },
  manager?: { id?: string | null; name?: string | null; email?: string | null; role?: string | null } | null,
  superAdmins: Array<{ id: string; name?: string | null; email?: string | null; role?: string | null }> = [],
): SalaryNotificationRecipient[] {
  const recipients: SalaryNotificationRecipient[] = [];
  const seen = new Set<string>();

  const pushRecipient = (user: { id?: string | null; name?: string | null; email?: string | null; role?: string | null } | null | undefined, kind: SalaryNotificationRecipient["kind"]) => {
    if (!user?.id) return;
    if (seen.has(user.id)) return;
    seen.add(user.id);
    recipients.push({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      kind,
    });
  };

  pushRecipient(employee, "employee");
  pushRecipient(manager, "manager");
  for (const superAdmin of superAdmins) {
    pushRecipient(superAdmin, "super_admin");
  }

  return recipients;
}
