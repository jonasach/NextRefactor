import React from 'react';
import { AuditCalendar } from './audit-calendar';
import { useArena } from '@/contexts/arena-context';

export function CalendarOutput() {
  const { selectedItemWorld } = useArena();
  
  return (
    <AuditCalendar 
      className="h-full" 
      templateGuid={selectedItemWorld?.templateGuid}
    />
  );
}