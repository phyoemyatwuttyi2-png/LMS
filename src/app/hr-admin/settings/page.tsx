import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { isHrUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const metadata = { title: "HR Settings | Skylark LMS" };

export default async function SettingsPage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || !isHrUser(session)) return null;

  const bonusSetting = await prisma.appSetting.findUnique({ where: { key: "salary.defaultBonus" } });
  const current = bonusSetting ? bonusSetting.value : "0";

  return (
    <div className="space-y-6">
      <div className="surface-card p-6">
        <h1 className="text-2xl font-semibold text-foreground">HR Settings</h1>
        <form method="post" action="/hr-admin/settings/save" className="mt-4 space-y-4">
          <Label className="text-sm font-medium text-foreground">Default Bonus Amount</Label>
          <Input name="salaryBonus" defaultValue={current} className="w-full" />
          <div className="mt-4">
            <Button type="submit">Save</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
