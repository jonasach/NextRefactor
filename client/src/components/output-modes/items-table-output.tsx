import React, { useState, useMemo } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Package, AlertCircle, MoreHorizontal, X, Info, Calendar, User, Tag, FileText, ArrowUpDown, ArrowUp, ArrowDown, Plus, Settings, Boxes, Component, Save, Edit, Triangle } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useToast } from '@/hooks/use-toast';
import WhereUsedSection from '@/components/where-used-section';
import SingleItemView from '@/components/single-item-view';
import { ItemFlyout } from '@/components/item-flyout';
import { useArena } from '@/contexts/arena-context';
import { useScreenSize } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
import { WorkflowProgressMonitor } from '@/components/ui/workflow-progress-monitor';
import { BaseTableOutput, BaseArenaItem, formatDate } from './base-table-output';

// Items-specific interfaces extending the base
interface ArenaItem extends BaseArenaItem {
  status?: string;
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

export function ItemsTableOutput() {
  const baseTable = BaseTableOutput({ 
    worldLabel: "Items", 
    entityName: "Items", 
    categoryName: "Categories" 
  });
  
  const {
    screenSize,
    selectedGUID,
    selectedItemWorld,
    arenaSessionId,
    searchTerm,
    setSearchTerm,
    currentPage,
    setCurrentPage,
    viewMode,
    setViewMode,
    sortConfig,
    setSortConfig,
    itemsPerPage,
    LoadingSkeleton,
    EmptyState,
    PaginationControls,
    SearchHeader,
  } = baseTable;

  const { arenaGet, selectedEquipmentType, secondarySearchTerm } = useArena();
  const { toast } = useToast();

  // Items-specific state
  const [selectedItemGuid, setSelectedItemGuid] = useState<string | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [currentSingleIndex, setCurrentSingleIndex] = useState(0);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editedAttributes, setEditedAttributes] = useState<Record<string, Record<string, any>>>({});
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());

  // Bulk creation state
  const [showBulkCreation, setShowBulkCreation] = useState(false);
  const [bulkCreationConfig, setBulkCreationConfig] = useState<{
    selectedCategoryGuid: string | null;
    selectedCategoryName: string | null;
    selectedAttributes: string[];
    itemCount: number;
  }>({
    selectedCategoryGuid: null,
    selectedCategoryName: null,
    selectedAttributes: [],
    itemCount: 5
  });

  // Check if there are any unsaved changes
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
        setEditedAttributes(prevEdited => {
          const newEdited = { ...prevEdited };
          delete newEdited[itemGuid];
          return newEdited;
        });
      }
      return newSelected;
    });
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      const allItemGuids = itemsData?.results?.map((item: ArenaItem) => item.guid) || [];
      setSelectedItems(new Set(allItemGuids));
    } else {
      setSelectedItems(new Set());
      setEditedAttributes({});
    }
  };

  // Bulk delete mutation
  const bulkDeleteMutation = useMutation({
    mutationFn: async (itemGuids: string[]) => {
      const deletePromises = itemGuids.map(guid => 
        apiRequest(`/api/arena/item/${guid}`, {
          method: 'DELETE',
          headers: { 'arena-session-id': arenaSessionId || '' }
        })
      );
      return Promise.all(deletePromises);
    },
    onSuccess: () => {
      toast({
        title: "Items Deleted Successfully",
        description: `${selectedItems.size} item(s) have been deleted.`,
        variant: "default",
      });
      
      setSelectedItems(new Set());
      setEditedAttributes({});
      
      // Refetch the data to update the table
      queryClient.invalidateQueries({ 
        queryKey: ['arena-category-items', selectedGUID] 
      });
      
      queryClient.refetchQueries({ 
        queryKey: ['arena-category-items', selectedGUID, selectedItemWorld?.arenaEndPoint, selectedEquipmentType] 
      });
    },
    onError: (error: any) => {
      console.error('Bulk delete error:', error);
      toast({
        title: "Delete Failed",
        description: error.message || "Failed to delete items. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Save changes mutation
  const saveChangesMutation = useMutation({
    mutationFn: async ({ itemGuid, changes }: { itemGuid: string; changes: Record<string, any> }) => {
      return apiRequest(`/api/arena/item/${itemGuid}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'arena-session-id': arenaSessionId || ''
        },
        body: JSON.stringify(changes)
      });
    },
    onSuccess: (_, { itemGuid }) => {
      // Remove the saved item from editedAttributes
      setEditedAttributes(prev => {
        const newEdited = { ...prev };
        delete newEdited[itemGuid];
        return newEdited;
      });
      
      toast({
        title: "Changes Saved",
        description: "Item has been updated successfully.",
        variant: "default",
      });
      
      // Invalidate the items query to refetch with new data
      queryClient.invalidateQueries({ queryKey: ['arena-category-items', selectedGUID] });
    },
    onError: (error, itemGuid) => {
      const errorMessage = error.message;
      let description = "Failed to save changes. Please try again.";
      
      if (errorMessage?.includes('permission') || errorMessage?.includes('access')) {
        description = "You don't have permission to edit this item.";
      } else if (errorMessage?.includes('locked')) {
        description = "This item is locked and cannot be edited.";
      } else if (errorMessage?.includes('validation')) {
        description = "Please check your input values and try again.";
      }
      
      toast({
        title: "Save Failed",
        description,
        variant: "destructive",
      });
    },
  });

  // Fetch items for the selected category
  const { data: itemsData, isLoading, error, refetch } = useQuery({
    queryKey: ['arena-category-items', selectedGUID, selectedItemWorld?.arenaEndPoint, selectedEquipmentType],
    queryFn: async () => {
      if (!selectedGUID || !arenaSessionId) {
        return null;
      }

      try {
        let endpoint = '';
        
        if (selectedItemWorld?.arenaEndPoint === 'equipment-category') {
          // For Equipment: Try simple category parameter approach with full response view
          endpoint = `items?limit=400&category.guid=4M6PUHJ75AT3M5HMZYH7&responseview=full`;
          console.log('ItemsTableOutput: Fetching equipment with simple category parameter and responseView=full');
          console.log('ItemsTableOutput: Will filter by type on frontend:', selectedEquipmentType || 'All Equipment Types');
        } else {
          // For Items: use simple URL parameter format with limit first
          endpoint = `items?limit=400&category.guid=${selectedGUID}&responseview=full`;
          
          // Add secondary search term as 'any' parameter if it exists
          if (secondarySearchTerm && secondarySearchTerm.trim()) {
            endpoint += `&any=${encodeURIComponent(secondarySearchTerm.trim())}`;
            console.log('ItemsTableOutput: Fetching items for category with search term:', selectedGUID, secondarySearchTerm.trim());
          } else {
            console.log('ItemsTableOutput: Fetching items for category:', selectedGUID);
          }
          console.log('ItemsTableOutput: Full endpoint:', endpoint);
        }
        
        const response = await arenaGet(endpoint);
        console.log('ItemsTableOutput: Fetched category items:', selectedGUID, response);
        return response;
      } catch (error) {
        console.error('Failed to fetch category items:', error);
        throw error;
      }
    },
    enabled: !!selectedGUID && !!arenaSessionId && !!selectedItemWorld?.arenaEndPoint,
    staleTime: 2 * 60 * 1000, // 2 minutes
  });

  // Filter and sort items based on search term and sort configuration
  const { items, totalCount, totalPages } = useMemo(() => {
    let filtered = itemsData?.results || [];
    
    // Apply search filter
    if (searchTerm.trim()) {
      const searchLower = searchTerm.toLowerCase().trim();
      filtered = filtered.filter((item: ArenaItem) => 
        item.name?.toLowerCase().includes(searchLower) ||
        item.number?.toLowerCase().includes(searchLower) ||
        item.description?.toLowerCase().includes(searchLower) ||
        (typeof item.category === 'object' ? item.category.name : item.category)?.toLowerCase().includes(searchLower)
      );
    }

    // Apply equipment type filter for equipment
    if (selectedItemWorld?.arenaEndPoint === 'equipment-category' && selectedEquipmentType && selectedEquipmentType !== 'All Equipment Types') {
      filtered = filtered.filter((item: any) => {
        const equipmentTypeAttr = item.additionalAttributes?.find((attr: any) => attr.name === 'Equipment Type');
        return equipmentTypeAttr?.value === selectedEquipmentType;
      });
    }

    // Apply sorting
    if (sortConfig.key) {
      filtered.sort((a: ArenaItem, b: ArenaItem) => {
        const aValue = a[sortConfig.key as keyof ArenaItem];
        const bValue = b[sortConfig.key as keyof ArenaItem];
        
        if (aValue == null && bValue == null) return 0;
        if (aValue == null) return 1;
        if (bValue == null) return -1;
        
        if (typeof aValue === 'string' && typeof bValue === 'string') {
          return sortConfig.direction === 'asc' 
            ? aValue.localeCompare(bValue)
            : bValue.localeCompare(aValue);
        }
        
        if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    const totalCount = filtered.length;
    const totalPages = Math.ceil(totalCount / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const items = filtered.slice(startIndex, startIndex + itemsPerPage);

    return { items, totalCount, totalPages };
  }, [itemsData?.results, searchTerm, currentPage, sortConfig, selectedEquipmentType, selectedItemWorld?.arenaEndPoint]);

  // Handle sorting
  const handleSort = (key: keyof ArenaItem) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  // Get sort icon for column headers
  const getSortIcon = (key: keyof ArenaItem) => {
    if (sortConfig.key !== key) return <ArrowUpDown className="h-4 w-4" />;
    return sortConfig.direction === 'asc' 
      ? <ArrowUp className="h-4 w-4" /> 
      : <ArrowDown className="h-4 w-4" />;
  };

  if (!selectedGUID) {
    return (
      <div className="h-full flex items-center justify-center">
        <EmptyState hasSearch={false} />
      </div>
    );
  }

  if (isLoading) {
    return (
      <Card className="h-full flex flex-col">
        <SearchHeader title="Items in Categories" subtitle="Loading items..." />
        <CardContent className="flex-1 overflow-hidden p-4">
          <LoadingSkeleton />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="h-full flex flex-col">
        <SearchHeader title="Items in Categories" />
        <CardContent className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-destructive mb-2">Failed to Load Items</h3>
            <p className="text-muted-foreground mb-4">There was an error loading the items data.</p>
            <Button onClick={() => refetch()} variant="outline">
              Try Again
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!itemsData?.results || itemsData.results.length === 0) {
    return (
      <Card className="h-full flex flex-col">
        <SearchHeader title="Items in Categories" />
        <CardContent className="flex-1 flex items-center justify-center">
          <EmptyState hasSearch={!!searchTerm.trim()} />
        </CardContent>
      </Card>
    );
  }

  // Render table view
  const renderTableView = () => (
    <div className="rounded-md border overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-12">
              <Checkbox
                checked={selectedItems.size > 0 && selectedItems.size === items.length}
                onCheckedChange={handleSelectAll}
                data-testid="checkbox-select-all"
              />
            </TableHead>
            <TableHead className="cursor-pointer" onClick={() => handleSort('number')}>
              <div className="flex items-center gap-2">
                Number {getSortIcon('number')}
              </div>
            </TableHead>
            <TableHead className="cursor-pointer" onClick={() => handleSort('name')}>
              <div className="flex items-center gap-2">
                Name {getSortIcon('name')}
              </div>
            </TableHead>
            <TableHead>Description</TableHead>
            <TableHead className="cursor-pointer" onClick={() => handleSort('revisionNumber')}>
              <div className="flex items-center gap-2">
                Revision {getSortIcon('revisionNumber')}
              </div>
            </TableHead>
            <TableHead>Lifecycle</TableHead>
            <TableHead>Assembly</TableHead>
            <TableHead className="cursor-pointer" onClick={() => handleSort('creationDateTime')}>
              <div className="flex items-center gap-2">
                Created {getSortIcon('creationDateTime')}
              </div>
            </TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item: ArenaItem) => (
            <TableRow 
              key={item.guid}
              className={cn(
                "cursor-pointer hover:bg-muted/50",
                selectedItems.has(item.guid) && "bg-blue-50 dark:bg-blue-900/20"
              )}
              onClick={() => handleSelectItem(item.guid, !selectedItems.has(item.guid))}
              data-testid={`row-item-${item.number || item.guid}`}
            >
              <TableCell onClick={(e) => e.stopPropagation()}>
                <Checkbox
                  checked={selectedItems.has(item.guid)}
                  onCheckedChange={(checked) => handleSelectItem(item.guid, !!checked)}
                  data-testid={`checkbox-item-${item.guid}`}
                />
              </TableCell>
              <TableCell className="font-medium text-blue-600 dark:text-blue-400">
                {item.number || 'N/A'}
              </TableCell>
              <TableCell className="font-medium">
                {item.name || item.title || 'Unnamed Item'}
              </TableCell>
              <TableCell className="text-muted-foreground max-w-xs truncate">
                {item.description || 'No description'}
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  {item.revisionNumber && (
                    <Badge variant="secondary">{item.revisionNumber}</Badge>
                  )}
                  {item.revisionStatus && (
                    <Badge variant={
                      item.revisionStatus === 'EFFECTIVE' ? 'default' :
                      item.revisionStatus === 'WORKING' ? 'secondary' : 'outline'
                    }>
                      {item.revisionStatus}
                    </Badge>
                  )}
                </div>
              </TableCell>
              <TableCell>
                {item.lifecyclePhase?.name && (
                  <Badge variant="outline">{item.lifecyclePhase.name}</Badge>
                )}
              </TableCell>
              <TableCell>
                {item.assemblyType && (
                  <Badge variant={item.assemblyType === 'ASSEMBLY' ? 'default' : 'secondary'}>
                    {item.assemblyType === 'ASSEMBLY' ? 'Assembly' : 
                     item.assemblyType === 'SUB_ASSEMBLY' ? 'Sub-Assembly' : 'Part'}
                  </Badge>
                )}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {formatDate(item.creationDateTime)}
              </TableCell>
              <TableCell onClick={(e) => e.stopPropagation()}>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSelectedItemGuid(item.guid);
                    setIsDetailOpen(true);
                  }}
                  data-testid={`button-view-details-${item.guid}`}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );

  // Main render
  return (
    <Card className="h-full flex flex-col">
      <SearchHeader title="Items in Categories" subtitle={`${totalCount} items found`} />
      
      {/* Toolbar */}
      {selectedItems.size > 0 && (
        <div className="px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-b">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-blue-700 dark:text-blue-300">
                {selectedItems.size} item{selectedItems.size > 1 ? 's' : ''} selected
              </span>
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => {
                  setSelectedItems(new Set());
                  setEditedAttributes({});
                }}
                data-testid="button-clear-selection"
              >
                <X className="h-4 w-4 mr-1" />
                Clear
              </Button>
            </div>
            
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditMode(!isEditMode)}
                disabled={selectedItems.size === 0}
                data-testid="button-toggle-edit"
              >
                <Edit className="h-4 w-4 mr-1" />
                {isEditMode ? 'Exit Edit' : 'Edit'}
              </Button>
              
              <Button
                variant="destructive"
                size="sm"
                onClick={() => bulkDeleteMutation.mutate([...selectedItems])}
                disabled={selectedItems.size === 0 || bulkDeleteMutation.isPending}
                data-testid="button-bulk-delete"
              >
                {bulkDeleteMutation.isPending ? 'Deleting...' : 'Delete'}
              </Button>
            </div>
          </div>
        </div>
      )}
      
      <CardContent className="flex-1 overflow-hidden p-0">
        <div className="h-full overflow-auto">
          <div className="p-4">
            {viewMode === 'table' && renderTableView()}
            {/* Add cards and single view here later */}
          </div>
        </div>
      </CardContent>
      
      {/* Pagination */}
      {totalPages > 1 && viewMode !== 'single' && (
        <PaginationControls
          totalPages={totalPages}
          totalCount={totalCount}
          startIndex={(currentPage - 1) * itemsPerPage}
          endIndex={Math.min(currentPage * itemsPerPage, totalCount)}
        />
      )}

      {/* Workflow Progress Monitor */}
      <WorkflowProgressMonitor />

      {/* Item Detail Flyout */}
      {selectedItemGuid && (
        <ItemFlyout
          isOpen={isDetailOpen}
          onClose={() => {
            setIsDetailOpen(false);
            setSelectedItemGuid(null);
          }}
          itemGuid={selectedItemGuid}
        />
      )}
    </Card>
  );
}