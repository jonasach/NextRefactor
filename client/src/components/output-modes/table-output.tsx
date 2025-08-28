import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Separator } from '@/components/ui/separator';
import { Search, Package, AlertCircle, ChevronLeft, ChevronRight, MoreHorizontal, X, Info, Calendar, User, Tag, FileText, TableIcon, Grid, ArrowUpDown, ArrowUp, ArrowDown, FileText as SingleIcon, SkipBack, SkipForward } from 'lucide-react';
import { useArena } from '@/contexts/arena-context';
import { useScreenSize } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';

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
  [key: string]: any; // For other standard fields
}

export function TableOutput() {
  const screenSize = useScreenSize();
  const { selectedGUID, selectedItemWorld, arenaSessionId, arenaGet } = useArena();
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

  // Navigation functions for single view
  const navigateToFirst = () => setCurrentSingleIndex(0);
  const navigateToLast = (totalItems: number) => setCurrentSingleIndex(Math.max(0, totalItems - 1));
  const navigateToPrevious = () => setCurrentSingleIndex(prev => Math.max(0, prev - 1));
  const navigateToNext = (totalItems: number) => setCurrentSingleIndex(prev => Math.min(totalItems - 1, prev + 1));

  // Fetch items for the selected category
  const { data: itemsData, isLoading, error } = useQuery({
    queryKey: ['arena-category-items', selectedGUID, selectedItemWorld?.arenaEndPoint],
    queryFn: async () => {
      if (!selectedGUID || !arenaSessionId) {
        return null;
      }

      try {
        // Construct the items endpoint with proper criteria format for category filtering
        const criteria = JSON.stringify([
          [
            {
              "attribute": "category.guid",
              "value": selectedGUID,
              "operator": "IS_EQUAL_TO"
            }
          ]
        ]);
        const encodedCriteria = encodeURIComponent(criteria);
        const endpoint = `items?limit=400&criteria=${encodedCriteria}`;
        const response = await arenaGet(endpoint);
        console.log('TableOutput: Fetched items for category:', selectedGUID, response);
        return response;
      } catch (error) {
        console.error('Failed to fetch category items:', error);
        throw error;
      }
    },
    enabled: !!selectedGUID && !!arenaSessionId && selectedItemWorld?.arenaEndPoint === 'settings/items/categories',
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch detailed item information when an item is selected
  const { data: itemDetail, isLoading: isDetailLoading } = useQuery({
    queryKey: ['arena-item-detail', selectedItemGuid],
    queryFn: async () => {
      if (!selectedItemGuid || !arenaSessionId) {
        return null;
      }

      try {
        const endpoint = `items/${selectedItemGuid}?includeEmptyAdditionalAttributes=true`;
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

    // Apply search filter
    if (searchTerm.trim()) {
      const searchLower = searchTerm.toLowerCase();
      filtered = filtered.filter((item: ArenaItem) => {
        const searchableText = [
          item.name,
          item.number,
          item.title,
          item.description,
          typeof item.category === 'string' ? item.category : item.category?.name,
          item.creator?.fullName
        ].filter(Boolean).join(' ').toLowerCase();
        
        return searchableText.includes(searchLower);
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

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-blue-400" />
          <Input
            type="text"
            placeholder="Search items..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1); // Reset to first page when searching
            }}
            className="pl-10 border-blue-200 focus:border-blue-400 focus:ring-blue-400 bg-white"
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
          <div className="flex-1 overflow-hidden">
            <ScrollArea className="h-full">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[120px]">
                      <button
                        onClick={() => handleSort('number')}
                        className="flex items-center gap-1 hover:text-blue-600 transition-colors"
                        data-testid="sort-number"
                      >
                        Number
                        {getSortIcon('number')}
                      </button>
                    </TableHead>
                    <TableHead>
                      <button
                        onClick={() => handleSort('name')}
                        className="flex items-center gap-1 hover:text-blue-600 transition-colors"
                        data-testid="sort-name"
                      >
                        Name
                        {getSortIcon('name')}
                      </button>
                    </TableHead>
                    <TableHead className="hidden md:table-cell">
                      <button
                        onClick={() => handleSort('category')}
                        className="flex items-center gap-1 hover:text-blue-600 transition-colors"
                        data-testid="sort-category"
                      >
                        Category
                        {getSortIcon('category')}
                      </button>
                    </TableHead>
                    <TableHead className="hidden lg:table-cell w-[100px]">
                      <button
                        onClick={() => handleSort('creationDateTime')}
                        className="flex items-center gap-1 hover:text-blue-600 transition-colors"
                        data-testid="sort-created"
                      >
                        Created
                        {getSortIcon('creationDateTime')}
                      </button>
                    </TableHead>
                    <TableHead className="hidden xl:table-cell w-[100px]">
                      <button
                        onClick={() => handleSort('effectiveDateTime')}
                        className="flex items-center gap-1 hover:text-blue-600 transition-colors"
                        data-testid="sort-effective"
                      >
                        Effective
                        {getSortIcon('effectiveDateTime')}
                      </button>
                    </TableHead>
                    <TableHead className="hidden lg:table-cell w-[80px]">
                      <button
                        onClick={() => handleSort('revisionNumber')}
                        className="flex items-center gap-1 hover:text-blue-600 transition-colors"
                        data-testid="sort-revision"
                      >
                        Rev
                        {getSortIcon('revisionNumber')}
                      </button>
                    </TableHead>
                    <TableHead className="hidden lg:table-cell w-[120px]">
                      <button
                        onClick={() => handleSort('revisionStatus')}
                        className="flex items-center gap-1 hover:text-blue-600 transition-colors"
                        data-testid="sort-status"
                      >
                        Status
                        {getSortIcon('revisionStatus')}
                      </button>
                    </TableHead>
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
                      <TableCell className="font-medium">
                        <div className="text-sm font-semibold text-blue-800">
                          {item.number || 'N/A'}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <div className="font-medium">{item.name || item.title || 'Unnamed Item'}</div>
                          <div className="text-xs text-muted-foreground md:hidden">
                            {typeof item.category === 'object' ? item.category?.name : item.category || 'No category'}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <div className="text-sm text-muted-foreground max-w-[200px] truncate">
                          {typeof item.category === 'object' ? item.category?.name : item.category || 'No category'}
                        </div>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <div className="text-xs text-muted-foreground">
                          {formatDate(item.creationDateTime)}
                        </div>
                      </TableCell>
                      <TableCell className="hidden xl:table-cell">
                        <div className="text-xs text-muted-foreground">
                          {formatDate(item.effectiveDateTime)}
                        </div>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <div className="text-xs font-medium">
                          {item.revisionNumber || 'N/A'}
                        </div>
                        {item.revisionStatus && (
                          <div className="text-xs text-muted-foreground mt-1">
                            {item.revisionStatus}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {item.status && (
                          <Badge variant="secondary" className="text-xs">
                            {item.status}
                          </Badge>
                        )}
                        {item.lifecyclePhase && (
                          <Badge 
                            variant="outline" 
                            className={cn(
                              "text-xs ml-1",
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
                      <TableCell>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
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
                      "cursor-pointer transition-all duration-200 bg-gradient-to-r from-blue-50 to-indigo-50 hover:from-blue-100 hover:to-indigo-100 hover:border-blue-300 hover:shadow-lg touch-manipulation",
                      screenSize === 'mobile' ? "p-4 min-h-[120px]" : "p-4 min-h-[140px]"
                    )}
                    onClick={() => handleItemClick(item)}
                    data-testid={`card-item-${item.number || item.guid}`}
                  >
                    <CardContent className="p-0 space-y-3">
                      {/* Header */}
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-bold text-blue-800 truncate">
                            {item.number || 'N/A'}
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
          // Single View
          <div className="flex-1 overflow-hidden flex flex-col">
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
            
            {/* Single Item Display */}
            {items.length > 0 && items[currentSingleIndex] ? (
              <ScrollArea className="flex-1">
                <div className="p-6 space-y-4">
                  {(() => {
                    const item = items[currentSingleIndex];
                    return (
                      <div className="space-y-4">
                        {/* Main Header */}
                        <div className="flex items-start gap-3 mb-6">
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
                          <div className="text-right">
                            <div className="text-lg font-bold text-foreground">{currentSingleIndex + 1}</div>
                          </div>
                        </div>

                        {/* Two Column Layout */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                          {/* Left Column - Basic Information */}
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
                                  <p className="text-sm">{item.description || 'No description available'}</p>
                                </div>
                                <div>
                                  <label className="text-xs font-semibold text-blue-700">Category:</label>
                                  <p className="text-sm">{typeof item.category === 'object' ? item.category?.name : item.category || 'N/A'}</p>
                                </div>
                              </CardContent>
                            </Card>

                            {/* Item Image Section */}
                            <Card>
                              <CardHeader className="pb-3">
                                <CardTitle className="text-base text-orange-700 flex items-center gap-2">
                                  <FileText className="h-4 w-4" />
                                  Item Image
                                </CardTitle>
                              </CardHeader>
                              <CardContent className="pt-4">
                                <div className="w-full h-32 bg-gray-50 border-2 border-dashed border-gray-200 rounded-lg flex items-center justify-center">
                                  <Package className="h-8 w-8 text-gray-400" />
                                </div>
                              </CardContent>
                            </Card>
                          </div>

                          {/* Right Column - Status & Additional Info */}
                          <div className="space-y-4">
                            <Card className="bg-green-50 border-green-200">
                              <CardHeader className="pb-3 bg-green-100 border-b border-green-200">
                                <CardTitle className="text-base text-green-800 flex items-center gap-2">
                                  <div className="w-2 h-2 bg-green-500 rounded-full" />
                                  Status & Lifecycle
                                </CardTitle>
                              </CardHeader>
                              <CardContent className="pt-4 space-y-4">
                                <div>
                                  <label className="text-xs font-semibold text-green-700">Status:</label>
                                  <div className="mt-1">
                                    {item.revisionStatus && (
                                      <Badge variant="outline" className="text-xs border-blue-300 text-blue-700 bg-blue-50">
                                        {item.revisionStatus}
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                                <div>
                                  <label className="text-xs font-semibold text-green-700">Lifecycle Phase:</label>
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
                                  <label className="text-xs font-semibold text-green-700">Owner:</label>
                                  <p className="text-sm">{item.creator?.fullName || 'N/A'}</p>
                                </div>
                                <div>
                                  <label className="text-xs font-semibold text-green-700">Created:</label>
                                  <p className="text-sm">{formatDate(item.creationDateTime)}</p>
                                </div>
                              </CardContent>
                            </Card>

                            {/* Where Used Section */}
                            <Card className="bg-orange-50 border-orange-200">
                              <CardHeader className="pb-3">
                                <CardTitle className="text-base text-orange-700 flex items-center gap-2">
                                  <div className="w-2 h-2 bg-orange-500 rounded-full" />
                                  Where Used
                                </CardTitle>
                              </CardHeader>
                              <CardContent className="pt-4 space-y-2">
                                <div className="text-sm text-orange-600">
                                  <p>No usage information available</p>
                                </div>
                              </CardContent>
                            </Card>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </ScrollArea>
            ) : (
              <div className="flex-1 flex items-center justify-center">
                <div className="text-center">
                  <Package className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground">No items to display</p>
                </div>
              </div>
            )}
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
            <div className="p-6 space-y-6">
              {isDetailLoading ? (
                <div className="space-y-4">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="space-y-2">
                      <Skeleton className="h-4 w-24" />
                      <Skeleton className="h-4 w-48" />
                    </div>
                  ))}
                </div>
              ) : itemDetail ? (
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
                              "text-xs",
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
                </>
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
    </div>
  );
}