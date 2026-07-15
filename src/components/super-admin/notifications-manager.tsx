"use client";

import { useTransition, useState } from "react";
import { broadcastNotification } from "@/app/actions/superAdmin/notifications";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";

type Notification = {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: Date;
  user: { name: string; email: string; role: string };
};

export function NotificationsManager({ notifications }: { notifications: Notification[] }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  function handleBroadcast(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      try {
        const result = await broadcastNotification(new FormData(e.currentTarget));
        setMessage(`Notification sent to ${result.count} users.`);
        e.currentTarget.reset();
        window.location.reload();
      } catch (err) {
        setMessage(err instanceof Error ? err.message : "Failed to send");
      }
    });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Broadcast Notification</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleBroadcast} className="space-y-4 max-w-lg">
            <div className="space-y-2">
              <Label>Target audience</Label>
              <Select name="targetRole" defaultValue="ALL">
              <option value="ALL">All active users</option>
              <option value="HR_ADMIN">HR Admins only</option>
              <option value="MANAGER">Managers only</option>
              <option value="EMPLOYEE">Employees only</option>
              <option value="SUPER_ADMIN">Super admins only</option>
            </Select>
            </div>
            <div className="space-y-2">
              <Label>Title</Label>
              <Input name="title" required placeholder="Leave policy update" />
            </div>
            <div className="space-y-2">
              <Label>Message</Label>
              <Textarea name="message" required placeholder="Your leave request has been approved..." />
            </div>
            <Button type="submit" disabled={pending}>
              {pending ? "Sending..." : "Send notification"}
            </Button>
            {message && <p className="text-sm text-muted-foreground">{message}</p>}
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recent Notifications ({notifications.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3 max-h-[500px] overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="text-sm text-muted-foreground">No notifications yet</p>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="rounded-lg border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{n.title}</p>
                      <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{n.message}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        To: {n.user.name} ({n.user.role})
                      </p>
                    </div>
                    <Badge variant={n.isRead ? "muted" : "default"}>
                      {n.isRead ? "Read" : "Unread"}
                    </Badge>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">{formatDateTime(n.createdAt)}</p>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
