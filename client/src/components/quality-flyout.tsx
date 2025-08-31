import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { 
  Clock, 
  User, 
  Calendar,
  CheckCircle2,
  AlertCircle,
  Loader2
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface QualityStep {
  guid: string;
  name: string;
  description?: string;
  status?: string;
  assignee?: string;
  dueDate?: string;
  attributes?: Array<{
    apiName: string;
    name: string;
    value: any;
    fieldType: string;
    required?: boolean;
    editable?: boolean;
  }>;
}

interface QualityProcess {
  guid: string;
  name: string;
  number: string;
  description?: string;
  status: string;
  owner?: {
    fullName: string;
    email: string;
  };
  creator?: {
    fullName: string;
    email: string;
  };
  currentStep?: {
    guid: string;
    name: string;
  };
  targetCompletionDateTime?: string;
  creationDateTime: string;
}

interface QualityFlyoutProps {
  item: QualityProcess;
  arenaSessionId: string;
  arenaGet: (endpoint: string) => Promise<any>;
  formatDate: (date: string) => string;
}

export function QualityFlyout({ 
  item, 
  arenaSessionId, 
  arenaGet, 
  formatDate 
}: QualityFlyoutProps) {

  // Fetch quality process steps
  const { data: stepsData, isLoading: stepsLoading, error: stepsError } = useQuery({
    queryKey: ['quality-process-steps', item.guid],
    queryFn: () => arenaGet(`qualityprocesses/${item.guid}/steps`),
    enabled: !!item.guid && !!arenaSessionId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch step attributes metadata with possible values for dropdowns
  const { data: attributesMetadata, isLoading: attributesLoading } = useQuery({
    queryKey: ['quality-step-attributes-metadata'],
    queryFn: () => arenaGet(`settings/qualityprocesses/steps/attributes?includePossibleValues=true`),
    enabled: !!arenaSessionId,
    staleTime: 30 * 60 * 1000, // 30 minutes - this data changes rarely
  });

  const steps = stepsData?.results || [];
  const attributesMetadataMap = useMemo(() => {
    if (!attributesMetadata?.results) return {};
    return attributesMetadata.results.reduce((acc: any, attr: any) => {
      acc[attr.apiName] = attr;
      return acc;
    }, {});
  }, [attributesMetadata]);

  // Get status color
  const getStatusColor = (status: string) => {
    switch (status?.toUpperCase()) {
      case 'COMPLETED':
      case 'COMPLETE':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'IN_PROGRESS':
      case 'IN-PROGRESS':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'PENDING':
      case 'OPEN':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'CANCELLED':
      case 'CANCELED':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  // Format attribute value for display
  const formatAttributeValue = (attribute: any) => {
    if (!attribute.value) return <span className="text-blue-400 italic text-xs">No value set</span>;
    
    // For dropdown fields, try to show the label instead of value
    const metadata = attributesMetadataMap[attribute.apiName];
    if (metadata?.possibleValues && (attribute.fieldType === 'FIXED_DROP_DOWN' || attribute.fieldType === 'DROP_DOWN')) {
      const option = metadata.possibleValues.find((opt: any) => opt.value === attribute.value);
      return option?.label || option?.name || attribute.value;
    }
    
    return attribute.value;
  };

  if (stepsLoading || attributesLoading) {
    return (
      <div className="flex items-center justify-center h-32">
        <div className="text-center space-y-2">
          <Loader2 className="h-6 w-6 animate-spin mx-auto text-blue-600" />
          <p className="text-gray-600 text-sm">Loading process details...</p>
        </div>
      </div>
    );
  }

  if (stepsError) {
    return (
      <div className="flex items-center justify-center h-32">
        <div className="text-center space-y-2">
          <AlertCircle className="h-6 w-6 mx-auto text-red-600" />
          <p className="text-red-600 text-sm">Failed to load process steps</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full overflow-hidden">
      <ScrollArea className="h-full">
        <div className="p-4 space-y-4">
          {/* Compact Quality Process Header */}
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg p-4">
            <div className="flex items-start justify-between mb-3">
              <div>
                <div className="text-lg font-bold text-gray-900 dark:text-gray-100">{item.number}</div>
                <div className="text-sm text-gray-700 dark:text-gray-300 font-medium">{item.name}</div>
              </div>
              <Badge className={getStatusColor(item.status)} variant="outline">
                {item.status}
              </Badge>
            </div>
            
            {item.description && (
              <p className="text-xs text-gray-600 dark:text-gray-400 mb-3 line-clamp-2">{item.description}</p>
            )}
            
            <div className="grid grid-cols-2 gap-3 text-xs">
              {item.owner && (
                <div className="flex items-center gap-1">
                  <User className="h-3 w-3 text-gray-500 dark:text-gray-400" />
                  <span className="text-gray-700 dark:text-gray-300 truncate">{item.owner.fullName}</span>
                </div>
              )}
              
              {item.targetCompletionDateTime && (
                <div className="flex items-center gap-1">
                  <Calendar className="h-3 w-3 text-gray-500 dark:text-gray-400" />
                  <span className="text-gray-700 dark:text-gray-300">{formatDate(item.targetCompletionDateTime)}</span>
                </div>
              )}
              
              {item.currentStep && (
                <div className="flex items-center gap-1 col-span-2">
                  <Clock className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                  <span className="text-blue-700 dark:text-blue-300 font-medium truncate">Current: {item.currentStep.name}</span>
                </div>
              )}
            </div>
          </div>

          {/* Compact Process Steps */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100">Process Steps</h4>
              <Badge variant="secondary" className="text-xs h-5">
                {steps.length}
              </Badge>
            </div>
            
            <div className="space-y-2">
              {steps.map((step: QualityStep, index: number) => (
                <Card key={step.guid} className="border-blue-100 dark:border-blue-800 bg-blue-50/30 dark:bg-blue-900/10">
                  {/* Compact Step Header */}
                  <CardHeader className="pb-2 pt-3 px-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className={cn(
                          "flex items-center justify-center w-6 h-6 rounded-full text-xs font-semibold",
                          step.status === 'OPEN' 
                            ? "bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-600" 
                            : step.status === 'COMPLETED'
                            ? "bg-green-100 dark:bg-green-900/50 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-600"
                            : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-600"
                        )}>
                          {index + 1}
                        </div>
                        <div>
                          <CardTitle className="text-sm font-semibold">{step.name}</CardTitle>
                          {step.description && (
                            <p className="text-xs text-gray-600 mt-0.5 line-clamp-1">{step.description}</p>
                          )}
                        </div>
                      </div>
                      
                      {step.status && (
                        <Badge className={cn(
                          "px-2 py-0.5 text-xs",
                          getStatusColor(step.status)
                        )} variant="outline">
                          {step.status}
                        </Badge>
                      )}
                    </div>
                  </CardHeader>
                  
                  {/* Compact Step Attributes */}
                  {step.attributes && step.attributes.length > 0 && (
                    <CardContent className="pt-0 pb-3 px-4">
                      <Separator className="mb-2" />
                      <div className="space-y-1.5">
                        {step.attributes.map((attribute, attrIndex) => (
                          <div key={attribute.apiName} className="flex justify-between items-start gap-2">
                            <div className="text-xs font-medium text-gray-700 min-w-0 flex-shrink-0 w-1/3">
                              {attribute.name}
                              {attribute.required && <span className="text-red-500 ml-1">*</span>}
                            </div>
                            <div className="text-xs text-gray-900 min-w-0 flex-1 text-right">
                              {formatAttributeValue(attribute)}
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  )}
                  
                  {/* Empty state for steps without attributes */}
                  {(!step.attributes || step.attributes.length === 0) && (
                    <CardContent className="pt-0 pb-3 px-4">
                      <Separator className="mb-2" />
                      <div className="text-center">
                        <div className="text-blue-400 text-xs italic">
                          No attributes configured
                        </div>
                      </div>
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}