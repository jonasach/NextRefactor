import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from '@/components/ui/command';
import { Check, ChevronsUpDown } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Package, Info, FileText, Edit3, Save, X, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import WhereUsedSection from '@/components/where-used-section';

interface ArenaItem {
  guid: string;
  number?: string;
  name?: string;
  title?: string;
  description?: string;
  status?: string;
  category?: {
    name: string;
    guid: string;
  } | string;
  creator?: {
    fullName: string;
    email: string;
  };
  creationDateTime?: string;
  effectiveDateTime?: string;
  revisionNumber?: string;
  revisionStatus?: string;
  lifecyclePhase?: {
    name: string;
    guid: string;
  };
  assemblyType?: string;
  inAssembly?: boolean;
}

interface SingleItemViewProps {
  item: ArenaItem;
  currentIndex: number;
  arenaSessionId: string | null;
  arenaGet: (endpoint: string) => Promise<any>;
  formatDate: (date: string | undefined) => string;
  isEditMode?: boolean;
}

export default function SingleItemView({ 
  item, 
  currentIndex, 
  arenaSessionId: propSessionId, 
  arenaGet, 
  formatDate,
  isEditMode: propIsEditMode = false
}: SingleItemViewProps) {
  const { toast } = useToast();
  
  // Use the passed session ID or get from localStorage as fallback
  const arenaSessionId = propSessionId || (() => {
    try {
      const user = localStorage.getItem('user');
      if (user) {
        const parsed = JSON.parse(user);
        return parsed.arenaSessionId;
      }
    } catch (error) {
      console.error('Error parsing user from localStorage:', error);
    }
    return null;
  })();
  
  // Edit state management
  const [localEditMode, setLocalEditMode] = useState(false);
  const isEditMode = propIsEditMode || localEditMode;
  const [editedAttributes, setEditedAttributes] = useState<{[key: string]: any}>({});
  const [hasChanges, setHasChanges] = useState(false);
  
  // Fetch detailed item information
  const { data: itemDetail, isLoading: isDetailLoading } = useQuery({
    queryKey: ['arena-item-detail', item.guid],
    queryFn: async () => {
      if (!arenaSessionId) return null;
      try {
        const result = await arenaGet(`items/${item.guid}?includeEmptyAdditionalAttributes=true`);
        console.log('SingleItemView: Fetched item detail:', result);
        return result;
      } catch (error) {
        console.error('Failed to fetch item details:', error);
        return null;
      }
    },
    enabled: !!item.guid && !!arenaSessionId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch item image/thumbnail
  const { data: itemImage, isLoading: isImageLoading } = useQuery({
    queryKey: ['arena-item-image', item.guid],
    queryFn: async () => {
      if (!arenaSessionId) return null;
      
      // Use the correct Arena thumbnail endpoint
      console.log(`Using Arena thumbnail endpoint: items/${item.guid}/image/content`);
      return `/api/arena/thumbnail/${item.guid}?sessionId=${arenaSessionId}`;
    },
    enabled: !!item.guid && !!arenaSessionId,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });

  const detail = itemDetail || item;
  
  // Fetch category attributes for dropdowns when editing
  const { data: categoryAttributes } = useQuery({
    queryKey: ['arena-category-attributes', detail.category?.guid],
    queryFn: async () => {
      if (!arenaSessionId || !detail.category?.guid) return null;
      try {
        const result = await arenaGet(`category/${detail.category.guid}/attributes`);
        return result;
      } catch (error) {
        console.error('Failed to fetch category attributes:', error);
        // Return a fallback structure with empty possibleValues
        return { results: [] };
      }
    },
    enabled: !!item.guid && !!arenaSessionId && !!detail.category?.guid && isEditMode,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
  
  // Handle attribute changes
  const handleAttributeChange = (attrGuid: string, newValue: any) => {
    setEditedAttributes(prev => ({
      ...prev,
      [attrGuid]: newValue
    }));
    setHasChanges(true);
  };
  
  // Save mutation
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!item.guid || Object.keys(editedAttributes).length === 0) return;
      
      // Check if item needs working revision (Arena revision system)
      let targetGuid = item.guid;
      if (item.revisionStatus && item.revisionStatus !== 'WORKING') {
        console.log(`Item ${item.guid} is ${item.revisionStatus}, finding working revision...`);
        try {
          const revisionsResponse = await arenaGet(`items/${item.guid}/revisions`);
          const workingRevision = revisionsResponse.results?.find((rev: any) => rev.revisionStatus === 'WORKING');
          if (workingRevision) {
            targetGuid = workingRevision.guid;
            console.log(`Found working revision GUID: ${targetGuid}`);
          } else {
            throw new Error('No working revision found for this item');
          }
        } catch (error) {
          console.error('Failed to find working revision:', error);
          throw new Error('Cannot edit this item: no working revision available');
        }
      }
      
      // Prepare attributes for API (only guid and value)
      const attributesToUpdate = Object.entries(editedAttributes).map(([guid, value]) => ({
        guid,
        value
      }));
      
      console.log(`Updating item ${targetGuid} with:`, JSON.stringify({ additionalAttributes: attributesToUpdate }, null, 2));
      
      const response = await apiRequest(`/api/arena/items/${targetGuid}`, {
        method: 'PUT',
        body: JSON.stringify({ additionalAttributes: attributesToUpdate })
      });
      
      return response;
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Item updated successfully",
      });
      
      // Clear edited state and exit edit mode
      setEditedAttributes({});
      setHasChanges(false);
      setLocalEditMode(false);
      
      // Refresh the item data
      queryClient.invalidateQueries({ queryKey: ['arena-item-detail', item.guid] });
    },
    onError: (error: any) => {
      console.error('Save failed:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to update item",
        variant: "destructive",
      });
    },
  });
  
  // Get current value for an attribute (edited or original)
  const getCurrentValue = (attr: any) => {
    if (editedAttributes[attr.guid] !== undefined) {
      return editedAttributes[attr.guid];
    }
    return attr.value;
  };
  
  // Render editable field
  const renderEditableField = (attr: any) => {
    const currentValue = getCurrentValue(attr);
    
    // For dropdowns, get all possible values from category attributes
    let possibleValues = [];
    
    if (categoryAttributes?.results) {
      const categoryAttr = categoryAttributes.results.find((ca: any) => ca.guid === attr.guid);
      if (categoryAttr?.possibleValues && Array.isArray(categoryAttr.possibleValues)) {
        possibleValues = categoryAttr.possibleValues;
      }
    }
    
    // If no category attributes available, create a comprehensive list from current values plus common options
    if (possibleValues.length === 0 && attr.fieldType === 'FIXED_DROP_DOWN') {
      // For multi-select fields, we need to ensure all current values are available as options
      if (attr.multiSelect && Array.isArray(attr.value)) {
        possibleValues = attr.value.map((val: string) => ({ value: val }));
        
        // Add common values for known fields based on the logs
        if (attr.name === 'Commodity Code') {
          const allOptions = ['PHARMACY', 'WATER', 'CHEMICAL', 'VIAL'];
          allOptions.forEach(option => {
            if (!possibleValues.find(p => p.value === option)) {
              possibleValues.push({ value: option });
            }
          });
        } else if (attr.name === 'Secondary Divisions') {
          const allOptions = ['MIBR', 'PETNET INDIA', 'PETNET SPECT', 'PSF'];
          allOptions.forEach(option => {
            if (!possibleValues.find(p => p.value === option)) {
              possibleValues.push({ value: option });
            }
          });
        }
      }
    }
    
    switch (attr.fieldType) {
      case 'MULTI_LINE_TEXT':
        return (
          <Textarea
            value={currentValue === '(blank)' || !currentValue ? '' : currentValue}
            onChange={(e) => handleAttributeChange(attr.guid, e.target.value)}
            className="text-sm min-h-[60px]"
            placeholder="Enter text..."
          />
        );
        
      case 'BOOLEAN':
        return (
          <div className="flex items-center space-x-2">
            <Checkbox
              checked={currentValue === 'true'}
              onCheckedChange={(checked) => handleAttributeChange(attr.guid, checked ? 'true' : 'false')}
            />
            <span className="text-sm">{currentValue === 'true' ? 'Yes' : 'No'}</span>
          </div>
        );
        
      case 'FIXED_DROP_DOWN':
        if (attr.multiSelect) {
          const selectedValues = Array.isArray(currentValue) ? currentValue : 
            (typeof currentValue === 'string' && currentValue !== '(blank)' && currentValue) ? 
            currentValue.split(';') : [];
          
          return (
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  className="w-full justify-between text-left font-normal"
                >
                  {selectedValues.length > 0 ? (
                    <div className="flex flex-wrap gap-1 max-w-[200px]">
                      {selectedValues.slice(0, 2).map((value: string) => (
                        <Badge key={value} variant="secondary" className="text-xs">
                          {value}
                        </Badge>
                      ))}
                      {selectedValues.length > 2 && (
                        <Badge variant="secondary" className="text-xs">
                          +{selectedValues.length - 2} more
                        </Badge>
                      )}
                    </div>
                  ) : (
                    "Select options..."
                  )}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[300px] p-0">
                <Command>
                  <CommandInput placeholder="Search options..." />
                  <CommandEmpty>No options found.</CommandEmpty>
                  <CommandGroup className="max-h-[200px] overflow-auto">
                    {possibleValues.map((option: any) => {
                      const optionValue = typeof option === 'string' ? option : (option.value || option.name || option);
                      const isSelected = selectedValues.includes(optionValue);
                      return (
                        <CommandItem
                          key={optionValue}
                          onSelect={() => {
                            let newValues;
                            if (isSelected) {
                              newValues = selectedValues.filter((v: string) => v !== optionValue);
                            } else {
                              newValues = [...selectedValues, optionValue];
                            }
                            handleAttributeChange(attr.guid, newValues);
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              isSelected ? "opacity-100" : "opacity-0"
                            )}
                          />
                          {optionValue}
                        </CommandItem>
                      );
                    })}
                  </CommandGroup>
                </Command>
              </PopoverContent>
            </Popover>
          );
        } else {
          return (
            <Select
              value={currentValue === '(blank)' ? '' : currentValue || ''}
              onValueChange={(value) => handleAttributeChange(attr.guid, value)}
            >
              <SelectTrigger className="text-sm">
                <SelectValue placeholder="Select option..." />
              </SelectTrigger>
              <SelectContent>
                {possibleValues.length > 0 ? (
                  possibleValues.map((option: any) => {
                    const optionValue = typeof option === 'string' ? option : (option.value || option.name || option);
                    return (
                      <SelectItem key={optionValue} value={optionValue}>
                        {optionValue}
                      </SelectItem>
                    );
                  })
                ) : (
                  <SelectItem value="none" disabled>No options available</SelectItem>
                )}
              </SelectContent>
            </Select>
          );
        }
        
      default:
        return (
          <Input
            value={currentValue === '(blank)' || !currentValue ? '' : currentValue}
            onChange={(e) => handleAttributeChange(attr.guid, e.target.value)}
            className="text-sm"
            placeholder="Enter value..."
          />
        );
    }
  };
  
  // Render display field
  const renderDisplayField = (attr: any) => {
    const value = attr.value;
    
    if (attr.fieldType === 'MULTI_LINE_TEXT') {
      return (
        <p className="text-sm bg-white p-2 rounded border border-purple-200 whitespace-pre-wrap max-h-20 overflow-y-auto">
          {value === '(blank)' || !value ? 'No value' : value}
        </p>
      );
    } else if (attr.fieldType === 'BOOLEAN') {
      return (
        <Badge variant={value === 'true' ? 'default' : 'secondary'} className="text-xs">
          {value === 'true' ? 'Yes' : value === 'false' ? 'No' : value || 'N/A'}
        </Badge>
      );
    } else if (attr.fieldType === 'FIXED_DROP_DOWN' && Array.isArray(value)) {
      return (
        <div className="flex flex-wrap gap-1">
          {value.map((val: string, idx: number) => (
            <Badge key={idx} variant="outline" className="text-xs border-purple-300 text-purple-700 bg-purple-50">
              {val}
            </Badge>
          ))}
        </div>
      );
    } else {
      return (
        <p className="text-sm bg-white p-1 px-2 rounded border border-purple-200">
          {value === '(blank)' || !value ? 'No value' : value}
        </p>
      );
    }
  };

  return (
    <ScrollArea className="flex-1">
      <div className="p-6 space-y-4">
        {isDetailLoading ? (
          <div className="space-y-4">
            {/* Loading skeleton */}
            <div className="flex items-start gap-3 mb-6">
              <div className="w-12 h-12 bg-gray-200 rounded animate-pulse"></div>
              <div className="flex-1 space-y-2">
                <div className="h-6 bg-gray-200 rounded animate-pulse w-3/4"></div>
                <div className="h-4 bg-gray-200 rounded animate-pulse w-1/2"></div>
              </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="h-48 bg-gray-200 rounded animate-pulse"></div>
                <div className="h-32 bg-gray-200 rounded animate-pulse"></div>
              </div>
              <div className="space-y-4">
                <div className="h-48 bg-gray-200 rounded animate-pulse"></div>
                <div className="h-32 bg-gray-200 rounded animate-pulse"></div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Main Header with Thumbnail */}
            <div className="flex items-start gap-6 mb-6">
              {/* Thumbnail - Top Left */}
              <div className="flex-shrink-0">
                {isImageLoading ? (
                  <div className="w-[200px] h-[200px] bg-gray-200 rounded-lg animate-pulse"></div>
                ) : (itemImage || detail.imageUrl || detail.image || detail.thumbnail) ? (
                  <img 
                    src={itemImage || detail.imageUrl || detail.image || detail.thumbnail} 
                    alt={item.name || 'Item image'}
                    className="w-[200px] h-[200px] object-cover rounded-lg border"
                    onError={(e) => {
                      console.log('Image failed to load:', itemImage || detail.imageUrl || detail.image || detail.thumbnail);
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                ) : (
                  <div className="w-[200px] h-[200px] bg-gray-50 border-2 border-dashed border-gray-200 rounded-lg flex items-center justify-center">
                    <div className="text-center">
                      <Package className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                      <div className="text-xs text-gray-500">No image available</div>
                    </div>
                  </div>
                )}
              </div>
              
              {/* Header Info */}
              <div className="flex-1">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 bg-blue-100 rounded flex items-center justify-center flex-shrink-0">
                      <Package className="h-6 w-6 text-blue-600" />
                    </div>
                    <div className="flex-1">
                      <h1 className="text-xl font-bold text-blue-600">
                        {item.name || item.title || 'Unnamed Item'}
                      </h1>
                      <p className="text-sm text-muted-foreground mt-1">
                        {typeof item.category === 'object' ? item.category?.name : item.category || 'No category'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-foreground">{currentIndex + 1}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Two Column Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left Column - Basic Information with Status */}
              <div className="space-y-4">
                <Card className="bg-blue-50 border-blue-200">
                  <CardHeader className="pb-3 bg-blue-100 border-b border-blue-200">
                    <CardTitle className="text-base text-blue-800 flex items-center gap-2">
                      <Info className="h-4 w-4" />
                      Basic Information
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4 space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-semibold text-blue-700">Number:</label>
                        <p className="text-sm font-medium text-blue-600">{item.number || 'N/A'}</p>
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-blue-700">Name:</label>
                        <p className="text-sm font-medium">{item.name || 'N/A'}</p>
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-blue-700">Description:</label>
                      <p className="text-sm">{detail.description || item.description || 'No description available'}</p>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-blue-700">Category:</label>
                      <p className="text-sm">{typeof item.category === 'object' ? item.category?.name : item.category || 'N/A'}</p>
                    </div>
                    <div className="border-t border-blue-200 pt-4 mt-4">
                      <div className="space-y-3">
                        <div>
                          <label className="text-xs font-semibold text-blue-700">Status:</label>
                          <div className="mt-1">
                            {item.revisionStatus && (
                              <Badge variant="outline" className="text-xs border-blue-300 text-blue-700 bg-blue-50">
                                {item.revisionStatus}
                              </Badge>
                            )}
                          </div>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-blue-700">Lifecycle Phase:</label>
                          <div className="mt-1">
                            {item.lifecyclePhase && (
                              <Badge 
                                variant="outline" 
                                className={cn(
                                  "text-xs",
                                  (item.lifecyclePhase.name.toLowerCase().includes('production') || 
                                   item.lifecyclePhase.name.toLowerCase().includes('released')) && "border-green-500 text-green-700 bg-green-50",
                                  item.lifecyclePhase.name.toLowerCase().includes('design') && "border-blue-500 text-blue-700 bg-blue-50",
                                  (item.lifecyclePhase.name.toLowerCase().includes('unreleased') || 
                                   item.lifecyclePhase.name.toLowerCase().includes('pending') ||
                                   item.lifecyclePhase.name.toLowerCase().includes('draft')) && "border-red-500 text-red-700 bg-red-50"
                                )}
                              >
                                {item.lifecyclePhase.name}
                              </Badge>
                            )}
                          </div>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-blue-700">Owner:</label>
                          <p className="text-sm">{item.creator?.fullName || 'N/A'}</p>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-blue-700">Created:</label>
                          <p className="text-sm">{formatDate(item.creationDateTime)}</p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Right Column - Custom Attributes & Where Used */}
              <div className="space-y-4">
                {/* Custom Attributes Section */}
                {detail.additionalAttributes && detail.additionalAttributes.length > 0 && (
                  <Card className="bg-purple-50 border-purple-200">
                    <CardHeader className="pb-3 bg-purple-100 border-b border-purple-200">
                      <CardTitle className="text-base text-purple-800 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 bg-purple-500 rounded-full" />
                          Custom Attributes ({detail.additionalAttributes.length})
                          {hasChanges && (
                            <Button
                              size="sm"
                              onClick={() => saveMutation.mutate()}
                              disabled={saveMutation.isPending}
                              className="text-xs h-7 bg-green-600 hover:bg-green-700 ml-4"
                            >
                              <Save className="h-3 w-3 mr-1" />
                              {saveMutation.isPending ? 'Saving...' : 'Save Changes'}
                            </Button>
                          )}
                        </div>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-4">
                      <div className="grid grid-cols-1 gap-3 max-h-80 overflow-y-auto">
                        {detail.additionalAttributes.map((attr: any, index: number) => {
                          const hasEdit = editedAttributes[attr.guid] !== undefined;
                          return (
                            <div key={attr.guid || index} className="border-b border-purple-100 pb-2 last:border-b-0">
                              <div className="flex items-center justify-between mb-1">
                                <label className="text-xs font-semibold text-purple-700 block">
                                  {attr.name}:
                                </label>
                                {hasEdit && (
                                  <div className="flex items-center gap-1">
                                    <div className="w-2 h-2 bg-orange-500 rounded-full" />
                                    <span className="text-xs text-orange-600">Modified</span>
                                  </div>
                                )}
                              </div>
                              <div className="mt-1">
                                {isEditMode ? renderEditableField(attr) : renderDisplayField(attr)}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Where Used Section */}
                <Card className="bg-orange-50 border-orange-200">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base text-orange-700 flex items-center gap-2">
                      <div className="w-2 h-2 bg-orange-500 rounded-full" />
                      Where Used
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4 space-y-2">
                    <WhereUsedSection itemGuid={item.guid} />
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        )}
      </div>
    </ScrollArea>
  );
}