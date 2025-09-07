import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { 
  FcApproval, 
  FcElectronics, 
  FcDocument, 
  FcFolder, 
  FcSynchronize, 
  FcInspection, 
  FcBusinessman,
  FcSettings
} from 'react-icons/fc';
import { GitBranch } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useArena } from '@/contexts/arena-context';

interface FlowNode {
  id: string;
  name: string;
  type: 'process' | 'step' | 'decision' | 'end' | 'affected';
  status?: 'pending' | 'in-progress' | 'completed' | 'blocked';
  assignee?: string;
  data?: any;
  position: { x: number; y: number };
}

interface QualityTreeViewProps {
  data: any[];
  onItemSelect?: (item: any) => void;
}

export function QualityTreeView({ data, onItemSelect }: QualityTreeViewProps) {
  const { arenaGet, arenaSessionId, selectedItemWorld } = useArena();
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  
  // Get template details from the process's template GUID
  const mainProcess = data?.[0];
  const templateGuid = mainProcess?.template?.guid;
  
  // Try to fetch template details - but don't rely on it since it often fails
  const { data: templateWithSteps } = useQuery({
    queryKey: ['arena-quality-template-steps', templateGuid],
    queryFn: () => {
      if (!templateGuid) return null;
      return arenaGet(`settings/qualityprocesses/templates/${templateGuid}`);
    },
    enabled: !!templateGuid && !!arenaSessionId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch step instances for the quality process
  const { data: processSteps } = useQuery({
    queryKey: ['arena-quality-process-steps', mainProcess?.guid],
    queryFn: () => {
      if (!mainProcess?.guid) return null;
      return arenaGet(`qualityprocesses/${mainProcess.guid}/steps`);
    },
    enabled: !!mainProcess?.guid && !!arenaSessionId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Get step instance GUIDs (not template step GUIDs)
  const stepInstances = processSteps?.results || [];
  const stepInstanceGuids = stepInstances.map((step: any) => step.guid).filter(Boolean);
  
  const { data: allAffectedItems } = useQuery({
    queryKey: ['arena-quality-affected-items', mainProcess?.guid, stepInstanceGuids],
    queryFn: async () => {
      if (!mainProcess?.guid || !stepInstanceGuids.length) return {};
      
      const affectedResults: Record<string, any[]> = {};
      
      // Fetch affected items for each step instance
      await Promise.all(
        stepInstanceGuids.map(async (stepInstanceGuid: string) => {
          try {
            const result = await arenaGet(`qualityprocesses/${mainProcess.guid}/steps/${stepInstanceGuid}/affected`);
            affectedResults[stepInstanceGuid] = result?.results || [];
            console.log(`Found ${result?.results?.length || 0} affected items for step instance ${stepInstanceGuid}`);
          } catch (error) {
            console.log(`No affected items found for step instance ${stepInstanceGuid}`, error);
            affectedResults[stepInstanceGuid] = [];
          }
        })
      );
      
      return affectedResults;
    },
    enabled: !!mainProcess?.guid && stepInstanceGuids.length > 0 && !!arenaSessionId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Generate flow data
  const flowData = useMemo(() => {
    if (!data || !data.length) return [];

    console.log('Template GUID:', templateGuid);
    console.log('Template Steps:', templateWithSteps?.steps || []);
    console.log('Template Steps Length:', templateWithSteps?.steps?.length);
    console.log('Main Process Template:', { active: templateWithSteps?.active, guid: templateWithSteps?.guid });
    console.log('Main Process Steps:', processSteps?.results);
    
    const flowNodes: FlowNode[] = [];
    
    // Main process node (root)
    flowNodes.push({
      id: mainProcess.guid,
      name: mainProcess.number || 'Process',
      type: 'process',
      data: mainProcess,
      position: { x: 100, y: 250 }
    });
    
    // Template steps (these are the step templates, not instances)
    const templateSteps = templateWithSteps?.steps || [];
    
    // Map template steps to their instances and create nodes
    templateSteps.forEach((templateStep: any, index: number) => {
      // Find corresponding step instance by matching template step name with step instance name
      const stepInstance = stepInstances.find((instance: any) => 
        instance.template?.name === templateStep.name || instance.name === templateStep.name
      );
      
      const stepInstanceGuid = stepInstance?.guid;
      
      console.log(`Step ${templateStep.name}: stepInstance found:`, !!stepInstance, 'stepInstance.guid:', stepInstanceGuid);
      
      const affectedItems = stepInstanceGuid ? (allAffectedItems?.[stepInstanceGuid] || []) : [];
      console.log(`Step ${templateStep.name}: affected items count:`, affectedItems.length);
      
      // Step node
      flowNodes.push({
        id: templateStep.guid,
        name: templateStep.name,
        type: 'step',
        data: { templateStep, stepInstance },
        position: { x: 400, y: -50 + (index * 120) } // Vertical spacing between steps
      });
      
      // Add affected item nodes
      affectedItems.forEach((affected: any, affectedIndex: number) => {
        // Format the affected item name
        let affectedName = `${affected.number || 'Unknown'}, ${affected.name || ''}`.trim();
        if (affectedName.endsWith(',')) {
          affectedName = affectedName.slice(0, -1);
        }
        
        flowNodes.push({
          id: `${templateStep.guid}-affected-${affectedIndex}`,
          name: affectedName,
          type: 'affected',
          data: { affected, details: affected },
          position: { x: 750, y: -170 + (index * 120) + (affectedIndex * 60) }
        });
      });
    });
    
    console.log('Generated nodes:', flowNodes.length, flowNodes);
    return flowNodes;
  }, [data, mainProcess, templateWithSteps, stepInstances, allAffectedItems]);

  const getNodeIcon = (node: FlowNode) => {
    if (node.type === 'process') return <FcApproval className="text-lg" />;
    if (node.type === 'step') return <GitBranch className="text-lg text-gray-400" />;
    
    // For affected items, use type-specific icons
    const itemType = node.data?.affected?.type || 'UNKNOWN';
    switch (itemType) {
      case 'ITEM': return <FcElectronics className="text-lg" />;
      case 'FILE': return <FcFolder className="text-lg" />;
      case 'QUALITY': return <FcApproval className="text-lg" />;
      case 'CHANGE': return <FcSynchronize className="text-lg" />;
      case 'SUPPLIER': return <FcBusinessman className="text-lg" />;
      case 'EQUIPMENT': return <FcSettings className="text-lg" />;
      default: return <FcDocument className="text-lg" />;
    }
  };

  const renderNode = (node: FlowNode) => {
    return (
      <Card
        key={node.id}
        className={cn(
          "absolute px-3 py-1.5 min-w-[200px] max-w-[400px] border-gray-600 bg-gray-800 hover:bg-gray-700 cursor-pointer transition-colors duration-200",
          node.type === 'process' && "bg-blue-900 border-blue-600",
          node.type === 'step' && "bg-gray-800 border-gray-600", 
          node.type === 'affected' && "bg-gray-900 border-gray-500"
        )}
        style={{
          left: `${node.position.x}px`,
          top: `${node.position.y}px`,
        }}
        onClick={() => {
          if (onItemSelect && node.data) {
            onItemSelect(node.data);
          }
        }}
      >
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          {getNodeIcon(node)}
          {node.status === 'completed' && <span className="text-green-400 text-sm">✓</span>}
          {node.status === 'in-progress' && <span className="text-orange-400 text-sm">⏳</span>}
          {node.status === 'pending' && <span className="text-gray-400 text-sm">○</span>}
          <span className="text-sm font-medium text-white overflow-hidden text-ellipsis">
            {(() => {
              // Extract number and name from formats like "NCMR-000076, Name" or "110-00024, Name"
              const match = node.name.match(/^([A-Z]+-\d+|[0-9-]+),?\s*(.*)$/);
              if (match) {
                const [, number, name] = match;
                const guid = node.data?.details?.guid || node.data?.affected?.guid || node.data?.guid;
                
                if (guid) {
                  return (
                    <>
                      <a 
                        href={`https://app.bom.com/${guid}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-300 hover:text-blue-200 underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {number}
                      </a>
                      {name && <span>, {name}</span>}
                    </>
                  );
                }
              }
              return node.name;
            })()}
          </span>
        </div>
      </Card>
    );
  };

  // Calculate bounds for positioning
  const bounds = useMemo(() => {
    if (!flowData.length) return { minX: 0, maxX: 1000, minY: 0, maxY: 500 };
    
    const minX = Math.min(...flowData.map(n => n.position.x)) - 50;
    const maxX = Math.max(...flowData.map(n => n.position.x + 400)) + 50;
    const minY = Math.min(...flowData.map(n => n.position.y)) - 50;
    const maxY = Math.max(...flowData.map(n => n.position.y + 50)) + 50;
    
    return { minX, maxX, minY, maxY };
  }, [flowData]);

  const { minX, maxX, minY, maxY } = bounds;

  if (!data || !data.length) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500">
        <div className="text-center">
          <GitBranch className="mx-auto mb-2 text-4xl" />
          <p>No quality process data available</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-gray-950 overflow-hidden">
      {/* Zoom controls */}
      <div className="absolute top-4 left-4 z-50 flex gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setZoom(Math.min(2, zoom + 0.1))}
          className="bg-gray-800 hover:bg-gray-700 border-gray-600 text-white"
        >
          <ZoomIn className="w-4 h-4" />
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setZoom(Math.max(0.5, zoom - 0.1))}
          className="bg-gray-800 hover:bg-gray-700 border-gray-600 text-white"
        >
          <ZoomOut className="w-4 h-4" />
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setZoom(1);
            setPanX(0);
            setPanY(0);
          }}
          className="bg-gray-800 hover:bg-gray-700 border-gray-600 text-white"
        >
          <RotateCcw className="w-4 h-4 mr-1" />
          Reset
        </Button>
      </div>

      {/* Scrollable container */}
      <div 
        className="w-full h-full overflow-auto"
        style={{
          cursor: zoom > 1 ? 'grab' : 'default',
        }}
      >
        <div
          className="relative"
          style={{
            minHeight: '600px',
            minWidth: '1400px',
            transform: `scale(${zoom}) translate(${panX - minX}px, ${panY - minY}px)`
          }}
        >
          {/* Render all connections with explicit positioning */}
          <svg
            className="absolute top-0 left-0 w-full h-full pointer-events-none z-10"
            style={{ 
              width: `${maxX - minX}px`, 
              height: `${maxY - minY}px`
            }}
          >
            {(() => {
              const connections = [];
              
              // Get all nodes by type
              const rootNode = flowData.find(n => n.type === 'process');
              const stepNodes = flowData.filter(n => n.type === 'step');
              const affectedNodes = flowData.filter(n => n.type === 'affected');
              
              // 1. Connect root to ALL steps
              if (rootNode) {
                stepNodes.forEach((stepNode, index) => {
                  connections.push(
                    <g key={`root-to-${stepNode.id}`}>
                      <line
                        x1={rootNode.position.x + 200 - minX}
                        y1={rootNode.position.y + 12 - minY}
                        x2={stepNode.position.x - minX}
                        y2={stepNode.position.y + 12 - minY}
                        stroke="#6b7280"
                        strokeWidth="2"
                      />
                      <circle
                        cx={stepNode.position.x - 4 - minX}
                        cy={stepNode.position.y + 12 - minY}
                        r="3"
                        fill="#374151"
                      />
                    </g>
                  );
                });
              }
              
              // 2. Connect each step to ALL its affected items
              stepNodes.forEach((stepNode) => {
                const relatedAffected = affectedNodes.filter(n => 
                  n.id.startsWith(`${stepNode.id}-affected`)
                );
                
                relatedAffected.forEach((affectedNode) => {
                  connections.push(
                    <g key={`${stepNode.id}-to-${affectedNode.id}`}>
                      <line
                        x1={stepNode.position.x + 200 - minX}
                        y1={stepNode.position.y + 12 - minY}
                        x2={affectedNode.position.x - minX}
                        y2={affectedNode.position.y + 12 - minY}
                        stroke="#6b7280"
                        strokeWidth="2"
                      />
                      <circle
                        cx={affectedNode.position.x - 4 - minX}
                        cy={affectedNode.position.y + 12 - minY}
                        r="3"
                        fill="#374151"
                      />
                    </g>
                  );
                });
              });
              
              return connections;
            })()}
          </svg>
          
          {/* Render nodes */}
          {flowData.map(renderNode)}
        </div>
      </div>
    </div>
  );
}