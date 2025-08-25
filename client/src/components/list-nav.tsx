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
  number: string;
  name: string;
  title?: string;
  status?: string;
  category?: string | { guid: string; name: string };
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
        return { count: 0, results: [] };
      }

      try {
        // Use search endpoint if available, otherwise use regular endpoint
        const endpoint = selectedItemWorld.arenaSearchEndPoint || selectedItemWorld.arenaEndPoint;
        const response = await arenaGet(endpoint);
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
        <div className="p-4 border-b flex-shrink-0">
          <h3 className="text-lg font-semibold">Object List</h3>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <p className="text-muted-foreground">Select an item from navigation</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="p-4 border-b flex-shrink-0">
        <h3 className="text-lg font-semibold">{selectedItemWorld.label}</h3>
        {arenaData && (
          <p className="text-sm text-muted-foreground">
            {arenaData.count || 0} items
          </p>
        )}
      </div>
      
      <div className="flex-1 overflow-hidden">
        <ScrollArea className="h-full">
          <ScrollBar className="w-3 bg-muted hover:bg-muted-foreground/20" />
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
              
              {arenaData.results.map((item: ArenaListItem) => (
                <Card
                  key={item.guid}
                  className={cn(
                    "p-3 cursor-pointer transition-colors hover:bg-accent",
                    selectedGUID === item.guid && "border-primary bg-accent"
                  )}
                  onClick={() => handleItemSelect(item)}
                  data-testid={`card-list-item-${item.number || item.guid}`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="text-sm font-medium line-clamp-2">
                          {selectedItemWorld.arenaListName === 'number' ? item.number : item.name}
                        </h4>
                        <p className="text-xs text-muted-foreground line-clamp-1">
                          {selectedItemWorld.arenaListNumber === 'name' ? item.name : item.title || item.number}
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
        </ScrollArea>
      </div>
    </div>
  );
}