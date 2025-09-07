import React, { useState, useMemo } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Search, Package, AlertCircle, ChevronLeft, ChevronRight, MoreHorizontal, X, Info, Calendar, User, Tag, FileText, TableIcon, Grid, ArrowUpDown, ArrowUp, ArrowDown, FileText as SingleIcon, SkipBack, SkipForward, Plus, Settings, Boxes, Component, Save, Edit, Triangle } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useToast } from '@/hooks/use-toast';
import WhereUsedSection from '@/components/where-used-section';
import SingleItemView from '@/components/single-item-view';
import { QualitySingleView } from '@/components/quality-single-view';
import { QualityFlyout } from '@/components/quality-flyout';
import { ItemFlyout } from '@/components/item-flyout';
import { FileOutput } from './file-output';
import { useArena } from '@/contexts/arena-context';
import { useScreenSize } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
import { WorkflowProgressMonitor } from '@/components/ui/workflow-progress-monitor';

// Format date from ISO string to MM/DD/YYYY
const formatDate = (dateString: string | undefined) => {
  if (!dateString) return 'N/A';
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: '2-digit',
      day: '2-digit', 
      year: 'numeric'
    });
  } catch {
    return 'Invalid Date';
  }
};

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
  };
  assemblyType?: string;
  inAssembly?: boolean;
  implementationStatus?: string;
  lifecycleStatus?: {
    type: string;
  };
  submissionDateTime?: string;
  modifiedBom?: boolean;
  modifiedFiles?: boolean;
  modifiedSourcing?: boolean;
  modifiedSpecs?: boolean;
  url?: {
    app?: string;
  };
}

interface AdditionalAttribute {
  apiName: string;
  fieldType: string;
  guid: string;
  name: string;
  value: any;
  multiSelect?: boolean;
}

interface ItemDetail {
  guid: string;
  number: string;
  name: string;
  description?: string;
  category: {
    name: string;
    guid: string;
  };
  creator: {
    fullName: string;
    email: string;
    guid: string;
  };
  owner?: {
    fullName: string;
    email: string;
  } | null;
  creationDateTime: string;
  effectiveDateTime?: string;
  lifecyclePhase: {
    name: string;
    guid: string;
  };
  revisionNumber?: string;
  revisionStatus?: string;
  assemblyType?: string;
  procurementType?: string;
  uom?: string;
  isAssembly?: boolean;
  offTheShelf?: boolean;
  additionalAttributes?: AdditionalAttribute[];
  modifiedBom?: boolean;
  modifiedFiles?: boolean;
  modifiedSourcing?: boolean;
  modifiedSpecs?: boolean;
  [key: string]: any; // For other standard fields
}

export function TableOutput() {
  const screenSize = useScreenSize();
  const { selectedGUID, selectedItemWorld, arenaSessionId, arenaGet, selectedEquipmentType } = useArena();
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedItemGuid, setSelectedItemGuid] = useState<string | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'cards' | 'single'>('table');
  const [sortConfig, setSortConfig] = useState<{
    key: keyof ArenaItem | null;
    direction: 'asc' | 'desc';
  }>({ key: null, direction: 'asc' });
  const [currentSingleIndex, setCurrentSingleIndex] = useState(0);
  const itemsPerPage = 50;
  
  // Edit mode state
  const [isEditMode, setIsEditMode] = useState(false);
  const [editedAttributes, setEditedAttributes] = useState<Record<string, Record<string, any>>>({});
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const { toast } = useToast();
  
  // Check if there are any unsaved changes on selected items or single view mode
  const hasUnsavedChanges = viewMode === 'single' 
    ? Object.keys(editedAttributes).length > 0
    : Object.keys(editedAttributes).some(itemGuid => selectedItems.has(itemGuid));
  
  // Helper functions for item selection
  const handleSelectItem = (itemGuid: string, checked: boolean) => {
    setSelectedItems(prev => {
      const newSelected = new Set(prev);
      if (checked) {
        newSelected.add(itemGuid);
      } else {
        newSelected.delete(itemGuid);
        // Remove from edited attributes if unchecked
        setEditedAttributes(prevEdited => {
          const newEdited = { ...prevEdited };
          delete newEdited[itemGuid];
          return newEdited;
        });
      }
      return newSelected;
    });
  };
  
  const handleSelectAll = (checked: boolean, currentItems: ArenaItem[]) => {
    if (checked) {
      setSelectedItems(new Set(currentItems.map((item: ArenaItem) => item.guid)));
    } else {
      setSelectedItems(new Set());
      setEditedAttributes({});
    }
  };

  // Handle bulk delete
  const handleBulkDelete = () => {
    const selectedGuids = Array.from(selectedItems);
    if (selectedGuids.length === 0) {
      toast({
        title: "No Items Selected",
        description: "Please select items to delete first.",
        variant: "destructive",
      });
      return;
    }
    setIsBulkDeleteOpen(true);
  };

  const confirmBulkDelete = () => {
    const selectedGuids = Array.from(selectedItems);
    bulkDeleteMutation.mutate(selectedGuids);
  };
  
  // Bulk delete mutation
  const bulkDeleteMutation = useMutation({
    mutationFn: async (itemGuids: string[]) => {
      const response = await fetch('/api/arena/bulk-delete-items', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'arena-session-id': arenaSessionId || ''
        },
        body: JSON.stringify({ itemGuids })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: 'Delete failed' }));
        throw new Error(errorData.message || `HTTP ${response.status}`);
      }

      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Bulk Delete Complete",
        description: `Successfully deleted ${data.success} item(s). ${data.failed > 0 ? `${data.failed} failed.` : ''}`,
      });
      
      // Clear selections and close dialog
      setSelectedItems(new Set());
      setIsBulkDeleteOpen(false);
      
      // Refetch the data to update the table - invalidate the correct query keys
      queryClient.invalidateQueries({ 
        queryKey: ['arena-category-items', selectedGUID] 
      });
      
      // Force a complete refetch to make sure deleted items disappear
      queryClient.refetchQueries({ 
        queryKey: ['arena-category-items', selectedGUID, selectedItemWorld?.arenaEndPoint, selectedEquipmentType] 
      });
    },
    onError: (error: any) => {
      console.error('Bulk delete error:', error);
      toast({
        title: "Bulk Delete Failed",
        description: error.message || "Failed to delete items",
        variant: "destructive",
      });
    },
  });

  // Save mutation
  const saveMutation = useMutation({
    mutationFn: async (itemGuid: string) => {
      const changes = editedAttributes[itemGuid];
      if (!changes) return;
      
      // Convert changes to Arena API format - only guid and value needed
      const additionalAttributes = Object.entries(changes).map(([guid, value]) => {
        // Keep arrays as arrays for multi-select, don't convert to semicolon strings
        return {
          guid: guid,
          value: value
        };
      });
      
      // Log the full request details
      const requestBody = { additionalAttributes };
      
      let endpoint: string;
      if (isChangesMode) {
        endpoint = `/api/arena/changes/${itemGuid}`;
        console.log(`Updating change ${itemGuid} with:`, JSON.stringify(requestBody, null, 2));
      } else if (isRequestsMode) {
        // Will implement this later for requests
        endpoint = `/api/arena/requests/${itemGuid}`;
        console.log(`Updating request ${itemGuid} with:`, JSON.stringify(requestBody, null, 2));
      } else {
        // Items mode - handle revision logic
        const item = items?.find((item: any) => item.guid === itemGuid);
        let workingRevisionGuid = itemGuid;
        
        // If not already WORKING revision, find the working revision GUID
        if (item?.revisionStatus !== "WORKING") {
          console.log(`Item ${itemGuid} is ${item?.revisionStatus}, finding working revision...`);
          
          const revisionsRes = await fetch(`/api/arena/get?endpoint=items/${itemGuid}/revisions`, {
            headers: {
              'arena-session-id': arenaSessionId || '',
            }
          });
          
          if (!revisionsRes.ok) {
            throw new Error(`Failed to fetch revisions: ${revisionsRes.status}`);
          }
          
          const revisionsData = await revisionsRes.json();
          const workingRevision = revisionsData.results?.find((rev: any) => rev.revisionStatus === "WORKING");
          
          if (!workingRevision) {
            throw new Error(`No working revision found for item ${itemGuid}. You may need to create one first.`);
          }
          
          workingRevisionGuid = workingRevision.guid;
          console.log(`Found working revision GUID: ${workingRevisionGuid}`);
        }
        
        endpoint = `/api/arena/items/${workingRevisionGuid}`;
        console.log(`Updating item ${workingRevisionGuid} with:`, JSON.stringify(requestBody, null, 2));
      }
      
      const res = await fetch(endpoint, {
        method: 'PUT',
        headers: {
          'arena-session-id': arenaSessionId || '',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody)
      });
      
      if (!res.ok) {
        throw new Error(`${res.status}: ${res.statusText}`);
      }
      
      return res.json();
    },
    onSuccess: (data, itemGuid) => {
      const objectType = isChangesMode ? 'Change' : isRequestsMode ? 'Request' : 'Item';
      toast({
        title: "Success",
        description: `${objectType} attributes updated successfully`,
      });
      // Remove the saved item from edited attributes
      setEditedAttributes(prev => {
        const newState = { ...prev };
        delete newState[itemGuid];
        return newState;
      });
      // Remove from selected items
      setSelectedItems(prev => {
        const newSelected = new Set(prev);
        newSelected.delete(itemGuid);
        return newSelected;
      });
      // Invalidate the items query to refetch with new data
      queryClient.invalidateQueries({ queryKey: ['arena-category-items', selectedGUID] });
    },
    onError: (error, itemGuid) => {
      const errorMessage = error.message;
      let description = "Failed to save changes. Please try again.";
      
      // Check for revision-related errors
      if (errorMessage.includes("3224") || errorMessage.includes("working revision")) {
        const item = items?.find((item: any) => item.guid === itemGuid);
        const revStatus = item?.revisionStatus || "Unknown";
        description = `Cannot edit ${revStatus} revision. Only Working revisions can be modified. You may need to create a new working revision first.`;
      }
      
      toast({
        title: "Error",
        description,
        variant: "destructive",
      });
    }
  });
  
  const handleSaveAll = async () => {
    let itemsToSave: string[];
    
    if (viewMode === 'single') {
      // In single view mode, save all items that have changes
      itemsToSave = Object.keys(editedAttributes);
    } else {
      // In table/cards mode, only save items that are both selected and have changes
      itemsToSave = Object.keys(editedAttributes).filter(itemGuid => selectedItems.has(itemGuid));
    }
    
    for (const itemGuid of itemsToSave) {
      await saveMutation.mutateAsync(itemGuid);
    }
    // Exit edit mode after saving all changes
    setIsEditMode(false);
  };
  
  // Bulk creation state
  const [isBulkCreationOpen, setIsBulkCreationOpen] = useState(false);
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);
  const [bulkCreationConfig, setBulkCreationConfig] = useState({
    selectedCategoryGuid: '',
    rowCount: 1,
    attributes: {} as Record<string, { value: string; random: boolean }>
  });

  // Fetch item categories for bulk creation dropdown
  const { data: itemCategories } = useQuery({
    queryKey: ['arena-item-categories'],
    queryFn: () => arenaGet('settings/items/categories'),
    enabled: !!arenaSessionId && isBulkCreationOpen,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });

  // Fetch attributes for the selected category (bulk creation)
  const { data: categoryAttributes } = useQuery({
    queryKey: ['arena-category-attributes', bulkCreationConfig.selectedCategoryGuid],
    queryFn: async () => {
      if (!bulkCreationConfig.selectedCategoryGuid) return null;
      const response = await fetch(`/api/arena/category/${bulkCreationConfig.selectedCategoryGuid}/attributes`, {
        headers: { 'arena-session-id': arenaSessionId || '' }
      });
      return response.json();
    },
    enabled: !!arenaSessionId && !!bulkCreationConfig.selectedCategoryGuid,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });




  // Random value generation functions
  const generateRandomValue = (attr: any, exampleValue?: string): any => {
    if (attr.fieldType === 'DROP_DOWN' || attr.fieldType === 'FIXED_DROP_DOWN') {
      if (attr.possibleValues && attr.possibleValues.length > 0) {
        const randomIndex = Math.floor(Math.random() * attr.possibleValues.length);
        return attr.possibleValues[randomIndex];
      }
    }
    
    if (attr.fieldType === 'DATE' || attr.fieldType === 'DATETIME') {
      const currentYear = new Date().getFullYear();
      const startOfYear = new Date(currentYear, 0, 1);
      const endOfYear = new Date(currentYear, 11, 31);
      const randomTime = startOfYear.getTime() + Math.random() * (endOfYear.getTime() - startOfYear.getTime());
      const randomDate = new Date(randomTime);
      
      if (attr.fieldType === 'DATE') {
        return randomDate.toISOString().split('T')[0]; // YYYY-MM-DD
      } else {
        return randomDate.toISOString(); // Full datetime
      }
    }
    
    if (attr.fieldType === 'BOOLEAN') {
      return Math.random() > 0.5 ? true : false;
    }
    
    if (attr.fieldType === 'NUMBER' || attr.fieldType === 'POSITIVE_DOUBLE') {
      const min = attr.allowNegatives === false ? 0 : -1000;
      const max = attr.maxValue || 1000;
      const randomNum = Math.floor(Math.random() * (max - min + 1)) + min;
      return randomNum.toString();
    }
    
    // Text fields - use pattern matching or generate realistic values
    if (exampleValue && exampleValue.trim()) {
      // Pattern matching: extract letters and numbers separately
      const letterPart = exampleValue.replace(/[0-9]/g, '');
      const numberPart = exampleValue.replace(/[^0-9]/g, '');
      
      if (letterPart && numberPart) {
        // Generate new number part with similar length
        const randomNumber = Math.floor(Math.random() * Math.pow(10, numberPart.length));
        const paddedNumber = randomNumber.toString().padStart(numberPart.length, '0');
        return letterPart + paddedNumber;
      } else if (numberPart) {
        // Just numbers - generate similar length number
        const randomNumber = Math.floor(Math.random() * Math.pow(10, numberPart.length));
        return randomNumber.toString().padStart(numberPart.length, '0');
      } else {
        // Just letters - generate variation
        return letterPart + Math.floor(Math.random() * 1000);
      }
    } else {
      // No example - generate realistic values based on field name
      const fieldName = attr.name.toLowerCase();
      if (fieldName.includes('name') || fieldName.includes('title')) {
        const names = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta'];
        return names[Math.floor(Math.random() * names.length)] + ' ' + Math.floor(Math.random() * 1000);
      } else if (fieldName.includes('description')) {
        const descriptions = ['High-quality component', 'Standard specification', 'Advanced design', 'Premium material'];
        return descriptions[Math.floor(Math.random() * descriptions.length)];
      } else if (fieldName.includes('model') || fieldName.includes('part')) {
        return 'MDL-' + Math.floor(Math.random() * 100000);
      } else if (fieldName.includes('serial') || fieldName.includes('asset')) {
        return 'SN' + Math.floor(Math.random() * 1000000);
      } else {
        return 'Value-' + Math.floor(Math.random() * 10000);
      }
    }
  };

  // Bulk creation handler
  const handleBulkCreate = async () => {
    if (!arenaSessionId || !bulkCreationConfig.selectedCategoryGuid) return;
    
    try {
      console.log('Starting bulk creation with config:', bulkCreationConfig);
      
      // Generate items with attribute values
      const itemsToCreate = [];
      
      for (let i = 0; i < bulkCreationConfig.rowCount; i++) {
        const itemAttributes: Record<string, string> = {};
        const attributeGuidMap: Record<string, string> = {};
        
        // Process each configured attribute
        Object.entries(bulkCreationConfig.attributes).forEach(([attrGuid, config]) => {
          // Handle special "number" field
          if (attrGuid === 'number') {
            let value = '';
            if (config.random && config.value) {
              value = generateRandomValue({ fieldType: 'SINGLE_LINE_TEXT' }, config.value);
            } else if (config.value) {
              value = config.value;
            }
            
            if (value) {
              itemAttributes.number = value;
            }
            return;
          }
          
          // Handle regular category attributes
          const attr = categoryAttributes?.results?.find((a: any) => a.guid === attrGuid);
          if (!attr) return;
          
          let value = '';
          if (config.random) {
            value = generateRandomValue(attr, config.value);
          } else if (config.value) {
            value = config.value;
          }
          
          if (value) {
            // Check if this is a standard field or custom attribute
            if (attr.custom) {
              // Custom attribute - use GUID for mapping
              attributeGuidMap[attr.apiName] = attr.guid;
              itemAttributes[attr.apiName] = value;
            } else {
              // Standard field - use apiName directly
              itemAttributes[attr.apiName] = value;
            }
          }
        });
        
        // Auto-populate required fields when random data is enabled
        // Random is enabled by default (checkboxes default to true), so check if ANY random checkbox is enabled
        const isRandomDataEnabled = Object.values(bulkCreationConfig.attributes).some((config: any) => 
          config.random !== false // Default is true, so anything not explicitly false means random is enabled
        ) || Object.keys(bulkCreationConfig.attributes).length === 0; // If no attributes configured, default to random mode
        
        if (isRandomDataEnabled && categoryAttributes?.results) {
          // Find all required fields that aren't already populated
          categoryAttributes.results.forEach((attr: any) => {
            if (attr.required && !itemAttributes[attr.apiName]) {
              const randomValue = generateRandomValue(attr);
              if (randomValue) {
                if (attr.custom) {
                  attributeGuidMap[attr.apiName] = attr.guid;
                  itemAttributes[attr.apiName] = randomValue;
                } else {
                  itemAttributes[attr.apiName] = randomValue;
                }
              }
            }
          });
        }
        
        // Generate realistic name and description based on equipment type and number
        const equipmentType = itemAttributes['DVFY3QSGEJ0I1KZ1FONV'] || '';
        const itemNumber = itemAttributes.number || '';
        
        // Generate equipment-type specific name
        let equipmentName = '';
        if (itemNumber && equipmentType) {
          equipmentName = `${itemNumber} - ${equipmentType}`;
        } else if (itemNumber) {
          equipmentName = itemNumber;
        } else {
          // Fallback to random name
          const names = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta'];
          equipmentName = names[Math.floor(Math.random() * names.length)] + ' ' + Math.floor(Math.random() * 1000);
        }
        
        // Generate equipment-type specific description
        const getEquipmentDescription = (type: string): string => {
          const descriptions: Record<string, string[]> = {
            'Cyclotron': [
              'High-energy particle accelerator for medical isotope production',
              'Advanced cyclotron system with automated beam control',
              'Compact cyclotron for radiopharmaceutical manufacturing'
            ],
            'Target systems': [
              'Precision target assembly for isotope bombardment',
              'High-efficiency target system with automated handling',
              'Modular target station for flexible production'
            ],
            'Automated dispensing system': [
              'Robotic dispensing unit with precision dosing',
              'Automated liquid handling system for radiopharmaceuticals',
              'High-throughput dispensing platform with safety controls'
            ],
            'Dose calibrator': [
              'Precision radioactivity measurement instrument',
              'Digital dose calibrator with multi-isotope detection',
              'Automated dose calibration system with data logging'
            ],
            'Hot cells and shielded workstations': [
              'Lead-lined hot cell for radioactive material handling',
              'Modular shielded workstation with manipulator arms',
              'High-containment hot cell with HEPA filtration'
            ],
            'Sterility testing isolator': [
              'Aseptic testing chamber with positive pressure control',
              'Automated sterility testing system with environmental monitoring',
              'Class A isolator for pharmaceutical sterility validation'
            ]
          };
          
          const typeDescriptions = descriptions[type];
          if (typeDescriptions) {
            return typeDescriptions[Math.floor(Math.random() * typeDescriptions.length)];
          }
          
          // Fallback for unlisted equipment types
          return `Professional ${type.toLowerCase()} with advanced safety features and automated controls`;
        };
        
        const equipmentDescription = getEquipmentDescription(equipmentType);
        
        // Only override name and description if they weren't explicitly set by the user
        if (!itemAttributes.name) {
          itemAttributes.name = equipmentName;
        }
        if (!itemAttributes.description) {
          // Instead of using the same description for all items, randomize it like other fields
          const descriptions = ['High-quality component', 'Standard specification', 'Advanced design', 'Premium material', 'Professional-grade equipment', 'Certified quality assurance'];
          itemAttributes.description = descriptions[Math.floor(Math.random() * descriptions.length)];
        }
        
        itemsToCreate.push({
          categoryGuid: bulkCreationConfig.selectedCategoryGuid,
          attributes: itemAttributes,
          attributeGuidMap,
        });
      }
      
      console.log('Items to create:', itemsToCreate);
      
      // Send bulk creation request
      const response = await fetch('/api/arena/bulk-create-items', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'arena-session-id': arenaSessionId
        },
        body: JSON.stringify({ items: itemsToCreate })
      });
      
      const result = await response.json();
      
      if (response.ok) {
        console.log('Bulk creation successful:', result);
        // Refresh the data
        refetch();
        setIsBulkCreationOpen(false);
        // Show success message
        alert(`Successfully created ${bulkCreationConfig.rowCount} items!`);
      } else {
        console.error('Bulk creation failed:', result);
        alert('Failed to create items: ' + (result.message || 'Unknown error'));
      }
    } catch (error) {
      console.error('Bulk creation error:', error);
      alert('Failed to create items: Network error');
    }
  };

  // Check the current mode based on endpoint
  const isFilesMode = selectedItemWorld?.arenaEndPoint?.includes('settings/files/categories');
  const isItemsMode = selectedItemWorld?.arenaEndPoint === 'settings/items/categories';
  const isChangesMode = selectedItemWorld?.arenaEndPoint === 'settings/changes/categories';
  const isQualityMode = selectedItemWorld?.arenaEndPoint === 'settings/qualityprocesses/templates';
  const isRequestsMode = selectedItemWorld?.arenaEndPoint === 'settings/requests/categories';
  const isEquipmentMode = selectedItemWorld?.arenaEndPoint === 'equipment-category';

  // Fetch attributes for the current category (for displaying additional attributes in table/single view)
  const { data: currentCategoryAttributes } = useQuery({
    queryKey: ['arena-category-attributes-current', selectedGUID, selectedItemWorld?.arenaEndPoint],
    queryFn: async () => {
      if (!selectedGUID || !selectedItemWorld?.arenaEndPoint) return null;
      
      let categoryType = 'items'; // Default
      if (selectedItemWorld.arenaEndPoint === 'settings/changes/categories') categoryType = 'changes';
      else if (selectedItemWorld.arenaEndPoint === 'settings/requests/categories') categoryType = 'requests';
      else if (selectedItemWorld.arenaEndPoint?.includes('settings/files/categories')) categoryType = 'files';
      
      const response = await fetch(`/api/arena/category/${selectedGUID}/attributes?type=${categoryType}`, {
        headers: { 'arena-session-id': arenaSessionId || '' }
      });
      return response.json();
    },
    enabled: !!arenaSessionId && !!selectedGUID && (isItemsMode || isChangesMode || isRequestsMode || isFilesMode),
    staleTime: 10 * 60 * 1000, // 10 minutes
  });

  // Navigation functions for single view
  const navigateToFirst = () => setCurrentSingleIndex(0);
  const navigateToLast = (totalItems: number) => setCurrentSingleIndex(Math.max(0, totalItems - 1));
  const navigateToPrevious = () => setCurrentSingleIndex(prev => Math.max(0, prev - 1));
  const navigateToNext = (totalItems: number) => setCurrentSingleIndex(prev => Math.min(totalItems - 1, prev + 1));

  // Fetch items for the selected category
  const { data: itemsData, isLoading, error, refetch } = useQuery({
    queryKey: ['arena-category-items', selectedGUID, selectedItemWorld?.arenaEndPoint, selectedEquipmentType, searchTerm],
    queryFn: async () => {
      if (!selectedGUID || !arenaSessionId) {
        return null;
      }

      try {
        let endpoint: string;
        
        // Handle different category types
        if (selectedItemWorld?.arenaEndPoint === 'settings/changes/categories') {
          // For Changes: use simple parameter format with full response view
          endpoint = `changes?category.guid=${selectedGUID}&responseview=full`;
          console.log('TableOutput: Fetching changes for category with full attributes:', selectedGUID);
        } else if (selectedItemWorld?.arenaEndPoint === 'settings/requests/categories') {
          // For Requests: use simple parameter format
          endpoint = `requests?category.guid=${selectedGUID}&responseview=full`;
          console.log('TableOutput: Fetching requests for category:', selectedGUID);
        } else if (selectedItemWorld?.arenaEndPoint?.includes('settings/files/categories')) {
          // For Files: use simple parameter format
          endpoint = `files?category.guid=${selectedGUID}&responseview=full`;
          console.log('TableOutput: Fetching files for category:', selectedGUID);
        } else if (selectedItemWorld?.arenaEndPoint === 'settings/qualityprocesses/templates') {
          // For Quality: use template parameter format
          endpoint = `qualityprocesses?template.guid=${selectedGUID}&responseview=full`;
          console.log('TableOutput: Fetching quality processes for template:', selectedGUID);
        } else if (selectedItemWorld?.arenaEndPoint === 'equipment-category') {
          // For Equipment: Try simple category parameter approach with full response view
          endpoint = `items?limit=400&category.guid=4M6PUHJ75AT3M5HMZYH7&responseview=full`;
          console.log('TableOutput: Fetching equipment with simple category parameter and responseView=full');
          console.log('TableOutput: Will filter by type on frontend:', selectedEquipmentType || 'All Equipment Types');
        } else {
          // For Items: use complex criteria format with full response view
          const baseCriteria = [
            {
              "attribute": "category.guid",
              "value": selectedGUID,
              "operator": "IS_EQUAL_TO"
            }
          ];
          
          // Add search criteria if search term is provided
          let criteriaArray;
          if (searchTerm.trim()) {
            console.log('TableOutput: Adding search criteria for:', searchTerm);
            // Combine category filter with search in a single criteria group
            const combinedCriteria = [
              {
                "attribute": "category.guid",
                "value": selectedGUID,
                "operator": "IS_EQUAL_TO"
              },
              {
                "attribute": "ANY",
                "value": searchTerm,
                "operator": "CONTAINS"
              }
            ];
            
            criteriaArray = [combinedCriteria];
          } else {
            // No search term, just use base category criteria
            criteriaArray = [baseCriteria];
          }
          
          // Add spaces like in your working example
          const criteria = JSON.stringify(criteriaArray, null, ' ').replace(/\n/g, '');
          const encodedCriteria = encodeURIComponent(criteria);
          endpoint = `items?limit=400&criteria=${encodedCriteria}&responseview=full`;
          
          // Debug logging to see what URL is being generated
          console.log('TableOutput: Raw criteria:', criteria);
          console.log('TableOutput: Encoded criteria:', encodedCriteria);
          console.log('TableOutput: Full endpoint:', endpoint);
          console.log('TableOutput: Fetching items for category with full attributes:', selectedGUID, searchTerm ? `with search: ${searchTerm}` : '');
        }
        
        let response;
        if (searchTerm.trim() && selectedItemWorld?.arenaEndPoint === 'settings/items/categories') {
          // For search requests, use direct fetch to avoid URL transformation issues
          console.log('TableOutput: Using direct fetch for search with encoded criteria');
          const fetchResponse = await fetch(`/api/arena/get?endpoint=${encodeURIComponent(endpoint)}`, {
            headers: {
              'arena-session-id': arenaSessionId || '',
            }
          });
          
          if (!fetchResponse.ok) {
            throw new Error(`Search failed: ${fetchResponse.status}`);
          }
          
          response = await fetchResponse.json();
        } else {
          // Use normal arenaGet for non-search requests
          response = await arenaGet(endpoint);
        }
        
        console.log('TableOutput: Fetched category items:', selectedGUID, response);
        return response;
      } catch (error) {
        console.error('Failed to fetch category items:', error);
        throw error;
      }
    },
    enabled: !!selectedGUID && !!arenaSessionId && (
      selectedItemWorld?.arenaEndPoint === 'settings/items/categories' || 
      selectedItemWorld?.arenaEndPoint === 'settings/changes/categories' ||
      selectedItemWorld?.arenaEndPoint === 'settings/requests/categories' ||
      selectedItemWorld?.arenaEndPoint?.includes('settings/files/categories') ||
      selectedItemWorld?.arenaEndPoint === 'settings/qualityprocesses/templates' ||
      selectedItemWorld?.arenaEndPoint === 'equipment-category'
    ),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch detailed item information when an item is selected
  const { data: itemDetail, isLoading: isDetailLoading } = useQuery({
    queryKey: ['arena-item-detail', selectedItemGuid, selectedItemWorld?.arenaEndPoint],
    queryFn: async () => {
      if (!selectedItemGuid || !arenaSessionId) {
        return null;
      }

      try {
        let endpoint: string;
        
        // Use different endpoints based on item type
        if (isQualityMode) {
          endpoint = `qualityprocesses/${selectedItemGuid}`;
        } else if (isChangesMode) {
          endpoint = `changes/${selectedItemGuid}`;
        } else if (isRequestsMode) {
          endpoint = `requests/${selectedItemGuid}`;
        } else if (isFilesMode) {
          endpoint = `files/${selectedItemGuid}`;
        } else if (isEquipmentMode) {
          endpoint = `items/${selectedItemGuid}?includeEmptyAdditionalAttributes=true`;
        } else {
          // Default to items endpoint
          endpoint = `items/${selectedItemGuid}?includeEmptyAdditionalAttributes=true`;
        }
        
        const response = await arenaGet(endpoint);
        console.log('TableOutput: Fetched item detail:', selectedItemGuid, response);
        return response;
      } catch (error) {
        console.error('Failed to fetch item details:', error);
        throw error;
      }
    },
    enabled: !!selectedItemGuid && !!arenaSessionId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Handle item selection
  const handleItemClick = (item: ArenaItem) => {
    setSelectedItemGuid(item.guid);
    setIsDetailOpen(true);
  };

  // Handle column sorting
  const handleSort = (key: keyof ArenaItem) => {
    setSortConfig(prevConfig => ({
      key,
      direction: prevConfig.key === key && prevConfig.direction === 'asc' ? 'desc' : 'asc'
    }));
  };
  
  // Get sort icon for column headers
  const getSortIcon = (key: keyof ArenaItem) => {
    if (sortConfig.key !== key) {
      return <ArrowUpDown className="h-4 w-4" />;
    }
    return sortConfig.direction === 'asc' ? 
      <ArrowUp className="h-4 w-4" /> : 
      <ArrowDown className="h-4 w-4" />;
  };

  // Filter, sort and paginate items
  const filteredAndPaginatedData = useMemo(() => {
    if (!itemsData?.results) {
      return { items: [], totalCount: 0, totalPages: 0 };
    }

    let filtered = itemsData.results;

    // Note: Search filtering is now handled server-side via Arena API criteria
    // No client-side search filtering needed since API handles it

    // Apply Equipment Type filter for equipment category
    if (selectedItemWorld?.arenaEndPoint === 'equipment-category' && 
        selectedEquipmentType && 
        selectedEquipmentType !== 'All Equipment Types') {
      filtered = filtered.filter((item: ArenaItem) => {
        const equipmentTypeAttr = (item as any).additionalAttributes?.find(
          (attr: any) => attr.guid === 'DVFY3QSGEJ0I1KZ1FONV'
        );
        return equipmentTypeAttr?.value === selectedEquipmentType;
      });
    }
    
    // Apply sorting
    if (sortConfig.key) {
      filtered.sort((a: ArenaItem, b: ArenaItem) => {
        const aValue = a[sortConfig.key!];
        const bValue = b[sortConfig.key!];
        
        // Handle different data types
        let comparison = 0;
        if (sortConfig.key === 'creationDateTime' || sortConfig.key === 'effectiveDateTime') {
          // Date comparison
          const aDate = aValue ? new Date(aValue as string).getTime() : 0;
          const bDate = bValue ? new Date(bValue as string).getTime() : 0;
          comparison = aDate - bDate;
        } else if (typeof aValue === 'object' && aValue && 'name' in aValue) {
          // Object with name property (like category)
          const aName = (aValue as any).name || '';
          const bName = (bValue as any)?.name || '';
          comparison = aName.localeCompare(bName);
        } else {
          // String/number comparison
          const aStr = String(aValue || '').toLowerCase();
          const bStr = String(bValue || '').toLowerCase();
          comparison = aStr.localeCompare(bStr);
        }
        
        return sortConfig.direction === 'desc' ? -comparison : comparison;
      });
    }

    const totalCount = filtered.length;
    const totalPages = Math.ceil(totalCount / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const items = filtered.slice(startIndex, startIndex + itemsPerPage);

    return { items, totalCount, totalPages };
  }, [itemsData?.results, searchTerm, currentPage, sortConfig]);

  // Get category name from selected GUID
  const { data: categoryData } = useQuery({
    queryKey: ['arena-category-detail', selectedGUID],
    queryFn: async () => {
      if (!selectedGUID || !arenaSessionId) return null;
      try {
        return await arenaGet(`settings/items/categories/${selectedGUID}`);
      } catch (error) {
        console.error('Failed to fetch category details:', error);
        return null;
      }
    },
    enabled: !!selectedGUID && !!arenaSessionId,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });

  const categoryName = categoryData?.name || 'Selected Category';

  if (!selectedGUID) {
    return (
      <div className="h-full flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="text-center space-y-4">
              <Package className="h-12 w-12 mx-auto text-muted-foreground" />
              <div>
                <h3 className="text-lg font-semibold">Select a Category</h3>
                <p className="text-sm text-muted-foreground">
                  Choose a category from the list to view its items
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="h-full flex flex-col">
        <div className={cn(
          "p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50",
          screenSize === 'mobile' ? 'p-3' : 'p-4'
        )}>
          <Skeleton className="h-6 w-48 mb-2" />
          <Skeleton className="h-4 w-32" />
        </div>
        <div className="flex-1 p-4">
          <div className="space-y-3">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="flex items-center space-x-4 p-3 border rounded-lg">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 flex-1" />
                <Skeleton className="h-4 w-20" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="text-center space-y-4">
              <AlertCircle className="h-12 w-12 mx-auto text-destructive" />
              <div>
                <h3 className="text-lg font-semibold">Failed to Load Items</h3>
                <p className="text-sm text-destructive">
                  Unable to fetch items for this category
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { items, totalCount, totalPages } = filteredAndPaginatedData;


  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className={cn(
        "border-b bg-gradient-to-r from-blue-50 to-indigo-50 flex-shrink-0",
        screenSize === 'mobile' ? 'p-3' : 'p-4'
      )}>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className={cn(
              "font-bold text-blue-800",
              screenSize === 'mobile' ? 'text-base' : 'text-lg'
            )}>
              Items in {categoryName}
            </h2>
            <div className="flex items-center gap-2 mt-1">
              <div className="h-2 w-2 rounded-full bg-blue-500"></div>
              <p className="text-sm font-medium text-blue-600">
                {totalCount} items {searchTerm ? 'shown' : 'total'}
              </p>
            </div>
          </div>
          
          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            {/* Save Changes Button - only show when there are unsaved changes */}
            {hasUnsavedChanges && (
              <Button
                onClick={handleSaveAll}
                disabled={saveMutation.isPending}
                variant="default"
                size="sm"
                className="bg-green-600 hover:bg-green-700 text-white"
                data-testid="save-changes"
              >
                <Save className="h-4 w-4 md:mr-1" />
                <span className="hidden md:inline">
                  {saveMutation.isPending ? 'Saving...' : 'Save Changes'}
                </span>
              </Button>
            )}
            
            {/* Edit Mode Button */}
            <Button
              variant={isEditMode ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setIsEditMode(!isEditMode);
                if (isEditMode) {
                  // Clear unsaved changes and selections when exiting edit mode
                  setEditedAttributes({});
                  setSelectedItems(new Set());
                }
              }}
              className={isEditMode ? "bg-orange-600 hover:bg-orange-700 text-white" : "border-orange-300 text-orange-700 hover:bg-orange-50"}
              data-testid="button-edit-mode"
            >
              <Settings className="h-4 w-4 md:mr-1" />
              <span className="hidden md:inline">{isEditMode ? 'Exit Edit' : 'Edit Mode'}</span>
            </Button>
            
            {/* Bulk Creation Button */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsBulkCreationOpen(true)}
              className="border-green-300 text-green-700 hover:bg-green-50"
              data-testid="button-bulk-creation"
            >
              <Plus className="h-4 w-4 md:mr-1" />
              <span className="hidden md:inline">Bulk Create</span>
            </Button>

            {/* Bulk Delete Button */}
            <Button
              variant="outline"
              size="sm"
              onClick={handleBulkDelete}
              disabled={selectedItems.size === 0}
              className="border-red-300 text-red-700 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed"
              data-testid="button-bulk-delete"
            >
              <X className="h-4 w-4 md:mr-1" />
              <span className="hidden md:inline">Delete ({selectedItems.size})</span>
            </Button>
            
            {/* View Toggle */}
            <div className="flex items-center gap-1 bg-white border rounded-lg p-1">
            <Button
              variant={viewMode === 'table' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('table')}
              className="h-8 px-3"
              data-testid="button-view-table"
            >
              <TableIcon className="h-4 w-4 mr-1" />
              {screenSize !== 'mobile' && 'Table'}
            </Button>
            <Button
              variant={viewMode === 'cards' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('cards')}
              className="h-8 px-3"
              data-testid="button-view-cards"
            >
              <Grid className="h-4 w-4 mr-1" />
              {screenSize !== 'mobile' && 'Cards'}
            </Button>
            <Button
              variant={viewMode === 'single' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('single')}
              className="h-8 px-3"
              data-testid="button-view-single"
            >
              <SingleIcon className="h-4 w-4 mr-1" />
              {screenSize !== 'mobile' && 'Single'}
            </Button>
          </div>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-blue-400 dark:text-blue-500" />
          <Input
            type="text"
            placeholder="Search items..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1); // Reset to first page when searching
            }}
            className="pl-10 border-blue-200 dark:border-blue-700 focus:border-blue-400 dark:focus:border-blue-500 focus:ring-blue-400 dark:focus:ring-blue-500 bg-white dark:bg-gray-800 dark:text-gray-200"
            data-testid="input-search-table-items"
          />
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-hidden">
        {items.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <Card className="w-full max-w-md">
              <CardContent className="pt-6">
                <div className="text-center space-y-4">
                  <Package className="h-12 w-12 mx-auto text-muted-foreground" />
                  <div>
                    <h3 className="text-lg font-semibold">No Items Found</h3>
                    <p className="text-sm text-muted-foreground">
                      {searchTerm ? `No items match "${searchTerm}"` : 'This category has no items'}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        ) : viewMode === 'table' ? (
          // Table View
          <div className="h-full overflow-auto">
            <Table className="min-w-full w-max">
              <TableHeader className="sticky top-0 z-20 bg-white dark:bg-gray-950 shadow-sm">
                <TableRow>
                    <TableHead className="w-[50px] sticky left-0 z-30 bg-white dark:bg-gray-950 border-r border-gray-200 dark:border-gray-700" style={{ position: 'sticky', top: '0px', left: '0px' }}>
                      <Checkbox 
                        checked={items.length > 0 && items.every((item: ArenaItem) => selectedItems.has(item.guid))}
                        onCheckedChange={(checked) => handleSelectAll(!!checked, items)}
                        data-testid="checkbox-select-all"
                        onClick={(e) => e.stopPropagation()}
                      />
                    </TableHead>
                    {isItemsMode && (
                      <>
                        <TableHead className="w-[60px] sticky left-[50px] z-30 bg-white dark:bg-gray-950 border-r border-gray-200 dark:border-gray-700" style={{ position: 'sticky', top: '0px', left: '50px' }}>
                          <div className="flex justify-center">
                            <Component className="h-4 w-4 text-muted-foreground" />
                          </div>
                        </TableHead>
                        <TableHead className="w-[60px] sticky left-[110px] z-30 bg-white dark:bg-gray-950 border-r border-gray-200 dark:border-gray-700" style={{ position: 'sticky', top: '0px', left: '110px' }}>
                          <div className="flex justify-center">
                            <Boxes className="h-4 w-4 text-muted-foreground" />
                          </div>
                        </TableHead>
                        <TableHead className="w-[50px] sticky left-[170px] z-30 bg-white dark:bg-gray-950 border-r border-gray-200 dark:border-gray-700" style={{ position: 'sticky', top: '0px', left: '170px' }}>
                          <div className="flex justify-center">
                            <Triangle className="h-4 w-4 text-muted-foreground" />
                          </div>
                        </TableHead>
                      </>
                    )}
                    <TableHead className={`w-[160px] sticky ${isItemsMode ? 'left-[220px]' : 'left-[50px]'} z-30 bg-white dark:bg-gray-950 border-r border-gray-200 dark:border-gray-700`} style={{ position: 'sticky', top: '0px', left: isItemsMode ? '220px' : '50px' }}>
                      <button
                        onClick={() => handleSort('number')}
                        className="flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                        data-testid="sort-number"
                      >
                        Number
                        {getSortIcon('number')}
                      </button>
                    </TableHead>
                    {isItemsMode ? (
                      <>
                        <TableHead style={{ position: 'sticky', top: '0px' }}>
                          <button
                            onClick={() => handleSort('name')}
                            className="flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                            data-testid="sort-name"
                          >
                            Name
                            {getSortIcon('name')}
                          </button>
                        </TableHead>
                        <TableHead className="w-[250px]" style={{ position: 'sticky', top: '0px' }}>
                          <button
                            onClick={() => handleSort('description')}
                            className="flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                            data-testid="sort-description"
                          >
                            Description
                            {getSortIcon('description')}
                          </button>
                        </TableHead>
                      </>
                    ) : (
                      <>
                        <TableHead style={{ position: 'sticky', top: '0px' }}>
                          <button
                            onClick={() => handleSort('title')}
                            className="flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                            data-testid="sort-title"
                          >
                            Title
                            {getSortIcon('title')}
                          </button>
                        </TableHead>
                        <TableHead className="w-[140px]" style={{ position: 'sticky', top: '0px' }}>
                          <button
                            onClick={() => handleSort('implementationStatus')}
                            className="flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                            data-testid="sort-impl-status"
                          >
                            Implementation
                            {getSortIcon('implementationStatus')}
                          </button>
                        </TableHead>
                        <TableHead className="w-[140px]" style={{ position: 'sticky', top: '0px' }}>
                          <button
                            onClick={() => handleSort('lifecycleStatus')}
                            className="flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                            data-testid="sort-lifecycle-status"
                          >
                            Lifecycle Status
                            {getSortIcon('lifecycleStatus')}
                          </button>
                        </TableHead>
                        <TableHead className="w-[200px]" style={{ position: 'sticky', top: '0px' }}>
                          Workflow Progress
                        </TableHead>
                      </>
                    )}
                    <TableHead className="hidden md:table-cell" style={{ position: 'sticky', top: '0px' }}>
                      <button
                        onClick={() => handleSort('category')}
                        className="flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                        data-testid="sort-category"
                      >
                        Category
                        {getSortIcon('category')}
                      </button>
                    </TableHead>
                    <TableHead className="hidden lg:table-cell w-[100px]" style={{ position: 'sticky', top: '0px' }}>
                      <button
                        onClick={() => handleSort('creationDateTime')}
                        className="flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                        data-testid="sort-created"
                      >
                        Created
                        {getSortIcon('creationDateTime')}
                      </button>
                    </TableHead>
                    {isItemsMode && (
                      <>
                        <TableHead className="hidden xl:table-cell w-[100px]">
                          <button
                            onClick={() => handleSort('effectiveDateTime')}
                            className="flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                            data-testid="sort-effective"
                          >
                            Effective
                            {getSortIcon('effectiveDateTime')}
                          </button>
                        </TableHead>
                        <TableHead className="hidden lg:table-cell w-[80px]">
                          <button
                            onClick={() => handleSort('revisionNumber')}
                            className="flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                            data-testid="sort-revision"
                          >
                            Rev #
                            {getSortIcon('revisionNumber')}
                          </button>
                        </TableHead>
                        <TableHead className="hidden lg:table-cell w-[100px]">
                          <button
                            onClick={() => handleSort('revisionStatus')}
                            className="flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                            data-testid="sort-rev-status"
                          >
                            Rev Status
                            {getSortIcon('revisionStatus')}
                          </button>
                        </TableHead>
                        <TableHead className="hidden lg:table-cell w-[120px]">
                          <button
                            onClick={() => handleSort('lifecyclePhase')}
                            className="flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                            data-testid="sort-lifecycle"
                          >
                            Lifecycle
                            {getSortIcon('lifecyclePhase')}
                          </button>
                        </TableHead>
                      </>
                    )}
                    {isChangesMode && (
                      <>
                        <TableHead className="hidden lg:table-cell w-[100px]">
                          <button
                            onClick={() => handleSort('submissionDateTime')}
                            className="flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                            data-testid="sort-submitted"
                          >
                            Submitted
                            {getSortIcon('submissionDateTime')}
                          </button>
                        </TableHead>
                        <TableHead className="hidden xl:table-cell w-[100px]">
                          <button
                            onClick={() => handleSort('effectiveDateTime')}
                            className="flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                            data-testid="sort-effective"
                          >
                            Effective
                            {getSortIcon('effectiveDateTime')}
                          </button>
                        </TableHead>
                      </>
                    )}
                    {/* Dynamic Custom Attribute Columns for common attributes */}
                    {items.length > 0 && (() => {
                      // Get common custom attributes across items
                      const attributeFrequency: Record<string, number> = {};
                      items.forEach((item: ArenaItem) => {
                        (item as any).additionalAttributes?.forEach((attr: any) => {
                          if (attr.name && attr.value && attr.value !== '(blank)') {
                            attributeFrequency[attr.name] = (attributeFrequency[attr.name] || 0) + 1;
                          }
                        });
                      });
                      
                      // Get all common attributes (no arbitrary limit)
                      const topAttributes = Object.entries(attributeFrequency)
                        .filter(([name, count]) => count > 0) // Only show attributes that exist
                        .sort(([,a], [,b]) => b - a)
                        .map(([name]) => name);
                      
                      return topAttributes.map((attrName) => (
                        <TableHead key={attrName} className="hidden xl:table-cell w-[120px]">
                          <button
                            className="flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                            data-testid={`header-attr-${attrName.toLowerCase().replace(/[^a-z0-9]/g, '-')}`}
                          >
                            <span className="truncate">{attrName}</span>
                          </button>
                        </TableHead>
                      ));
                    })()}
                    <TableHead className="w-[50px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item: ArenaItem) => (
                    <TableRow
                      key={item.guid}
                      className="cursor-pointer hover:bg-blue-50"
                      onClick={() => handleItemClick(item)}
                      data-testid={`row-item-${item.number || item.guid}`}
                    >
                      <TableCell className="sticky left-0 z-10 bg-white dark:bg-gray-950 border-r border-gray-200 dark:border-gray-700" onClick={(e) => e.stopPropagation()}>
                        <Checkbox 
                          checked={selectedItems.has(item.guid)}
                          onCheckedChange={(checked) => handleSelectItem(item.guid, !!checked)}
                          data-testid={`checkbox-item-${item.guid}`}
                        />
                      </TableCell>
                      {isItemsMode && (
                        <>
                          <TableCell className="text-center sticky left-[50px] z-10 bg-white dark:bg-gray-950 border-r border-gray-200 dark:border-gray-700">
                            <div className="flex justify-center">
                              {item.inAssembly && (
                                <Component className="h-4 w-4 text-orange-600" />
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-center sticky left-[110px] z-10 bg-white dark:bg-gray-950 border-r border-gray-200 dark:border-gray-700">
                            <div className="flex justify-center">
                              {((item as any).assemblyType === 'TOP_LEVEL_ASSEMBLY' || (item as any).assemblyType === 'SUB_ASSEMBLY') && (
                                <Boxes className="h-4 w-4 text-blue-600" />
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-center sticky left-[170px] z-10 bg-white dark:bg-gray-950 border-r border-gray-200 dark:border-gray-700">
                            <div className="flex justify-center">
                              {(item.modifiedBom || item.modifiedFiles || item.modifiedSourcing || item.modifiedSpecs) && (
                                <div title="Working revision has modifications">
                                  <Triangle className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                                </div>
                              )}
                            </div>
                          </TableCell>
                        </>
                      )}
                      <TableCell className={`font-medium sticky ${isItemsMode ? 'left-[220px]' : 'left-[50px]'} z-10 bg-white dark:bg-gray-950 border-r border-gray-200 dark:border-gray-700`}>
                        <div className="text-sm font-semibold text-blue-800">
                          {item.number && item.url?.app ? (
                            <a 
                              href={item.url.app} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-200 underline hover:no-underline transition-colors"
                              data-testid={`link-item-${item.number}`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              {item.number}
                            </a>
                          ) : (
                            item.number || 'N/A'
                          )}
                        </div>
                      </TableCell>
                      {isItemsMode ? (
                        <>
                          <TableCell className="max-w-[300px]">
                            <div className="space-y-1">
                              <div className="font-medium break-words">{item.name || 'Unnamed Item'}</div>
                              <div className="text-xs text-muted-foreground md:hidden">
                                {typeof item.category === 'object' ? item.category?.name : item.category || 'No category'}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="max-w-[300px]">
                            <div className="text-sm text-muted-foreground break-words">
                              {item.description || 'No description'}
                            </div>
                          </TableCell>
                        </>
                      ) : (
                        <>
                          <TableCell className="max-w-[400px]">
                            <div className="space-y-1">
                              <div className="font-medium break-words">{item.title || 'Untitled'}</div>
                              <div className="text-xs text-muted-foreground md:hidden">
                                {typeof item.category === 'object' ? item.category?.name : item.category || 'No category'}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="max-w-[140px]">
                            <Badge 
                              variant="outline"
                              className={`text-xs ${
                                (item.implementationStatus === 'CANCELLED' || item.implementationStatus === 'CANCELED') ? 'bg-red-100 text-red-800 border-red-300 dark:bg-red-900 dark:text-red-200 dark:border-red-700' :
                                item.implementationStatus === 'NOT_STARTED' ? 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-900 dark:text-blue-200 dark:border-blue-700' :
                                (item.implementationStatus === 'IN_PROGRESS' || item.implementationStatus === 'IN PROGRESS') ? 'bg-green-100 text-green-800 border-green-300 dark:bg-green-900 dark:text-green-200 dark:border-green-700' :
                                'bg-gray-100 text-gray-800 border-gray-300 dark:bg-gray-800 dark:text-gray-200 dark:border-gray-600'
                              }`}
                            >
                              {item.implementationStatus?.replace('_', ' ') || 'N/A'}
                            </Badge>
                          </TableCell>
                          <TableCell className="max-w-[140px]">
                            <Badge variant="outline" className="text-xs">
                              {(item as any).lifecycleStatus?.type?.replace('_', ' ') || 'N/A'}
                            </Badge>
                          </TableCell>
                          <TableCell className="max-w-[200px]">
                            <WorkflowProgressMonitor 
                              currentStatus={(item as any).lifecycleStatus?.type}
                              className="justify-center"
                            />
                          </TableCell>
                        </>
                      )}
                      <TableCell className="hidden md:table-cell">
                        <div className="text-sm text-muted-foreground max-w-[200px] truncate">
                          {typeof item.category === 'object' ? item.category?.name : item.category || 'No category'}
                        </div>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <div className="text-sm text-muted-foreground">
                          {formatDate(item.creationDateTime)}
                        </div>
                      </TableCell>
                      {isItemsMode && (
                        <>
                          <TableCell className="hidden xl:table-cell">
                            <div className="text-sm text-muted-foreground">
                              {formatDate(item.effectiveDateTime)}
                            </div>
                          </TableCell>
                          <TableCell className="hidden lg:table-cell">
                            <div className="text-sm font-medium">
                              {item.revisionNumber || 'N/A'}
                            </div>
                          </TableCell>
                          <TableCell className="hidden lg:table-cell">
                            {item.revisionStatus && (
                              <div className="flex items-center gap-1">
                                <Badge 
                                  variant="outline" 
                                  className={cn(
                                    "text-sm",
                                    item.revisionStatus === "WORKING" 
                                      ? "border-green-300 text-green-700 bg-green-50" 
                                      : "border-gray-300 text-gray-700 bg-gray-50"
                                  )}
                                >
                                  {item.revisionStatus}
                                </Badge>
                                {item.revisionStatus !== "WORKING" && (
                                  <AlertCircle className="h-3 w-3 text-yellow-500" title="Read-only: Only Working revisions can be edited" />
                                )}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="hidden lg:table-cell">
                            {item.lifecyclePhase && (
                              <Badge 
                                variant="outline" 
                                className={cn(
                                  "text-sm",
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
                          </TableCell>
                        </>
                      )}
                      {isChangesMode && (
                        <>
                          <TableCell className="hidden lg:table-cell">
                            <div className="text-sm text-muted-foreground">
                              {formatDate(item.submissionDateTime)}
                            </div>
                          </TableCell>
                          <TableCell className="hidden xl:table-cell">
                            <div className="text-sm text-muted-foreground">
                              {formatDate(item.effectiveDateTime)}
                            </div>
                          </TableCell>
                        </>
                      )}
                      {/* Dynamic Custom Attribute Cells */}
                      {items.length > 0 && (() => {
                        // Get common custom attributes across items
                        const attributeFrequency: Record<string, number> = {};
                        items.forEach((item: ArenaItem) => {
                          (item as any).additionalAttributes?.forEach((attr: any) => {
                            if (attr.name && attr.value && attr.value !== '(blank)') {
                              attributeFrequency[attr.name] = (attributeFrequency[attr.name] || 0) + 1;
                            }
                          });
                        });
                        
                        // Get all common attributes (no arbitrary limit)
                        const topAttributes = Object.entries(attributeFrequency)
                          .filter(([name, count]) => count > 0) // Only show attributes that exist
                          .sort(([,a], [,b]) => b - a)
                          .map(([name]) => name);
                        
                        return topAttributes.map((attrName) => {
                          const attr = (item as any).additionalAttributes?.find(
                            (a: any) => a.name === attrName
                          );
                          const value = attr?.value;
                          
                          return (
                            <TableCell key={attrName} className="hidden xl:table-cell">
                              {isEditMode && selectedItems.has(item.guid) ? (
                                <div onClick={(e) => e.stopPropagation()}>
                                  {attr?.fieldType === 'DATE' || attr?.fieldType === 'DATETIME' ? (
                                    <Input
                                      type="date"
                                      className="text-sm h-8 w-full max-w-[120px]"
                                      defaultValue={value && value !== '(blank)' ? 
                                        (typeof value === 'string' && value.includes('T') ? 
                                          value.split('T')[0] : 
                                          value) : ''}
                                      onChange={(e) => {
                                        const newValue = e.target.value;
                                        setEditedAttributes(prev => ({
                                          ...prev,
                                          [item.guid]: {
                                            ...prev[item.guid],
                                            [attr.guid]: newValue
                                          }
                                        }));
                                      }}
                                      data-testid={`date-attr-${attrName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${item.guid}`}
                                    />
                                  ) : (attr?.fieldType === 'DROP_DOWN' || attr?.fieldType === 'FIXED_DROP_DOWN') ? (() => {
                                    // Find the attribute definition from category attributes
                                    const attrDef = currentCategoryAttributes?.results?.find(
                                      (catAttr: any) => catAttr.guid === attr?.guid || catAttr.name === attr?.name
                                    );
                                    const possibleValues = attrDef?.possibleValues || [];
                                    const isMultiSelect = attr?.multiSelect === true || attrDef?.multiSelect === true;
                                    
                                    if (isMultiSelect) {
                                      // Multi-select dropdown using multiple checkboxes  
                                      // Handle semicolon-separated values from Arena PLM
                                      let currentValues = [];
                                      if (Array.isArray(value)) {
                                        currentValues = value;
                                      } else if (value && value !== '(blank)') {
                                        // Split semicolon-separated values
                                        currentValues = String(value).split(';').map(v => v.trim()).filter(v => v);
                                      }
                                      
                                      return (
                                        <div className="relative">
                                          <Select value="">
                                            <SelectTrigger className="text-sm h-8 w-full max-w-[120px]">
                                              <SelectValue placeholder={currentValues.length > 0 ? `${currentValues.length} selected` : "Select..."} />
                                            </SelectTrigger>
                                            <SelectContent>
                                              {possibleValues.length > 0 ? (
                                                possibleValues.map((option: string, idx: number) => {
                                                  // Check both current values and any edited values
                                                  const editedValues = editedAttributes[item.guid]?.[attr.guid];
                                                  const finalValues = editedValues !== undefined ? 
                                                    (Array.isArray(editedValues) ? editedValues : [editedValues]) : 
                                                    currentValues;
                                                  const isSelected = finalValues.includes(option);
                                                  
                                                  return (
                                                    <div key={idx} className="flex items-center space-x-2 px-2 py-1 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
                                                      onClick={(e) => {
                                                        e.preventDefault();
                                                        e.stopPropagation();
                                                        const newValues = isSelected 
                                                          ? finalValues.filter(v => v !== option)
                                                          : [...finalValues, option];
                                                        setEditedAttributes(prev => ({
                                                          ...prev,
                                                          [item.guid]: {
                                                            ...prev[item.guid],
                                                            [attr.guid]: newValues
                                                          }
                                                        }));
                                                      }}
                                                    >
                                                      <Checkbox 
                                                        checked={isSelected}
                                                        onChange={() => {}} // Controlled by the div click
                                                      />
                                                      <span className="text-sm">{option}</span>
                                                    </div>
                                                  );
                                                })
                                              ) : (
                                                <div className="px-2 py-1 text-sm text-gray-500">No options available</div>
                                              )}
                                            </SelectContent>
                                          </Select>
                                        </div>
                                      );
                                    } else {
                                      // Single-select dropdown
                                      return (
                                        <Select 
                                          defaultValue={Array.isArray(value) ? value[0] : (value && value !== '(blank)' ? String(value) : '')}
                                          onValueChange={(newValue) => {
                                            setEditedAttributes(prev => ({
                                              ...prev,
                                              [item.guid]: {
                                                ...prev[item.guid],
                                                [attr.guid]: newValue
                                              }
                                            }));
                                          }}
                                        >
                                          <SelectTrigger className="text-sm h-8 w-full max-w-[120px]">
                                            <SelectValue placeholder="Select..." />
                                          </SelectTrigger>
                                          <SelectContent>
                                            {possibleValues.length > 0 ? (
                                              possibleValues.map((option: string, idx: number) => (
                                                <SelectItem key={idx} value={option}>
                                                  {option}
                                                </SelectItem>
                                              ))
                                            ) : (
                                              <SelectItem value="no-options" disabled>No options available</SelectItem>
                                            )}
                                          </SelectContent>
                                        </Select>
                                      );
                                    }
                                  })()
                                  : attr?.fieldType === 'BOOLEAN' ? (
                                    <Select 
                                      defaultValue={value === true || value === 'true' ? 'true' : 'false'}
                                      onValueChange={(newValue) => {
                                        setEditedAttributes(prev => ({
                                          ...prev,
                                          [item.guid]: {
                                            ...prev[item.guid],
                                            [attr.guid]: newValue === 'true'
                                          }
                                        }));
                                      }}
                                    >
                                      <SelectTrigger className="text-sm h-8 w-full max-w-[120px]">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="true">Yes</SelectItem>
                                        <SelectItem value="false">No</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  ) : attr?.fieldType === 'NUMBER' || attr?.fieldType === 'POSITIVE_DOUBLE' ? (
                                    <Input
                                      type="number"
                                      className="text-sm h-8 w-full max-w-[120px]"
                                      defaultValue={value && value !== '(blank)' ? String(value) : ''}
                                      placeholder="Enter number"
                                      onChange={(e) => {
                                        const newValue = e.target.value;
                                        setEditedAttributes(prev => ({
                                          ...prev,
                                          [item.guid]: {
                                            ...prev[item.guid],
                                            [attr.guid]: newValue
                                          }
                                        }));
                                      }}
                                      data-testid={`number-attr-${attrName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${item.guid}`}
                                    />
                                  ) : attr?.fieldType === 'MULTI_LINE_TEXT' ? (
                                    <textarea
                                      className="text-sm h-16 w-full max-w-[120px] p-2 border rounded resize-none"
                                      defaultValue={value && value !== '(blank)' ? String(value) : ''}
                                      placeholder="Enter text"
                                      onChange={(e) => {
                                        const newValue = e.target.value;
                                        setEditedAttributes(prev => ({
                                          ...prev,
                                          [item.guid]: {
                                            ...prev[item.guid],
                                            [attr.guid]: newValue
                                          }
                                        }));
                                      }}
                                      data-testid={`textarea-attr-${attrName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${item.guid}`}
                                    />
                                  ) : (
                                    <Input
                                      className="text-sm h-8 w-full max-w-[120px]"
                                      defaultValue={Array.isArray(value) ? value.join(';') : (value && value !== '(blank)' ? String(value) : '')}
                                      placeholder="Enter value"
                                      onChange={(e) => {
                                        const newValue = e.target.value;
                                        setEditedAttributes(prev => ({
                                          ...prev,
                                          [item.guid]: {
                                            ...prev[item.guid],
                                            [attr.guid]: newValue
                                          }
                                        }));
                                      }}
                                      data-testid={`input-attr-${attrName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${item.guid}`}
                                    />
                                  )}
                                </div>
                              ) : (
                                <div className="text-sm text-muted-foreground max-w-[120px] truncate">
                                  {Array.isArray(value) ? (
                                    <div className="flex flex-wrap gap-1">
                                      {value.slice(0, 2).map((val: string, idx: number) => (
                                        <Badge key={idx} variant="outline" className="text-xs">
                                          {val}
                                        </Badge>
                                      ))}
                                      {value.length > 2 && <span className="text-xs">+{value.length - 2}</span>}
                                    </div>
                                  ) : value && value !== '(blank)' ? (
                                    String(value)
                                  ) : (
                                    'N/A'
                                  )}
                                </div>
                              )}
                            </TableCell>
                          );
                        });
                      })()}
                      <TableCell>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent side="right" className="p-0 border-0 bg-transparent shadow-none">
                            <ItemFlyout 
                              item={item}
                              arenaSessionId={arenaSessionId || ''}
                              arenaGet={arenaGet}
                              formatDate={formatDate}
                              objectType={isItemsMode ? 'items' : isChangesMode ? 'changes' : isRequestsMode ? 'requests' : 'items'}
                            />
                          </PopoverContent>
                        </Popover>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
          </div>
        ) : viewMode === 'cards' ? (
          // Cards View
          <div className="flex-1 overflow-hidden">
            <ScrollArea className="h-full">
              <div className={cn(
                "p-4 grid gap-4",
                screenSize === 'mobile' ? 'grid-cols-1' : 
                screenSize === 'tablet' ? 'grid-cols-2' : 
                'grid-cols-3 xl:grid-cols-4'
              )}>
                {items.map((item: ArenaItem) => (
                  <Card
                    key={item.guid}
                    className={cn(
                      "cursor-pointer transition-all duration-200 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 hover:from-blue-100 hover:to-indigo-100 dark:hover:from-blue-800/30 dark:hover:to-indigo-800/30 hover:border-blue-300 dark:hover:border-blue-600 hover:shadow-lg touch-manipulation",
                      screenSize === 'mobile' ? "p-4 min-h-[140px]" : "p-4 min-h-[160px]"
                    )}
                    onClick={() => handleItemClick(item)}
                    data-testid={`card-item-${item.number || item.guid}`}
                  >
                    <CardContent className="p-0 space-y-3">
                      {/* Header */}
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-bold text-blue-800 truncate">
                            {item.number && item.url?.app ? (
                              <a 
                                href={item.url.app} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-200 underline hover:no-underline transition-colors"
                                data-testid={`link-item-${item.number}`}
                                onClick={(e) => e.stopPropagation()}
                              >
                                {item.number}
                              </a>
                            ) : (
                              item.number || 'N/A'
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground mt-1">
                            {typeof item.category === 'object' ? item.category?.name : item.category || 'No category'}
                          </div>
                        </div>
                        <Button variant="ghost" size="sm" className="h-6 w-6 p-0 flex-shrink-0">
                          <MoreHorizontal className="h-3 w-3" />
                        </Button>
                      </div>

                      {/* Item Name */}
                      <div>
                        <h4 className="text-sm font-medium text-foreground line-clamp-2 leading-tight">
                          {item.name || item.title || 'Unnamed Item'}
                        </h4>
                      </div>

                      {/* Dates and Revision */}
                      <div className="space-y-2">
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>Created: {formatDate(item.creationDateTime)}</span>
                          <span>Rev: {item.revisionNumber || 'N/A'}</span>
                        </div>
                        {item.effectiveDateTime && (
                          <div className="text-xs text-muted-foreground">
                            Effective: {formatDate(item.effectiveDateTime)}
                          </div>
                        )}
                      </div>

                      {/* Status Badges & Creator */}
                      <div className="flex items-center justify-between pt-2">
                        <div className="flex flex-wrap gap-1">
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
                          {item.revisionStatus && (
                            <Badge variant="outline" className="text-xs border-blue-300 text-blue-700 bg-blue-50">
                              {item.revisionStatus}
                            </Badge>
                          )}
                        </div>
                        {item.creator && (
                          <div className="text-xs text-muted-foreground truncate max-w-[80px]">
                            {item.creator.fullName.split(' ')[0]}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </ScrollArea>
          </div>
        ) : viewMode === 'single' ? (
          // Single View - Type-specific rendering
          <div className="flex-1 overflow-hidden flex flex-col h-full">
            {/* Navigation Controls */}
            <div className="border-b p-3 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => navigateToFirst()}
                  disabled={currentSingleIndex === 0}
                  className="p-1 rounded hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  data-testid="nav-first"
                >
                  <SkipBack className="h-4 w-4 text-blue-600" />
                </button>
                <button
                  onClick={() => navigateToPrevious()}
                  disabled={currentSingleIndex === 0}
                  className="p-1 rounded hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  data-testid="nav-previous"
                >
                  <ChevronLeft className="h-4 w-4 text-blue-600" />
                </button>
              </div>
              
              <div className="text-sm text-muted-foreground">
                {totalCount > 0 ? `${currentSingleIndex + 1} of ${totalCount}` : '0 of 0'}
              </div>
              
              <div className="flex items-center gap-2">
                <button
                  onClick={() => navigateToNext(totalCount)}
                  disabled={currentSingleIndex >= totalCount - 1}
                  className="p-1 rounded hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  data-testid="nav-next"
                >
                  <ChevronRight className="h-4 w-4 text-blue-600" />
                </button>
                <button
                  onClick={() => navigateToLast(totalCount)}
                  disabled={currentSingleIndex >= totalCount - 1}
                  className="p-1 rounded hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  data-testid="nav-last"
                >
                  <SkipForward className="h-4 w-4 text-blue-600" />
                </button>
              </div>
            </div>
            
            {/* Type-specific Content Display */}
            <div className="flex-1 overflow-hidden">
              {items.length > 0 && items[currentSingleIndex] ? (
                <>
                  {isFilesMode ? (
                    // Files: Show FileOutput component
                    <FileOutput fileGuid={items[currentSingleIndex].guid} />
                  ) : isItemsMode ? (
                    // Items: Show SingleItemView (existing component for items)
                    <SingleItemView 
                      item={items[currentSingleIndex]}
                      currentIndex={currentSingleIndex}
                      arenaSessionId={arenaSessionId}
                      arenaGet={arenaGet}
                      formatDate={formatDate}
                      isEditMode={isEditMode}
                      editedAttributes={editedAttributes}
                      objectType="items"
                      onAttributeChange={(itemGuid, attrGuid, value) => {
                        setEditedAttributes(prev => ({
                          ...prev,
                          [itemGuid]: {
                            ...prev[itemGuid],
                            [attrGuid]: value
                          }
                        }));
                      }}
                    />
                  ) : isChangesMode ? (
                    // Changes: Use SingleItemView with changes object type
                    <SingleItemView 
                      item={items[currentSingleIndex]}
                      currentIndex={currentSingleIndex}
                      arenaSessionId={arenaSessionId}
                      arenaGet={arenaGet}
                      formatDate={formatDate}
                      isEditMode={isEditMode}
                      editedAttributes={editedAttributes}
                      objectType="changes"
                      onAttributeChange={(itemGuid, attrGuid, value) => {
                        setEditedAttributes(prev => ({
                          ...prev,
                          [itemGuid]: {
                            ...prev[itemGuid],
                            [attrGuid]: value
                          }
                        }));
                      }}
                    />
                  ) : isQualityMode ? (
                    // Quality: Use specialized QualitySingleView for step editing
                    <QualitySingleView 
                      item={items[currentSingleIndex]}
                      currentIndex={currentSingleIndex}
                      arenaSessionId={arenaSessionId || ''}
                      arenaGet={arenaGet}
                      formatDate={formatDate}
                    />
                  ) : isRequestsMode ? (
                    // Requests: Use SingleItemView with requests object type
                    <SingleItemView 
                      item={items[currentSingleIndex]}
                      currentIndex={currentSingleIndex}
                      arenaSessionId={arenaSessionId}
                      arenaGet={arenaGet}
                      formatDate={formatDate}
                      isEditMode={isEditMode}
                      editedAttributes={editedAttributes}
                      objectType="requests"
                      onAttributeChange={(itemGuid, attrGuid, value) => {
                        setEditedAttributes(prev => ({
                          ...prev,
                          [itemGuid]: {
                            ...prev[itemGuid],
                            [attrGuid]: value
                          }
                        }));
                      }}
                    />
                  ) : (
                    // Default: Use SingleItemView for other types
                    <SingleItemView 
                      item={items[currentSingleIndex]}
                      currentIndex={currentSingleIndex}
                      arenaSessionId={arenaSessionId}
                      arenaGet={arenaGet}
                      formatDate={formatDate}
                      isEditMode={isEditMode}
                      editedAttributes={editedAttributes}
                      objectType="items"
                      onAttributeChange={(itemGuid, attrGuid, value) => {
                        setEditedAttributes(prev => ({
                          ...prev,
                          [itemGuid]: {
                            ...prev[itemGuid],
                            [attrGuid]: value
                          }
                        }));
                      }}
                    />
                  )}
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center">
                  <div className="text-center">
                    <Package className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                    <p className="text-muted-foreground">No items to display</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>

      {/* Pagination */}
      {totalPages > 1 && viewMode !== 'single' && (
        <div className="border-t p-3 flex items-center justify-between flex-shrink-0">
          <div className="text-sm text-muted-foreground">
            Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, totalCount)} of {totalCount}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium">
              Page {currentPage} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Item Detail Flyout */}
      <Sheet open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <SheetContent className="w-full sm:w-[600px] p-0 overflow-hidden">
          <SheetHeader className="p-6 border-b">
            <div className="flex items-start justify-between">
              <div>
                <SheetTitle className="text-xl font-bold text-blue-800">
                  {itemDetail?.name || 'Item Details'}
                </SheetTitle>
                <SheetDescription className="text-sm text-muted-foreground mt-1">
                  {itemDetail?.number} • {itemDetail?.category?.name}
                </SheetDescription>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsDetailOpen(false)}
                className="h-6 w-6 rounded-full"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </SheetHeader>

          <ScrollArea className="flex-1 h-[calc(100vh-140px)]">
            <div className={cn("space-y-6", isQualityMode ? "p-0" : "p-6")}>
              {isDetailLoading ? (
                <div className="space-y-4 p-6">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="space-y-2">
                      <Skeleton className="h-4 w-24" />
                      <Skeleton className="h-4 w-48" />
                    </div>
                  ))}
                </div>
              ) : itemDetail ? (
                isQualityMode ? (
                  // Quality items: Use compact QualityFlyout
                  <QualityFlyout 
                    item={itemDetail}
                    arenaSessionId={arenaSessionId || ''}
                    arenaGet={arenaGet}
                    formatDate={formatDate}
                  />
                ) : (
                <>
                  {/* Basic Information */}
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base flex items-center gap-2">
                        <Info className="h-4 w-4" />
                        Basic Information
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-medium text-muted-foreground">Number</label>
                          <p className="text-sm font-semibold">{itemDetail.number}</p>
                        </div>
                        <div>
                          <label className="text-xs font-medium text-muted-foreground">Revision</label>
                          <p className="text-sm">{itemDetail.revisionNumber || 'N/A'}</p>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-xs font-medium text-muted-foreground">Description</label>
                          <p className="text-sm">{itemDetail.description || 'No description'}</p>
                        </div>
                        <div>
                          <label className="text-xs font-medium text-muted-foreground">Status</label>
                          <Badge variant="outline" className="text-xs border-blue-300 text-blue-700 bg-blue-50">
                            {itemDetail.revisionStatus || 'Unknown'}
                          </Badge>
                        </div>
                        <div>
                          <label className="text-xs font-medium text-muted-foreground">Lifecycle Phase</label>
                          <Badge 
                            variant="outline" 
                            className={cn(
                              "text-sm",
                              (itemDetail.lifecyclePhase?.name.toLowerCase().includes('production') || 
                               itemDetail.lifecyclePhase?.name.toLowerCase().includes('released')) && "border-green-500 text-green-700 bg-green-50",
                              itemDetail.lifecyclePhase?.name.toLowerCase().includes('design') && "border-blue-500 text-blue-700 bg-blue-50",
                              (itemDetail.lifecyclePhase?.name.toLowerCase().includes('unreleased') || 
                               itemDetail.lifecyclePhase?.name.toLowerCase().includes('pending') ||
                               itemDetail.lifecyclePhase?.name.toLowerCase().includes('draft')) && "border-red-500 text-red-700 bg-red-50"
                            )}
                          >
                            {itemDetail.lifecyclePhase?.name || 'Unknown'}
                          </Badge>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Technical Details */}
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base flex items-center gap-2">
                        <Tag className="h-4 w-4" />
                        Technical Details
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {itemDetail.assemblyType && (
                          <div>
                            <label className="text-xs font-medium text-muted-foreground">Assembly Type</label>
                            <p className="text-sm">{itemDetail.assemblyType.replace(/_/g, ' ')}</p>
                          </div>
                        )}
                        {itemDetail.procurementType && (
                          <div>
                            <label className="text-xs font-medium text-muted-foreground">Procurement Type</label>
                            <p className="text-sm">{itemDetail.procurementType}</p>
                          </div>
                        )}
                        {itemDetail.uom && (
                          <div>
                            <label className="text-xs font-medium text-muted-foreground">Unit of Measure</label>
                            <p className="text-sm">{itemDetail.uom}</p>
                          </div>
                        )}
                        <div>
                          <label className="text-xs font-medium text-muted-foreground">Off The Shelf</label>
                          <p className="text-sm">{itemDetail.offTheShelf ? 'Yes' : 'No'}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* People & Dates */}
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base flex items-center gap-2">
                        <User className="h-4 w-4" />
                        People & Dates
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-medium text-muted-foreground">Creator</label>
                          <p className="text-sm">{itemDetail.creator?.fullName}</p>
                          <p className="text-xs text-muted-foreground">{itemDetail.creator?.email}</p>
                        </div>
                        {itemDetail.owner && (
                          <div>
                            <label className="text-xs font-medium text-muted-foreground">Owner</label>
                            <p className="text-sm">{itemDetail.owner.fullName}</p>
                            <p className="text-xs text-muted-foreground">{itemDetail.owner.email}</p>
                          </div>
                        )}
                        <div>
                          <label className="text-xs font-medium text-muted-foreground">Created</label>
                          <p className="text-sm">{new Date(itemDetail.creationDateTime).toLocaleDateString()}</p>
                        </div>
                        {itemDetail.effectiveDateTime && (
                          <div>
                            <label className="text-xs font-medium text-muted-foreground">Effective</label>
                            <p className="text-sm">{new Date(itemDetail.effectiveDateTime).toLocaleDateString()}</p>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Custom Fields */}
                  {itemDetail.additionalAttributes && itemDetail.additionalAttributes.length > 0 && (
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                          <FileText className="h-4 w-4" />
                          Custom Fields
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        {itemDetail.additionalAttributes.map((attr: AdditionalAttribute) => (
                          <div key={attr.guid}>
                            <label className="text-xs font-medium text-muted-foreground">{attr.name}</label>
                            <div className="mt-1">
                              {Array.isArray(attr.value) ? (
                                <div className="flex flex-wrap gap-1">
                                  {attr.value.map((val: any, idx: number) => (
                                    <Badge key={idx} variant="outline" className="text-xs">
                                      {val === "(blank)" ? "Not set" : String(val)}
                                    </Badge>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-sm">
                                  {attr.value === "(blank)" ? (
                                    <span className="text-muted-foreground italic">Not set</span>
                                  ) : (
                                    String(attr.value)
                                  )}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  )}

                  {/* Where Used Section */}
                  <WhereUsedSection itemGuid={itemDetail.guid} />
                </>
                )
              ) : (
                <Card>
                  <CardContent className="pt-6 text-center">
                    <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="text-lg font-semibold mb-2">Failed to Load Details</h3>
                    <p className="text-sm text-muted-foreground">
                      Unable to fetch detailed information for this item
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>

      {/* Bulk Creation Flyout */}
      {isBulkCreationOpen && (
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 transition-opacity duration-300"
            onClick={() => setIsBulkCreationOpen(false)}
          />
          
          {/* Flyout Panel */}
          <div className="fixed right-0 top-0 h-full w-full max-w-md bg-white dark:bg-gray-900 border-l border-gray-200 dark:border-gray-700 shadow-xl z-50 transform transition-transform duration-300">
            <div className="px-6 py-4 border-b border-green-100 dark:border-gray-600 bg-green-50 dark:bg-gray-800">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-green-800 dark:text-green-300">Bulk Item Creation</h3>
                <button
                  onClick={() => setIsBulkCreationOpen(false)}
                  className="p-1 hover:bg-green-100 dark:hover:bg-gray-700 rounded transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            
            <div className="p-6 overflow-y-auto h-full">
              <div className="space-y-6">
                {/* Row Count */}
                <div>
                  <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">Number of Items to Create</Label>
                  <Input
                    type="number"
                    min="1"
                    max="100"
                    value={bulkCreationConfig.rowCount}
                    onChange={(e) => setBulkCreationConfig(prev => ({ 
                      ...prev, 
                      rowCount: Math.max(1, Math.min(100, parseInt(e.target.value) || 1))
                    }))}
                    className="mt-1"
                    data-testid="input-bulk-row-count"
                  />
                </div>

                {/* Number Field */}
                <div className="border rounded-lg p-3 space-y-2 bg-blue-50 dark:bg-blue-950/30">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-medium text-blue-700 dark:text-blue-300">Item Number</Label>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="random-number"
                        checked={bulkCreationConfig.attributes.number?.random ?? true}
                        onCheckedChange={(checked) => 
                          setBulkCreationConfig(prev => ({
                            ...prev,
                            attributes: {
                              ...prev.attributes,
                              number: {
                                ...prev.attributes.number,
                                random: !!checked
                              }
                            }
                          }))
                        }
                      />
                      <Label htmlFor="random-number" className="text-xs text-gray-500">Random</Label>
                    </div>
                  </div>
                  
                  <Input
                    type="text"
                    placeholder="Enter item number pattern (e.g., MA-20003)"
                    value={bulkCreationConfig.attributes.number?.value || ''}
                    onChange={(e) => setBulkCreationConfig(prev => ({
                      ...prev,
                      attributes: {
                        ...prev.attributes,
                        number: {
                          ...prev.attributes.number,
                          value: e.target.value
                        }
                      }
                    }))}
                    data-testid="input-number"
                  />
                </div>

                {/* Name Field */}
                <div className="border rounded-lg p-3 space-y-2 bg-green-50 dark:bg-green-950/30">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-medium text-green-700 dark:text-green-300">Item Name</Label>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="random-name"
                        checked={bulkCreationConfig.attributes.name?.random ?? true}
                        onCheckedChange={(checked) => 
                          setBulkCreationConfig(prev => ({
                            ...prev,
                            attributes: {
                              ...prev.attributes,
                              name: {
                                ...prev.attributes.name,
                                random: !!checked
                              }
                            }
                          }))
                        }
                      />
                      <Label htmlFor="random-name" className="text-xs text-gray-500">Random</Label>
                    </div>
                  </div>
                  
                  <Input
                    type="text"
                    placeholder="Enter item name pattern (e.g., Equipment Item)"
                    value={bulkCreationConfig.attributes.name?.value || ''}
                    onChange={(e) => setBulkCreationConfig(prev => ({
                      ...prev,
                      attributes: {
                        ...prev.attributes,
                        name: {
                          ...prev.attributes.name,
                          value: e.target.value
                        }
                      }
                    }))}
                    data-testid="input-name"
                  />
                </div>

                {/* Item Category Selection */}
                <div>
                  <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">Item Category</Label>
                  <Select 
                    value={bulkCreationConfig.selectedCategoryGuid} 
                    onValueChange={(value) => setBulkCreationConfig(prev => ({ 
                      ...prev, 
                      selectedCategoryGuid: value,
                      attributes: {} // Reset attributes when category changes
                    }))}
                  >
                    <SelectTrigger className="w-full mt-1">
                      <SelectValue placeholder="Select an item category..." />
                    </SelectTrigger>
                    <SelectContent>
                      {itemCategories?.results?.map((category: any) => (
                        <SelectItem key={category.guid} value={category.guid}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Attributes Section */}
                {bulkCreationConfig.selectedCategoryGuid && categoryAttributes?.results && (
                  <div>
                    <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">Attributes</Label>
                    <div className="mt-2 space-y-4 max-h-96 overflow-y-auto">
                      {categoryAttributes.results
                        .filter((attr: any) => attr.creatable && attr.editable)
                        .map((attr: any) => (
                        <div key={attr.guid} className="border rounded-lg p-3 space-y-2">
                          <div className="flex items-center justify-between">
                            <Label className="text-xs font-medium text-gray-600">{attr.name}</Label>
                            {attr.fieldType !== 'BOOLEAN' && (
                              <div className="flex items-center space-x-2">
                                <Checkbox
                                  id={`random-${attr.guid}`}
                                  checked={bulkCreationConfig.attributes[attr.guid]?.random ?? true}
                                  onCheckedChange={(checked) => 
                                    setBulkCreationConfig(prev => ({
                                      ...prev,
                                      attributes: {
                                        ...prev.attributes,
                                        [attr.guid]: {
                                          ...prev.attributes[attr.guid],
                                          random: !!checked
                                        }
                                      }
                                    }))
                                  }
                                />
                                <Label htmlFor={`random-${attr.guid}`} className="text-xs text-gray-500">Random</Label>
                              </div>
                            )}
                          </div>
                          
                          {attr.fieldType === 'DROP_DOWN' || attr.fieldType === 'FIXED_DROP_DOWN' ? (
                            <Select 
                              value={bulkCreationConfig.attributes[attr.guid]?.value || ''}
                              onValueChange={(value) => setBulkCreationConfig(prev => ({
                                ...prev,
                                attributes: {
                                  ...prev.attributes,
                                  [attr.guid]: {
                                    ...prev.attributes[attr.guid],
                                    value
                                  }
                                }
                              }))}

                            >
                              <SelectTrigger className="w-full">
                                <SelectValue placeholder={`Select ${attr.name}...`} />
                              </SelectTrigger>
                              <SelectContent>
                                {attr.possibleValues?.map((value: string) => (
                                  <SelectItem key={value} value={value}>
                                    {value}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          ) : attr.fieldType === 'BOOLEAN' ? (
                            <Checkbox
                              checked={bulkCreationConfig.attributes[attr.guid]?.value === 'true'}
                              onCheckedChange={(checked) => setBulkCreationConfig(prev => ({
                                ...prev,
                                attributes: {
                                  ...prev.attributes,
                                  [attr.guid]: {
                                    ...prev.attributes[attr.guid],
                                    value: checked ? 'true' : 'false'
                                  }
                                }
                              }))}
                            />
                          ) : (
                            <Input
                              type="text"
                              placeholder={attr.required ? `${attr.name} (required)` : `Enter ${attr.name}...`}
                              value={bulkCreationConfig.attributes[attr.guid]?.value || ''}
                              onChange={(e) => setBulkCreationConfig(prev => ({
                                ...prev,
                                attributes: {
                                  ...prev.attributes,
                                  [attr.guid]: {
                                    ...prev.attributes[attr.guid],
                                    value: e.target.value
                                  }
                                }
                              }))}

                              className={attr.required ? 'border-orange-300' : ''}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex gap-3 pt-4 border-t">
                  <Button
                    variant="outline"
                    onClick={() => setIsBulkCreationOpen(false)}
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleBulkCreate}
                    disabled={!bulkCreationConfig.selectedCategoryGuid}
                    className="flex-1 bg-green-600 hover:bg-green-700"
                  >
                    Create {bulkCreationConfig.rowCount} Items
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Bulk Delete Confirmation Dialog */}
      {isBulkDeleteOpen && (
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 transition-opacity duration-300"
            onClick={() => setIsBulkDeleteOpen(false)}
          />
          
          {/* Dialog */}
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 shadow-xl max-w-md w-full">
              <div className="px-6 py-4 border-b border-red-100 dark:border-gray-600 bg-red-50 dark:bg-gray-800">
                <h3 className="text-lg font-semibold text-red-800 dark:text-red-300">Confirm Bulk Delete</h3>
              </div>
              
              <div className="p-6">
                <p className="text-gray-700 dark:text-gray-300 mb-4">
                  Are you sure you want to delete <strong>{selectedItems.size} item(s)</strong>? This action cannot be undone.
                </p>
                
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    onClick={() => setIsBulkDeleteOpen(false)}
                    className="flex-1"
                    disabled={bulkDeleteMutation.isPending}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={confirmBulkDelete}
                    disabled={bulkDeleteMutation.isPending}
                    className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                  >
                    {bulkDeleteMutation.isPending ? 'Deleting...' : `Delete ${selectedItems.size} Items`}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}