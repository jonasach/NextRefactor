import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Code } from 'lucide-react';
import { useArena } from '@/contexts/arena-context';

export function RawOutput() {
  const { selectedGUID, selectedItemWorld, arenaSessionId, arenaGet } = useArena();

  const { data: rawData, isLoading, error } = useQuery({
    queryKey: ['arena-raw-data', selectedGUID, selectedItemWorld?.arenaEndPoint],
    queryFn: async () => {
      if (!selectedGUID || !selectedItemWorld?.arenaEndPoint || !arenaSessionId) {
        return null;
      }

      try {
        const endpoint = `${selectedItemWorld.arenaEndPoint}/${selectedGUID}`;
        const response = await arenaGet(endpoint);
        return response;
      } catch (error) {
        console.error('Failed to fetch raw data:', error);
        throw error;
      }
    },
    enabled: !!selectedGUID && !!selectedItemWorld?.arenaEndPoint && !!arenaSessionId,
    staleTime: 5 * 60 * 1000,
  });

  if (isLoading) {
    return (
      <div className="h-full p-6">
        <Skeleton className="h-8 w-1/3 mb-4" />
        <div className="space-y-2">
          {Array.from({ length: 20 }).map((_, i) => (
            <Skeleton key={i} className="h-4 w-full" />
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
            <div className="text-center space-y-4">
              <Code className="h-12 w-12 mx-auto text-muted-foreground" />
              <div>
                <h3 className="text-lg font-semibold">Failed to Load Data</h3>
                <p className="text-sm text-destructive">
                  Unable to fetch raw data from Arena PLM
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!rawData) {
    return (
      <div className="h-full flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="text-center space-y-4">
              <Code className="h-12 w-12 mx-auto text-muted-foreground" />
              <div>
                <h3 className="text-lg font-semibold">No Data Available</h3>
                <p className="text-sm text-muted-foreground">
                  Select an item to view its raw data
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <Card className="h-full">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Code className="h-5 w-5" />
            <span>Raw Data Output</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-1 p-0">
          <ScrollArea className="h-full">
            <div className="p-4">
              <pre className="text-xs font-mono whitespace-pre-wrap break-words bg-muted p-4 rounded-lg overflow-auto">
                {JSON.stringify(rawData, null, 2)}
              </pre>
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}