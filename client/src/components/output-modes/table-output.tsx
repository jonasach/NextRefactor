import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Search, Package, AlertCircle, ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react';
import { useArena } from '@/contexts/arena-context';
import { useScreenSize } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';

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
  lifecyclePhase?: {
    name: string;
  };
}

export function TableOutput() {
  const screenSize = useScreenSize();
  const { selectedGUID, selectedItemWorld, arenaSessionId, arenaGet } = useArena();
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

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

  // Filter and paginate items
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

    const totalCount = filtered.length;
    const totalPages = Math.ceil(totalCount / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const items = filtered.slice(startIndex, startIndex + itemsPerPage);

    return { items, totalCount, totalPages };
  }, [itemsData?.results, searchTerm, currentPage]);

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

      {/* Table Content */}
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
        ) : (
          <ScrollArea className="h-full">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[120px]">Number</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="hidden md:table-cell">Description</TableHead>
                  <TableHead className="hidden lg:table-cell w-[120px]">Status</TableHead>
                  <TableHead className="hidden lg:table-cell w-[140px]">Creator</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item: ArenaItem) => (
                  <TableRow
                    key={item.guid}
                    className="cursor-pointer hover:bg-blue-50"
                    onClick={() => {
                      // TODO: Handle item selection for detailed view
                      console.log('Selected item:', item);
                    }}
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
                          {item.description?.substring(0, 50)}
                          {item.description && item.description.length > 50 ? '...' : ''}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <div className="text-sm text-muted-foreground max-w-[200px] truncate">
                        {item.description || 'No description'}
                      </div>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {item.status && (
                        <Badge variant="secondary" className="text-xs">
                          {item.status}
                        </Badge>
                      )}
                      {item.lifecyclePhase && (
                        <Badge variant="outline" className="text-xs ml-1">
                          {item.lifecyclePhase.name}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      <div className="text-sm text-muted-foreground">
                        {item.creator?.fullName || 'Unknown'}
                      </div>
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
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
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
    </div>
  );
}