import React, { useState, useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { useArena } from '@/contexts/arena-context';
import { cn } from '@/lib/utils';
import { 
  Save, 
  Edit3, 
  Clock, 
  User, 
  Calendar,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Loader2
} from 'lucide-react';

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

interface QualitySingleViewProps {
  item: QualityProcess;
  currentIndex: number;
  arenaSessionId: string;
  arenaGet: (endpoint: string) => Promise<any>;
  formatDate: (date: string) => string;
}

export function QualitySingleView({ 
  item, 
  currentIndex, 
  arenaSessionId, 
  arenaGet, 
  formatDate 
}: QualitySingleViewProps) {
  const { arenaPut } = useArena();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editingStep, setEditingStep] = useState<string | null>(null);
  const [stepUpdates, setStepUpdates] = useState<Record<string, any>>({});
  const [isUpdating, setIsUpdating] = useState(false);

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

  // Handle step attribute updates
  const handleAttributeChange = (stepGuid: string, attributeApiName: string, value: any) => {
    setStepUpdates(prev => ({
      ...prev,
      [stepGuid]: {
        ...prev[stepGuid],
        [attributeApiName]: value
      }
    }));
  };

  // Save step updates
  const handleSaveStep = async (stepGuid: string) => {
    if (!stepUpdates[stepGuid]) return;

    setIsUpdating(true);
    try {
      const updates = stepUpdates[stepGuid];
      
      // Format the request body with attributes array for user-defined fields
      const updateData = {
        attributes: Object.entries(updates).map(([apiName, value]) => ({
          guid: apiName, // Use the apiName as the guid for user-defined fields
          value: value || '', // Use the user input value or empty string
        })),
      };
      
      // Make PUT request to update step
      await arenaPut(`qualityprocesses/${item.guid}/steps/${stepGuid}`, updateData);
      
      // Clear updates for this step
      setStepUpdates(prev => {
        const newUpdates = { ...prev };
        delete newUpdates[stepGuid];
        return newUpdates;
      });
      
      // Refresh the steps data
      queryClient.invalidateQueries({ queryKey: ['quality-process-steps', item.guid] });
      
      setEditingStep(null);
      
      toast({
        title: "Step Updated",
        description: "Quality process step has been successfully updated.",
      });
    } catch (error) {
      console.error('Failed to update step:', error);
      toast({
        title: "Update Failed",
        description: error instanceof Error ? error.message : "Failed to update step",
        variant: "destructive",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  // Cancel editing
  const handleCancelEdit = (stepGuid: string) => {
    setStepUpdates(prev => {
      const newUpdates = { ...prev };
      delete newUpdates[stepGuid];
      return newUpdates;
    });
    setEditingStep(null);
  };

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

  // Render attribute input based on field type
  const renderAttributeInput = (step: QualityStep, attribute: any, stepGuid: string) => {
    const currentValue = stepUpdates[stepGuid]?.[attribute.apiName] ?? attribute.value;
    const isEditing = editingStep === stepGuid;
    
    // Get metadata for this attribute to access possible values for dropdowns
    const attributeMetadata = attributesMetadataMap[attribute.apiName];

    if (!isEditing) {
      return (
        <div className="text-sm text-gray-900">
          {currentValue || '-'}
        </div>
      );
    }

    switch (attribute.fieldType) {
      case 'MULTI_LINE_TEXT':
        return (
          <Textarea
            value={currentValue || ''}
            onChange={(e) => handleAttributeChange(stepGuid, attribute.apiName, e.target.value)}
            placeholder={`Enter ${attribute.name.toLowerCase()}...`}
            className="min-h-[100px] resize-none border-gray-200 focus:border-blue-400 focus:ring-blue-400 rounded-lg"
          />
        );
      
      case 'SINGLE_LINE_TEXT':
        return (
          <Input
            value={currentValue || ''}
            onChange={(e) => handleAttributeChange(stepGuid, attribute.apiName, e.target.value)}
            placeholder={`Enter ${attribute.name.toLowerCase()}...`}
            className="border-gray-200 focus:border-blue-400 focus:ring-blue-400 rounded-lg"
          />
        );
      
      case 'FIXED_DROP_DOWN':
      case 'DROP_DOWN':
        // Use possible values from metadata if available, fallback to attribute data
        const possibleValues = attributeMetadata?.possibleValues || attribute.possibleValues || [];
        return (
          <Select 
            value={currentValue || ''} 
            onValueChange={(value) => handleAttributeChange(stepGuid, attribute.apiName, value)}
          >
            <SelectTrigger className="border-gray-200 focus:border-blue-400 focus:ring-blue-400 rounded-lg">
              <SelectValue placeholder={`Select ${attribute.name.toLowerCase()}...`} />
            </SelectTrigger>
            <SelectContent className="max-h-60">
              {possibleValues.map((option: any) => (
                <SelectItem key={option.value || option} value={option.value || option}>
                  {option.label || option.name || option.value || option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      
      case 'DATE':
        return (
          <Input
            type="date"
            value={currentValue ? currentValue.split('T')[0] : ''}
            onChange={(e) => handleAttributeChange(stepGuid, attribute.apiName, e.target.value)}
            className="border-gray-200 focus:border-blue-400 focus:ring-blue-400 rounded-lg"
          />
        );
      
      case 'NUMBER':
      case 'CURRENCY':
        return (
          <Input
            type="number"
            value={currentValue || ''}
            onChange={(e) => handleAttributeChange(stepGuid, attribute.apiName, e.target.value)}
            placeholder={`Enter ${attribute.name.toLowerCase()}...`}
            className="border-gray-200 focus:border-blue-400 focus:ring-blue-400 rounded-lg"
          />
        );
      
      case 'EMAIL':
        return (
          <Input
            type="email"
            value={currentValue || ''}
            onChange={(e) => handleAttributeChange(stepGuid, attribute.apiName, e.target.value)}
            placeholder={`Enter ${attribute.name.toLowerCase()}...`}
            className="border-gray-200 focus:border-blue-400 focus:ring-blue-400 rounded-lg"
          />
        );
      
      default:
        return (
          <Input
            value={currentValue || ''}
            onChange={(e) => handleAttributeChange(stepGuid, attribute.apiName, e.target.value)}
            placeholder={`Enter ${attribute.name.toLowerCase()}...`}
            className="border-gray-200 focus:border-blue-400 focus:ring-blue-400 rounded-lg"
          />
        );
    }
  };

  if (stepsLoading || attributesLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-blue-600" />
          <p className="text-gray-600">Loading quality process steps...</p>
        </div>
      </div>
    );
  }

  if (stepsError) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center space-y-4">
          <AlertCircle className="h-8 w-8 mx-auto text-red-600" />
          <p className="text-red-600">Failed to load quality process steps</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full overflow-hidden">
      <ScrollArea className="h-full">
        <div className="p-6 space-y-6">
          {/* Quality Process Header */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <div>
                  <div className="text-xl font-bold">{item.number}</div>
                  <div className="text-lg text-gray-600">{item.name}</div>
                </div>
                <Badge className={getStatusColor(item.status)}>
                  {item.status}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {item.description && (
                <div>
                  <Label className="text-sm font-medium text-gray-500">Description</Label>
                  <p className="text-sm text-gray-900 mt-1">{item.description}</p>
                </div>
              )}
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {item.owner && (
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-gray-500" />
                    <div>
                      <div className="text-sm font-medium">{item.owner.fullName}</div>
                      <div className="text-xs text-gray-500">{item.owner.email}</div>
                    </div>
                  </div>
                )}
                
                {item.targetCompletionDateTime && (
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-gray-500" />
                    <div className="text-sm">
                      Target: {formatDate(item.targetCompletionDateTime)}
                    </div>
                  </div>
                )}
              </div>
              
              {item.currentStep && (
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-blue-600" />
                  <div className="text-sm">
                    Current Step: <span className="font-medium">{item.currentStep.name}</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quality Process Steps */}
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-semibold text-gray-900">Process Steps</h3>
              <Badge variant="secondary" className="text-xs">
                {steps.length} {steps.length === 1 ? 'Step' : 'Steps'}
              </Badge>
            </div>
            
            <div className="space-y-6">
              {steps.map((step: QualityStep, index: number) => (
                <Card key={step.guid} className={cn(
                  "relative transition-all duration-200 border",
                  editingStep === step.guid 
                    ? "border-blue-300 bg-blue-50 shadow-lg" 
                    : "border-blue-100 hover:border-blue-200 hover:shadow-md bg-blue-50/20"
                )}>
                  {/* Step Header */}
                  <div className="px-6 py-4 border-b border-blue-100">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className={cn(
                          "flex items-center justify-center w-10 h-10 rounded-full text-sm font-semibold",
                          step.status === 'OPEN' 
                            ? "bg-blue-100 text-blue-700 border-2 border-blue-200" 
                            : step.status === 'COMPLETED'
                            ? "bg-green-100 text-green-700 border-2 border-green-200"
                            : "bg-gray-100 text-gray-600 border-2 border-gray-200"
                        )}>
                          {index + 1}
                        </div>
                        <div>
                          <h4 className="text-lg font-semibold text-gray-900">{step.name}</h4>
                          {step.description && (
                            <p className="text-sm text-gray-600 mt-1 max-w-2xl">{step.description}</p>
                          )}
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-3">
                        {step.status && (
                          <Badge className={cn(
                            "px-3 py-1 text-xs font-medium",
                            getStatusColor(step.status)
                          )} variant="outline">
                            {step.status}
                          </Badge>
                        )}
                        
                        {editingStep === step.guid ? (
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              onClick={() => handleSaveStep(step.guid)}
                              disabled={isUpdating || !stepUpdates[step.guid]}
                              className="bg-green-600 hover:bg-green-700 text-white"
                            >
                              {isUpdating ? (
                                <>
                                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                  Saving...
                                </>
                              ) : (
                                <>
                                  <Save className="h-4 w-4 mr-2" />
                                  Save
                                </>
                              )}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleCancelEdit(step.guid)}
                              disabled={isUpdating}
                              className="border-blue-200 hover:bg-blue-50"
                            >
                              <XCircle className="h-4 w-4 mr-2" />
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingStep(step.guid)}
                            className="border-blue-200 text-blue-600 hover:bg-blue-50 hover:border-blue-300"
                          >
                            <Edit3 className="h-4 w-4 mr-2" />
                            Edit
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  {/* Step Attributes */}
                  {step.attributes && step.attributes.length > 0 && (
                    <div className="px-6 py-6">
                      <div className="space-y-6">
                        {step.attributes.map((attribute, attrIndex) => (
                          <div key={attribute.apiName} className={cn(
                            "group",
                            attrIndex > 0 && "pt-6 border-t border-blue-100"
                          )}>
                            <div className="flex flex-col space-y-3">
                              <div className="flex items-center justify-between">
                                <Label className="text-sm font-semibold text-gray-800 flex items-center gap-2">
                                  {attribute.name}
                                  {attribute.required && (
                                    <span className="text-red-500 text-xs">Required</span>
                                  )}
                                </Label>
                                {editingStep === step.guid && (
                                  <Badge variant="secondary" className="text-xs">
                                    {attribute.fieldType.replace('_', ' ').toLowerCase()}
                                  </Badge>
                                )}
                              </div>
                              
                              <div className={cn(
                                "transition-all duration-200",
                                editingStep === step.guid 
                                  ? "transform scale-[1.02]" 
                                  : ""
                              )}>
                                {editingStep === step.guid ? (
                                  <div className="bg-white p-4 rounded-lg border border-blue-200 shadow-sm">
                                    {renderAttributeInput(step, attribute, step.guid)}
                                  </div>
                                ) : (
                                  <div className="bg-blue-50/50 p-4 rounded-lg border border-blue-100">
                                    <div className="text-sm text-gray-900 min-h-[1.5rem] whitespace-pre-wrap">
                                      {attribute.value || <span className="text-blue-400 italic">No value set</span>}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {/* Empty state for steps without attributes */}
                  {(!step.attributes || step.attributes.length === 0) && (
                    <div className="px-6 py-8 text-center">
                      <div className="text-blue-400 text-sm">
                        No attributes configured for this step
                      </div>
                    </div>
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