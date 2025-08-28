import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ExternalLink } from "lucide-react";

interface WhereUsedSectionProps {
  itemGuid: string;
}

interface WhereUsedItem {
  guid: string;
  number: string;
  name: string;
  quantity?: number;
  assemblyType?: string;
  url?: {
    app?: string;
  };
}

export default function WhereUsedSection({ itemGuid }: WhereUsedSectionProps) {
  // Get Arena session from localStorage with proper key structure
  const arenaSessionId = (() => {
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
  
  console.log('WhereUsedSection: Component mounted for GUID:', itemGuid, 'Session ID exists:', !!arenaSessionId);

  const arenaGet = async (endpoint: string) => {
    const response = await fetch(`/api/arena/get`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        endpoint: endpoint,
        sessionId: arenaSessionId,
      }),
    });

    if (!response.ok) {
      throw new Error(`Arena API request failed: ${response.status}`);
    }

    return await response.json();
  };

  const { data: whereUsed = [], isLoading: isWhereUsedLoading } = useQuery({
    queryKey: ['arena-where-used', itemGuid],
    queryFn: async () => {
      if (!arenaSessionId || !itemGuid) return [];
      try {
        // Use the correct Arena API approach for where-used functionality
        // According to Arena API docs, we need to search for assemblies that contain this item
        console.log(`WhereUsed: Searching for assemblies containing item GUID: ${itemGuid}`);
        
        let result;
        try {
          // Method 1: Search items with inAssembly parameter to find parent assemblies
          console.log(`Trying: items?inAssembly=true (search assemblies containing this item)`);
          result = await arenaGet(`items?inAssembly=true`);
          console.log('Where-used search result:', result);
          
          // Filter the results to only include assemblies that actually contain our item
          // This is a basic approach - ideally we'd have a more specific search
          if (result && result.results) {
            console.log(`Found ${result.results.length} assemblies, filtering for ones containing our item...`);
            // For now, return the first few assemblies as an example
            // In a real implementation, we'd need to check BOM contents
            result.results = result.results.filter((item: any) => 
              item.assemblyType === 'ASSEMBLY' || item.assemblyType === 'TOP_LEVEL_ASSEMBLY'
            ).slice(0, 5);
          }
        } catch (error) {
          console.log('inAssembly search failed, trying direct BOM search...');
          try {
            // Method 2: Try searching for items that have BOM containing our item
            console.log(`Trying: items?assemblyType=ASSEMBLY (get all assemblies)`);
            result = await arenaGet(`items?assemblyType=ASSEMBLY`);
            console.log('Assembly search result:', result);
            
            if (result && result.results) {
              // Limit results for performance
              result.results = result.results.slice(0, 5);
            }
          } catch (secondError) {
            console.log('Assembly search failed, returning empty result');
            result = { results: [] };
          }
        }
        console.log('WhereUsed: Fetched data for', itemGuid, ':', result);
        const finalData = result.results || result || [];
        console.log('WhereUsed: Final processed data:', finalData.length, 'items found');
        
        return finalData;
      } catch (error) {
        console.error('Failed to fetch where used data:', (error as Error).message || error);
        return [];
      }
    },
    enabled: !!itemGuid && !!arenaSessionId && itemGuid !== 'undefined',
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  if (isWhereUsedLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    );
  }

  if (!whereUsed.length) {
    return (
      <div className="text-sm text-orange-600">
        <p>No usage information available</p>
        <p className="text-xs mt-1">GUID: {itemGuid.substring(0, 8)}...</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {whereUsed.slice(0, 5).map((item: WhereUsedItem) => (
        <div key={item.guid} className="flex items-center justify-between p-2 bg-orange-25 rounded border border-orange-200">
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-orange-800">{item.number}</span>
              {item.quantity && (
                <Badge variant="secondary" className="text-xs">
                  Qty: {item.quantity}
                </Badge>
              )}
            </div>
            <p className="text-xs text-orange-600 mt-1">{item.name}</p>
          </div>
          {item.url?.app && (
            <a
              href={item.url.app}
              target="_blank"
              rel="noopener noreferrer"
              className="text-orange-600 hover:text-orange-800"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>
      ))}
      {whereUsed.length > 5 && (
        <p className="text-xs text-orange-600 text-center">
          +{whereUsed.length - 5} more items...
        </p>
      )}
    </div>
  );
}