import React from 'react';
import { cn } from '@/lib/utils';

interface WorkflowProgressMonitorProps {
  currentStatus?: string;
  className?: string;
}

// Fixed workflow steps in order
const WORKFLOW_STEPS = [
  { key: 'OPEN_AND_UNLOCKED', label: 'Open' },
  { key: 'SUBMITTED', label: 'Submitted' },
  { key: 'SUBMITTED_FOR_APPROVAL', label: 'For Approval' },
  { key: 'EFFECTIVE', label: 'Effective' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'CANCELED', label: 'Canceled' }
];

export function WorkflowProgressMonitor({ currentStatus, className }: WorkflowProgressMonitorProps) {
  // Find current step index
  const currentStepIndex = WORKFLOW_STEPS.findIndex(step => 
    step.key === currentStatus || 
    step.key.replace('_', ' ') === currentStatus?.replace('_', ' ')
  );

  const isCanceled = currentStatus === 'CANCELED' || currentStatus === 'CANCELLED';

  return (
    <div className={cn("flex items-center gap-1", className)} data-testid="workflow-progress-monitor">
      {WORKFLOW_STEPS.map((step, index) => {
        const isCurrentStep = index === currentStepIndex;
        const isCompletedStep = index < currentStepIndex && !isCanceled;
        const isCanceledStep = step.key === 'CANCELED' && isCanceled;
        
        // Don't show canceled step unless the item is actually canceled
        if (step.key === 'CANCELED' && !isCanceled) {
          return null;
        }

        return (
          <div key={step.key} className="flex items-center">
            {/* Step Circle */}
            <div
              className={cn(
                "w-3 h-3 rounded-full border-2 flex items-center justify-center",
                {
                  // Completed steps - green
                  "bg-green-500 border-green-500": isCompletedStep,
                  // Current step - blue  
                  "bg-blue-500 border-blue-500": isCurrentStep && !isCanceledStep,
                  // Canceled step - red
                  "bg-red-500 border-red-500": isCanceledStep,
                  // Future steps - gray
                  "bg-gray-200 border-gray-300 dark:bg-gray-700 dark:border-gray-600": 
                    !isCompletedStep && !isCurrentStep && !isCanceledStep
                }
              )}
              title={step.label}
            />
            
            {/* Connector Line - only show if not the last visible step */}
            {index < WORKFLOW_STEPS.length - 1 && 
             !(step.key === 'COMPLETED' && !isCanceled) && // Don't show line after completed if not canceled
             !(index === WORKFLOW_STEPS.length - 2 && !isCanceled) // Don't show line before canceled if not canceled
            && (
              <div
                className={cn(
                  "h-0.5 w-4",
                  {
                    // Line is green if the next step is completed or current
                    "bg-green-500": index < currentStepIndex && !isCanceled,
                    // Line is blue if connecting to current step
                    "bg-blue-500": index === currentStepIndex - 1 && !isCanceled,
                    // Line is red if going to canceled
                    "bg-red-500": isCanceled && index >= currentStepIndex - 1,
                    // Default gray for future connections
                    "bg-gray-300 dark:bg-gray-600": index >= currentStepIndex && !isCanceled
                  }
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}