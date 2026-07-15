"use client";

import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import ResignationForm from '@/components/staff/ResignationForm';

// simple event bus for cross-component communication
const bus = new EventTarget();

export function triggerOpen() {
  bus.dispatchEvent(new CustomEvent('open-resign-form'));
}

export function triggerClose() {
  bus.dispatchEvent(new CustomEvent('close-resign-form'));
}

export function ResignFormButton({ label = 'Resign Form', role, position }: { label?: string; role?: string | null; position?: string | null }) {
  // show for HR and admin roles, plus managers and employees when applicable
  const normalizedPosition = typeof position === 'string' ? position.trim().toLowerCase() : '';
  const allowed = !role || ['EMPLOYEE', 'MANAGER', 'HR_ADMIN', 'HR_HOD', 'SUPER_ADMIN'].includes(role) || normalizedPosition === 'hr manager';
  if (!allowed) return null;

  return (
    <div className="flex justify-center">
      <div className="max-w-md w-full text-center mt-4">
        <Button
          type="button"
          variant="secondary"
          size="lg"
          className="shadow-lg px-12 py-3 w-full"
          onClick={() => triggerOpen()}
          aria-label="Toggle Resign Form"
        >
          {label}
        </Button>
      </div>
    </div>
  );
}

export default function ResignationFormContainer() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const openListener = () => setOpen(true);
    const closeListener = () => setOpen(false);
    bus.addEventListener('open-resign-form', openListener as EventListener);
    bus.addEventListener('close-resign-form', closeListener as EventListener);
    return () => {
      bus.removeEventListener('open-resign-form', openListener as EventListener);
      bus.removeEventListener('close-resign-form', closeListener as EventListener);
    };
  }, []);

  // when opened, scroll the form into view
  useEffect(() => {
    if (open) {
      setTimeout(() => {
        const el = document.getElementById('resign-form');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        const input = document.getElementById('resignationDate') as HTMLInputElement | null;
        if (input) input.focus();
      }, 80);
    }
  }, [open]);

  return (
    <div className="w-full">
      {open && (
        <div id="resign-form" className="max-w-3xl mx-auto mt-6">
          <ResignationForm onCancel={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}
