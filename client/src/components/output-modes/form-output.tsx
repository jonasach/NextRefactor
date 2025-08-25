import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useArena } from '@/contexts/arena-context';

export function FormOutput() {
  const { selectedGUID, selectedItemWorld, arenaSessionId, arenaGet } = useArena();
  
  // All hooks must be declared at the top in consistent order
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [thumbnailLoading, setThumbnailLoading] = useState(false);

  const { data: itemData, isLoading, error } = useQuery({
    queryKey: ['arena-item-detail', selectedGUID, selectedItemWorld?.arenaEndPoint],
    queryFn: async () => {
      if (!selectedGUID || !selectedItemWorld?.arenaEndPoint || !arenaSessionId) {
        return null;
      }

      try {
        const endpoint = `${selectedItemWorld.arenaEndPoint}/${selectedGUID}`;
        const response = await arenaGet(endpoint);
        return response;
      } catch (error) {
        console.error('Failed to fetch item details:', error);
        throw error;
      }
    },
    enabled: !!selectedGUID && !!selectedItemWorld?.arenaEndPoint && !!arenaSessionId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch thumbnail for Items world - useEffect must always be called
  React.useEffect(() => {
    const isItemsWorld = selectedItemWorld?.arenaEndPoint === 'items';
    
    if (isItemsWorld && selectedGUID && arenaSessionId) {
      setThumbnailLoading(true);
      fetch(`/api/arena/itemthumbnail?guid=${selectedGUID}`, {
        headers: {
          'arena-session-id': arenaSessionId,
        },
      })
      .then(response => {
        if (response.ok) {
          return response.blob();
        }
        throw new Error('Failed to fetch thumbnail');
      })
      .then(blob => {
        const url = URL.createObjectURL(blob);
        setThumbnailUrl(url);
      })
      .catch(error => {
        console.error('Error fetching thumbnail:', error);
        setThumbnailUrl(null);
      })
      .finally(() => {
        setThumbnailLoading(false);
      });
    } else {
      setThumbnailUrl(null);
      setThumbnailLoading(false);
    }

    return () => {
      if (thumbnailUrl) {
        URL.revokeObjectURL(thumbnailUrl);
      }
    };
  }, [selectedItemWorld?.arenaEndPoint, selectedGUID, arenaSessionId, thumbnailUrl]);

  if (isLoading) {
    return (
      <div className="h-full p-6 space-y-4">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-4 w-1/2" />
        <Separator />
        <div className="space-y-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-4 w-1/4" />
              <Skeleton className="h-6 w-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <p className="text-destructive text-center">
              Failed to load item details
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!itemData) {
    return (
      <div className="h-full flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <p className="text-muted-foreground text-center">
              No data available
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Check if this is an Items world to show thumbnail
  const isItemsWorld = selectedItemWorld?.arenaEndPoint === 'items';

  return (
    <ScrollArea className="h-full">
      <div className="p-6 space-y-6">
        {/* Thumbnail for Items */}
        {isItemsWorld && (
          <div className="flex justify-center">
            {thumbnailLoading ? (
              <Skeleton className="w-48 h-48 rounded-lg" />
            ) : thumbnailUrl ? (
              <img 
                src={thumbnailUrl} 
                alt="Item Thumbnail" 
                className="max-w-48 max-h-48 rounded-lg shadow-md object-contain"
                data-testid="img-item-thumbnail"
              />
            ) : (
              <div className="w-48 h-48 bg-muted rounded-lg flex items-center justify-center">
                <span className="text-muted-foreground text-sm">No image available</span>
              </div>
            )}
          </div>
        )}

        {/* Header */}
        <div className="space-y-2">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight">
                {itemData.name || itemData.number || 'Untitled'}
              </h1>
              <p className="text-muted-foreground">
                {itemData.title || itemData.description || 'No description'}
              </p>
            </div>
            {itemData.status && (
              <Badge variant="secondary">
                {itemData.status}
              </Badge>
            )}
          </div>
          <Separator />
        </div>

        {/* Attributes Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Basic Information */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Basic Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {itemData.number && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Number</label>
                  <p className="text-sm">{itemData.number}</p>
                </div>
              )}
              
              {itemData.name && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Name</label>
                  <p className="text-sm">{itemData.name}</p>
                </div>
              )}
              
              {itemData.description && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Description</label>
                  <p className="text-sm">{itemData.description}</p>
                </div>
              )}
              
              {itemData.category && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Category</label>
                  <p className="text-sm">{itemData.category.name || itemData.category}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Status and Lifecycle */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Status & Lifecycle</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {itemData.status && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Status</label>
                  <Badge variant="outline">{itemData.status}</Badge>
                </div>
              )}
              
              {itemData.lifecyclePhase && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Lifecycle Phase</label>
                  <p className="text-sm">{itemData.lifecyclePhase.name}</p>
                </div>
              )}
              
              {itemData.owner && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Owner</label>
                  <p className="text-sm">{itemData.owner.fullName || itemData.owner}</p>
                </div>
              )}
              
              {itemData.creationDateTime && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Created</label>
                  <p className="text-sm">
                    {new Date(itemData.creationDateTime).toLocaleDateString()}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Custom Attributes */}
        {itemData.attributes && itemData.attributes.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Custom Attributes</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {itemData.attributes.map((attr: any, index: number) => (
                  <div key={index} className="space-y-2">
                    <label className="text-sm font-medium text-muted-foreground">
                      {attr.name}
                    </label>
                    <p className="text-sm">
                      {attr.value || attr.displayValue || 'N/A'}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Raw Data (for debugging) */}
        {process.env.NODE_ENV === 'development' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Raw Data (Debug)</CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="text-xs overflow-auto bg-muted p-4 rounded">
                {JSON.stringify(itemData, null, 2)}
              </pre>
            </CardContent>
          </Card>
        )}
      </div>
    </ScrollArea>
  );
}