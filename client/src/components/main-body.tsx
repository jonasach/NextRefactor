import React from 'react';
import { useArena } from '@/contexts/arena-context';
import { FormOutput } from '@/components/output-modes/form-output';
import { FileOutput } from '@/components/output-modes/file-output';
import { UrlOutput } from '@/components/output-modes/url-output';
import { CalendarOutput } from '@/components/output-modes/calendar-output';
import { RawOutput } from '@/components/output-modes/raw-output';
import { TypeFieldFix } from '@/components/output-modes/type-field-fix';
import { TableOutputRouter } from '@/components/output-modes/table-output-router';
import { WebHooksOutput } from '@/components/output-modes/webhooks-output';

export function MainBody() {
  const { selectedItemWorld, selectedGUID } = useArena();

  // Calendar output, TypeFieldFix, TableOutput, and WebHooksOutput don't require a selectedGUID initially
  if (!selectedItemWorld || (!selectedGUID && selectedItemWorld?.outputPage !== 'CalendarOutput' && selectedItemWorld?.outputPage !== 'TypeFieldFix' && selectedItemWorld?.outputPage !== 'TableOutput' && selectedItemWorld?.outputPage !== 'WebHooksOutput')) {
    return (
      <div className="h-full flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-blue-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
        <div className="text-center">
          <div className="h-16 w-16 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center mx-auto mb-4">
            <svg className="h-8 w-8 text-blue-500 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h3 className="text-lg font-bold text-blue-800 dark:text-blue-300 mb-2">Select an Item</h3>
          <p className="text-blue-600 dark:text-blue-400 font-medium">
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
      
      case 'TypeFieldFix':
        return <TypeFieldFix />;
      
      case 'TableOutput':
        return <TableOutputRouter />;
      
      case 'WebHooksOutput':
        return <WebHooksOutput />;
      
      default:
        return <FormOutput />;
    }
  };

  return (
    <div className="h-full w-full flex flex-col overflow-hidden bg-gradient-to-br from-white to-blue-50 dark:from-gray-900 dark:to-gray-800">
      {renderOutputMode()}
    </div>
  );
}