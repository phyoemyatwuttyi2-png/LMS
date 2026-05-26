import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { ToastAction } from '@/components/ui/toast';
import { useToast } from '@/hooks/use-toast';

import { submitLeaveRequest } from '@/app/actions/leaveActions';

// Validation schema
const leaveSchema = z.object({
  leaveType: z.enum(['CASUAL', 'MEDICAL', 'EARNED']),
  startDate: z.date({ required_error: 'Start date required' }),
  endDate: z.date({ required_error: 'End date required' }),
  isHalfDay: z.boolean(),
  reason: z.string().min(5, 'Reason too short'),
});

type LeaveForm = z.infer<typeof leaveSchema>;

export default function RequestLeavePage() {
  const { toast } = useToast();
  const [preview, setPreview] = useState<string>('');

  const form = useForm<LeaveForm>({
    resolver: zodResolver(leaveSchema),
    defaultValues: {
      isHalfDay: false,
    },
  });

  // Watch dates for preview
  const start = form.watch('startDate');
  const end = form.watch('endDate');
  const half = form.watch('isHalfDay');

  useEffect(() => {
    if (!start || !end) {
      setPreview('');
      return;
    }
    const fetchPreview = async () => {
      try {
        const res = await fetch(
          `/api/leave/preview?start=${start.toISOString()}&end=${end.toISOString()}&half=${half}`
        );
        const data = await res.json();
        if (data.days !== undefined) {
          setPreview(`You are requesting ${data.days} business day(s) off (excluding weekends/holidays).`);
        } else {
          setPreview('Unable to calculate preview.');
        }
      } catch (e) {
        setPreview('Error calculating preview.');
      }
    };
    fetchPreview();
  }, [start, end, half]);

  const onSubmit = async (values: LeaveForm) => {
    // Convert dates to ISO strings for the server action
    const formData = new FormData();
    formData.append('leaveType', values.leaveType);
    formData.append('startDate', values.startDate.toISOString());
    formData.append('endDate', values.endDate.toISOString());
    formData.append('isHalfDay', values.isHalfDay ? 'true' : 'false');
    formData.append('reason', values.reason);

    try {
      const result = await submitLeaveRequest(formData);
      toast({
        title: 'Success',
        description: result.message || 'Leave request submitted.',
        action: <ToastAction altText="Close">Close</ToastAction>,
      });
      form.reset();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Failed to submit leave request.',
        action: <ToastAction altText="Close">Close</ToastAction>,
      });
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-6 bg-white rounded-lg shadow-md mt-8">
      <h1 className="text-2xl font-semibold mb-4">Request Leave</h1>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Leave Type */}
          <FormField
            control={form.control}
            name="leaveType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Leave Type</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select leave type" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="CASUAL">Casual</SelectItem>
                    <SelectItem value="MEDICAL">Medical</SelectItem>
                    <SelectItem value="EARNED">Earned</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Start Date */}
          <FormField
            control={form.control}
            name="startDate"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>Start Date</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-[240px] justify-start text-left">
                      {field.value ? field.value.toLocaleDateString() : <span>Pick a date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value}
                      onSelect={(date) => field.onChange(date)}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* End Date (disabled when half‑day) */}
          <FormField
            control={form.control}
            name="endDate"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>End Date</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-[240px] justify-start text-left"
                      disabled={form.watch('isHalfDay')}
                    >
                      {field.value ? field.value.toLocaleDateString() : <span>Pick a date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value}
                      onSelect={(date) => field.onChange(date)}
                      initialFocus
                      disabled={(date) => form.watch('isHalfDay') && true}
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Half‑Day toggle */}
          <FormField
            control={form.control}
            name="isHalfDay"
            render={({ field }) => (
              <FormItem className="flex items-center space-x-2">
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
                <FormLabel>Half‑Day</FormLabel>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Reason */}
          <FormField
            control={form.control}
            name="reason"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Reason</FormLabel>
                <FormControl>
                  <Textarea placeholder="Explain why you need the leave..." {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Preview */}
          {preview && <p className="text-sm text-muted-foreground">{preview}</p>}

          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? 'Submitting...' : 'Submit Request'}
          </Button>
        </form>
      </Form>
    </div>
  );
}
