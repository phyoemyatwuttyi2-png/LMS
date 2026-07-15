import { getDepartments, getDepartmentHeadCandidates } from "@/app/actions/superAdmin/departments";
import { DepartmentsManager } from "@/components/super-admin/departments-manager";
import { PageHeader } from "@/components/super-admin/page-header";

export const metadata = { title: "Departments | Super Admin" };

export default async function DepartmentsPage() {
  const [departments, headCandidates] = await Promise.all([
    getDepartments(),
    getDepartmentHeadCandidates(),
  ]);

  return (
    <div className="page-container">
      <PageHeader
        title="Department Management"
        description="Add, edit, or delete departments. Assign heads, manage status, and view staff lists."
      />
      <DepartmentsManager departments={departments} headCandidates={headCandidates} />
    </div>
  );
}
