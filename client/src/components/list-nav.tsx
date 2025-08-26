import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { useArena } from '@/contexts/arena-context';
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
}

export function ListNav() {
  const { 
    selectedItemWorld, 
    selectedGUID, 
    setSelectedGUID,
    arenaSessionId,
    arenaGet
  } = useArena();

  // Fetch Arena data based on selected world
  const { data: arenaData, isLoading, error } = useQuery({
    queryKey: ['arena-data', selectedItemWorld?.id, selectedItemWorld?.arenaEndPoint],
    queryFn: async () => {
      if (!selectedItemWorld?.arenaEndPoint || !arenaSessionId) {
        console.log('ListNav: Missing endpoint or session', { endpoint: selectedItemWorld?.arenaEndPoint, hasSession: !!arenaSessionId });
        return { count: 0, results: [] };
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
    setSelectedGUID(item.guid);
  };

  if (!selectedItemWorld) {
    return (
      <div className="h-full flex flex-col overflow-hidden">
        <div className="p-4 border-b flex-shrink-0 bg-gradient-to-r from-blue-50 to-indigo-50">
          <h3 className="text-lg font-bold text-blue-800">Object List</h3>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="h-16 w-16 rounded-full bg-blue-100 flex items-center justify-center mx-auto mb-3">
              <svg className="h-8 w-8 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <p className="text-blue-600 font-medium">Select an item from navigation</p>
            <p className="text-blue-400 text-sm mt-1">Choose a category to view available items</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="p-4 border-b flex-shrink-0 bg-gradient-to-r from-blue-50 to-indigo-50">
        <h3 className="text-lg font-bold text-blue-800">{selectedItemWorld.label}</h3>
        {arenaData && (
          <div className="flex items-center gap-2 mt-2">
            <div className="h-2 w-2 rounded-full bg-blue-500"></div>
            <p className="text-sm font-medium text-blue-600">
              {arenaData.count || 0} items available
            </p>
          </div>
        )}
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
              {arenaData.results.length === 0 && (
                <Card className="p-4">
                  <p className="text-muted-foreground text-sm">No items found</p>
                </Card>
              )}
              
              {arenaData.results.filter((item: ArenaListItem) => item.active !== false).map((item: ArenaListItem) => (
                <Card
                  key={item.guid}
                  className={cn(
                    "p-3 cursor-pointer transition-all duration-200 hover:bg-blue-50 hover:border-blue-300 hover:shadow-md",
                    selectedGUID === item.guid && "border-blue-500 bg-blue-50 shadow-md"
                  )}
                  onClick={() => handleItemSelect(item)}
                  data-testid={`card-list-item-${item.number || item.guid}`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="text-sm font-semibold text-blue-800 line-clamp-2">
                          {selectedItemWorld.arenaListName === 'number' ? (item.number || item.name) : item.name}
                        </h4>
                        <p className="text-xs font-medium text-blue-600 line-clamp-1">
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