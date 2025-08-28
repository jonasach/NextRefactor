import React, { useState } from 'react';
import { AuditCalendar } from './audit-calendar';
import { EventListView } from './event-list-view';
import { useArena } from '@/contexts/arena-context';
import { Button } from '@/components/ui/button';
import { CalendarIcon, List } from 'lucide-react';

export function CalendarOutput() {
  const { selectedItemWorld, selectedGUID } = useArena();
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  
  // If we're showing templates (from Audit Calendar), use selectedGUID as templateGuid
  // Otherwise, use the templateGuid from selectedItemWorld
  const templateGuid = selectedItemWorld?.arenaEndPoint === 'settings/qualityprocesses/templates' 
    ? selectedGUID 
    : selectedItemWorld?.templateGuid;
  
  return (
    <div className="h-full w-full flex flex-col overflow-hidden">
      {/* View Toggle Header */}
      <div className="flex items-center justify-between p-4 border-b bg-white dark:bg-gray-900 flex-shrink-0">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
          Event Calendar
        </h2>
        <div className="flex items-center gap-2">
          <Button
            variant={viewMode === 'calendar' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setViewMode('calendar')}
            className="flex items-center gap-2"
            data-testid="button-calendar-view"
          >
            <CalendarIcon className="h-4 w-4" />
            Calendar
          </Button>
          <Button
            variant={viewMode === 'list' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setViewMode('list')}
            className="flex items-center gap-2"
            data-testid="button-list-view"
          >
            <List className="h-4 w-4" />
            List
          </Button>
        </div>
      </div>
      
      {/* View Content */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {viewMode === 'calendar' ? (
          <AuditCalendar 
            className="h-full w-full" 
            templateGuid={templateGuid}
          />
        ) : (
          <EventListView 
            className="h-full w-full" 
            templateGuid={templateGuid}
          />
        )}
      </div>
    </div>
  );
}