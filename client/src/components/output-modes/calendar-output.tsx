import React from 'react';
import { AuditCalendar } from './audit-calendar';
import { useArena } from '@/contexts/arena-context';

export function CalendarOutput() {
  const { selectedItemWorld, selectedGUID } = useArena();
  
  // If we're showing templates (from Audit Calendar), use selectedGUID as templateGuid
  // Otherwise, use the templateGuid from selectedItemWorld
  const templateGuid = selectedItemWorld?.arenaEndPoint === 'settings/qualityprocesses/templates' 
    ? selectedGUID 
    : selectedItemWorld?.templateGuid;
  
  return (
    <AuditCalendar 
      className="h-full w-full" 
      templateGuid={templateGuid}
    />
  );
}