import React, { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Search } from 'lucide-react';
import { useArena } from '@/contexts/arena-context';
import { useScreenSize } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';

interface ArenaListItem {
  guid: string;
  number?: string;
  name: string;
  title?: string;
  status?: string;
  category?: string | { guid: string; name: string };
  shortName?: string;
  active?: boolean;
  description?: string;
  equipmentTypeValue?: string;
}

export function ListNav() {
  const screenSize = useScreenSize();
  const queryClient = useQueryClient();
  const { 
    selectedItemWorld, 
    selectedGUID, 
    setSelectedGUID,
    arenaSessionId,
    arenaGet,
    setSelectedEquipmentType,
    secondarySearchTerm,
    setSecondarySearchTerm
  } = useArena();
  
  const [searchTerm, setSearchTerm] = useState('');

  // Special handling for Equipment - fetch equipment types instead of categories
  const { data: equipmentAttributes } = useQuery({
    queryKey: ['equipment-attributes'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/arena/equipment/attributes', {
          headers: { 'arena-session-id': arenaSessionId || '' }
        });
        return response.json();
      } catch (error) {
        console.error('Failed to fetch equipment attributes:', error);
        return { count: 0, results: [] };
      }
    },
    enabled: selectedItemWorld?.arenaEndPoint === 'equipment-category' && !!arenaSessionId,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });

  // Fetch Arena data based on selected world
  const { data: arenaData, isLoading, error } = useQuery({
    queryKey: ['arena-data', selectedItemWorld?.id, selectedItemWorld?.arenaEndPoint, equipmentAttributes],
    queryFn: async () => {
      if (!selectedItemWorld?.arenaEndPoint || !arenaSessionId) {
        console.log('ListNav: Missing endpoint or session', { endpoint: selectedItemWorld?.arenaEndPoint, hasSession: !!arenaSessionId });
        return { count: 0, results: [] };
      }

      // Special handling for equipment - return equipment types as list items
      if (selectedItemWorld.arenaEndPoint === 'equipment-category') {
        console.log('ListNav: Equipment attributes data:', equipmentAttributes);
        
        if (equipmentAttributes?.results) {
          console.log('ListNav: Equipment attributes results length:', equipmentAttributes.results.length);
          const equipmentTypeAttr = equipmentAttributes.results.find((attr: any) => attr.name === 'Equipment Type');
          console.log('ListNav: Equipment Type attribute found:', equipmentTypeAttr);
          
          if (equipmentTypeAttr?.possibleValues && Array.isArray(equipmentTypeAttr.possibleValues)) {
            console.log('ListNav: Equipment Type possible values count:', equipmentTypeAttr.possibleValues.length);
            console.log('ListNav: Equipment Type possible values:', equipmentTypeAttr.possibleValues);
            
            // Add "All Equipment Types" as first option, then the real values
            const allTypes = ['All Equipment Types', ...equipmentTypeAttr.possibleValues];
            const typeItems = allTypes.map((value: any, index: number) => ({
              guid: `equipment-type-${index}`,
              name: value,
              title: `Equipment Type: ${value}`,
              description: index === 0 ? `Show all equipment items` : `Filter equipment by type: ${value}`,
              equipmentTypeValue: value
            }));
            console.log('ListNav: Returning equipment type items count:', typeItems.length);
            return { count: typeItems.length, results: typeItems };
          } else {
            console.log('ListNav: No possibleValues found for Equipment Type attribute');
          }
        } else {
          console.log('ListNav: No equipment attributes results');
        }
        
        console.log('ListNav: Using fallback equipment types');
        // Fallback to "All Equipment Types" only if API data is not available yet
        const equipmentTypes = ['All Equipment Types'];
        const typeItems = equipmentTypes.map((type, index) => ({
          guid: `equipment-type-${index}`,
          name: type,
          title: `Equipment Type: ${type}`,
          description: `Show all equipment items`,
          equipmentTypeValue: type
        }));
        return { count: typeItems.length, results: typeItems };
      }

      try {
        // Use search endpoint if available, otherwise use regular endpoint
        const endpoint = selectedItemWorld.arenaSearchEndPoint || selectedItemWorld.arenaEndPoint;
        console.log('ListNav: Fetching data from endpoint:', endpoint);
        const response = await arenaGet(endpoint);
        console.log('ListNav: Response received:', response);
        return response;
      } catch (error) {
        console.error('Failed to fetch Arena data:', error);
        return { count: 0, results: [] };
      }
    },
    enabled: !!selectedItemWorld?.arenaEndPoint && !!arenaSessionId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const handleItemSelect = (item: ArenaListItem) => {
    // If clicking on the same category, force refresh by invalidating queries
    const isAlreadySelected = selectedGUID === item.guid;
    
    if (isAlreadySelected) {
      console.log('ListNav: Forcing refresh for already selected category:', item.guid);
      // Invalidate all category-related queries to force refresh (using exact query keys from table-output)
      queryClient.invalidateQueries({ queryKey: ['arena-category-items'] });
      queryClient.invalidateQueries({ queryKey: ['arena-category-detail'] });
      queryClient.invalidateQueries({ queryKey: ['arena-category-attributes'] });
      queryClient.invalidateQueries({ queryKey: ['arena-category-attributes-current'] });
    }
    
    setSelectedGUID(item.guid);
    
    // For equipment types, also set the selected equipment type
    if (selectedItemWorld?.arenaEndPoint === 'equipment-category' && item.equipmentTypeValue) {
      setSelectedEquipmentType(item.equipmentTypeValue);
      console.log('ListNav: Selected equipment type:', item.equipmentTypeValue);
    }
  };
  
  // Filter and sort items based on PRIMARY search term only (secondary search is for items, not categories)
  const filteredAndSortedResults = useMemo(() => {
    let results = arenaData?.results || [];
    
    // Filter by primary search term only
    if (searchTerm.trim()) {
      const searchLower = searchTerm.toLowerCase();
      results = results.filter((item: ArenaListItem) => {
        const searchableText = [
          item.name,
          item.number,
          item.title,
          item.shortName,
          item.description,
          typeof item.category === 'string' ? item.category : item.category?.name
        ].filter(Boolean).join(' ').toLowerCase();
        
        return searchableText.includes(searchLower);
      });
    }
    
    // Note: secondarySearchTerm is NOT used here - it's only for filtering items within categories
    
    // Sort results alphabetically by name
    return results.sort((a: ArenaListItem, b: ArenaListItem) => {
      const nameA = a.name || '';
      const nameB = b.name || '';
      return nameA.localeCompare(nameB);
    });
  }, [arenaData?.results, searchTerm]);

  if (!selectedItemWorld) {
    return (
      <div className="h-full flex flex-col overflow-hidden">
        <div className="p-4 border-b flex-shrink-0 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/30 dark:to-indigo-900/30">
          <h3 className="text-lg font-bold text-blue-800 dark:text-blue-300">Object List</h3>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="h-16 w-16 rounded-full bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center mx-auto mb-3">
              <svg className="h-8 w-8 text-blue-500 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <p className="text-blue-600 dark:text-blue-400 font-medium">Select an item from navigation</p>
            <p className="text-blue-400 dark:text-blue-500 text-sm mt-1">Choose a category to view available items</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className={cn(
        "border-b flex-shrink-0 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/30 dark:to-indigo-900/30",
        screenSize === 'mobile' ? "p-3" : "p-4"
      )}>
        <h3 className={cn(
          "font-bold text-blue-800 dark:text-blue-300",
          screenSize === 'mobile' ? "text-base" : "text-lg"
        )}>
          {selectedItemWorld.label === 'Event Calendar' ? 'Event Templates' : 
           selectedItemWorld.label === 'Item' ? 'Item Categories' :
           selectedItemWorld.label === 'Equipment' ? 'Equipment Types' :
           selectedItemWorld.label}
        </h3>
        {arenaData && (
          <div className="flex items-center gap-2 mt-2">
            <div className="h-2 w-2 rounded-full bg-blue-500 dark:bg-blue-400"></div>
            <p className="text-sm font-medium text-blue-600 dark:text-blue-400">
              {filteredAndSortedResults.length} of {arenaData.count || 0} items {searchTerm ? 'shown' : 'available'}
            </p>
          </div>
        )}
        
        {/* Endpoint information */}
        {selectedItemWorld?.arenaEndPoint && (
          <div className="mt-2 p-2 bg-blue-100 dark:bg-blue-900/40 rounded-md">
            <p className="text-xs text-blue-700 dark:text-blue-300 font-mono">
              <span className="font-semibold">Endpoint:</span> {selectedItemWorld.arenaEndPoint}
            </p>
          </div>
        )}
        
        {/* Primary search field */}
        <div className="relative mt-3">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-blue-400 dark:text-blue-500" />
          <Input
            type="text"
            placeholder={`Search ${selectedItemWorld.label.toLowerCase()}...`}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 border-blue-200 dark:border-blue-700 focus:border-blue-400 dark:focus:border-blue-500 focus:ring-blue-400 dark:focus:ring-blue-500 bg-white dark:bg-gray-800 dark:text-gray-200"
            data-testid="input-search-items"
          />
        </div>
        
        {/* Secondary search field */}
        <div className="relative mt-2">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-green-400 dark:text-green-500" />
          <Input
            type="text"
            placeholder={`Additional filter criteria...`}
            value={secondarySearchTerm}
            onChange={(e) => setSecondarySearchTerm(e.target.value)}
            className="pl-10 border-green-200 dark:border-green-700 focus:border-green-400 dark:focus:border-green-500 focus:ring-green-400 dark:focus:ring-green-500 bg-white dark:bg-gray-800 dark:text-gray-200"
            data-testid="input-search-secondary"
          />
        </div>
      </div>
      
      <div className="flex-1 overflow-y-scroll overflow-x-hidden custom-scrollbar" style={{maxHeight: '70vh'}}>
        <div className="p-4 space-y-2">
            {isLoading && (
            <>
              {Array.from({ length: 5 }).map((_, i) => (
                <Card key={i} className="p-3">
                  <Skeleton className="h-4 w-3/4 mb-2" />
                  <Skeleton className="h-3 w-1/2" />
                </Card>
              ))}
            </>
          )}

          {error && (
            <Card className="p-4">
              <p className="text-destructive text-sm">Failed to load data</p>
            </Card>
          )}

          {!isLoading && !error && arenaData?.results && (
            <>
              {filteredAndSortedResults.length === 0 && arenaData?.results?.length > 0 && (
                <Card className="p-4">
                  <p className="text-muted-foreground text-sm">
                    {searchTerm ? `No items match "${searchTerm}"` : 'No items found'}
                  </p>
                </Card>
              )}
              
              {arenaData?.results?.length === 0 && (
                <Card className="p-4">
                  <p className="text-muted-foreground text-sm">No items found</p>
                </Card>
              )}
              
              {filteredAndSortedResults.filter((item: ArenaListItem) => item.active !== false).map((item: ArenaListItem) => (
                <Card
                  key={item.guid}
                  className={cn(
                    "cursor-pointer transition-all duration-200 hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:border-blue-300 dark:hover:border-blue-600 hover:shadow-md touch-manipulation",
                    screenSize === 'mobile' ? "p-4 min-h-[100px]" : "p-3 min-h-[60px]",
                    selectedGUID === item.guid && "border-blue-500 dark:border-blue-400 bg-blue-50 dark:bg-blue-900/20 shadow-md"
                  )}
                  onClick={() => handleItemSelect(item)}
                  data-testid={`card-list-item-${item.number || item.guid}`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className={cn(
                          "font-semibold text-blue-800 dark:text-blue-300 line-clamp-2",
                          screenSize === 'mobile' ? "text-base" : "text-sm"
                        )}>
                          {selectedItemWorld.arenaListName === 'number' ? (item.number || item.name) : item.name}
                        </h4>
                        <p className={cn(
                          "font-medium text-blue-600 dark:text-blue-400 line-clamp-1",
                          screenSize === 'mobile' ? "text-sm" : "text-xs"
                        )}>
                          {selectedItemWorld.arenaListNumber === 'name' ? item.name : 
                           selectedItemWorld.arenaListNumber === 'shortName' ? item.shortName : 
                           item.title || item.number || item.shortName}
                        </p>
                      </div>
                      {item.status && (
                        <Badge variant="secondary" className="text-xs">
                          {item.status}
                        </Badge>
                      )}
                    </div>
                    
                    {item.category && (
                      <p className="text-xs text-muted-foreground">
                        {typeof item.category === 'string' ? item.category : item.category.name || 'Category'}
                      </p>
                    )}
                  </div>
                </Card>
              ))}
            </>
            )}
        </div>
      </div>
    </div>
  );
}