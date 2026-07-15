import { getSystemActivity } from "@/app/actions/superAdmin/reports";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Audit Logs | Super Admin" };

export default async function AuditLogsPage() {
  const { auditLogs } = await getSystemActivity();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Audit Logs</h1>
        <p className="text-muted-foreground">
          Monitor important system actions performed by administrators and HR staff.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">System Activity ({auditLogs.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="pb-3 pr-4 font-medium">Time</th>
                  <th className="pb-3 pr-4 font-medium">Actor</th>
                  <th className="pb-3 pr-4 font-medium">Action</th>
                  <th className="pb-3 pr-4 font-medium">Entity</th>
                  <th className="pb-3 font-medium">Details</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-muted-foreground">
                      No audit logs recorded yet
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id} className="border-b">
                      <td className="py-3 pr-4 whitespace-nowrap text-muted-foreground">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="py-3 pr-4">
                        {log.actor ? (
                          <span>
                            {log.actor.name}
                            <Badge variant="muted" className="ml-2">
                              {log.actor.role}
                            </Badge>
                          </span>
                        ) : (
                          "System"
                        )}
                      </td>
                      <td className="py-3 pr-4 font-medium">{log.action}</td>
                      <td className="py-3 pr-4">
                        {log.entityType}
                        {log.entityId && (
                          <span className="block text-xs text-muted-foreground truncate max-w-[120px]">
                            {log.entityId}
                          </span>
                        )}
                      </td>
                      <td className="py-3 text-muted-foreground">{log.details ?? "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
