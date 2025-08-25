import React from 'react';
import { useArena } from '@/contexts/arena-context';
import { FormOutput } from '@/components/output-modes/form-output';
import { FileOutput } from '@/components/output-modes/file-output';
import { UrlOutput } from '@/components/output-modes/url-output';
import { CalendarOutput } from '@/components/output-modes/calendar-output';
import { RawOutput } from '@/components/output-modes/raw-output';

export function MainBody() {
  const { selectedItemWorld, selectedGUID } = useArena();

  if (!selectedItemWorld || !selectedGUID) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <h3 className="text-lg font-semibold mb-2">Select an Item</h3>
          <p className="text-muted-foreground">
            Choose an item from the list to view its details
          </p>
        </div>
      </div>
    );
  }

  const renderOutputMode = () => {
    switch (selectedItemWorld.outputPage) {
      case 'FormOutput':
      case 'FormOutputDefault':
        return <FormOutput />;
      
      case 'FileOutput':
        return <FileOutput />;
      
      case 'UrlOutput':
        return <UrlOutput />;
      
      case 'CalendarOutput':
        return <CalendarOutput />;
      
      case 'RawOutput':
        return <RawOutput />;
      
      default:
        return <FormOutput />;
    }
  };

  return (
    <div className="h-full flex flex-col">
      {renderOutputMode()}
    </div>
  );
}