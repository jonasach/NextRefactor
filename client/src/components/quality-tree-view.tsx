import React, { useMemo, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useArena } from '@/contexts/arena-context';
import ReactFlow, { 
  Node, 
  Edge, 
  Controls, 
  Background, 
  useNodesState, 
  useEdgesState,
  MarkerType,
  Position,
  Panel
} from 'reactflow';
import 'reactflow/dist/style.css';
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
import { GitBranch, RotateCcw } from 'lucide-react';

interface QualityTreeViewProps {
  data: any[];
  onItemSelect?: (item: any) => void;
}

// Custom node component
function CustomNode({ data }: { data: any }) {
  const getNodeIcon = (node: any) => {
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

  const renderNodeContent = () => {
    // Extract number and name from formats like "NCMR-000076, Name" or "110-00024, Name"
    const match = data.label.match(/^([A-Z]+-\d+|[0-9-]+),?\s*(.*)$/);
    if (match) {
      const [, number, name] = match;
      const guid = data.data?.details?.guid || data.data?.affected?.guid || data.data?.guid;
      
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
    return data.label;
  };

  return (
    <Card 
      className={cn(
        "px-3 py-1.5 min-w-[200px] max-w-[400px] border-gray-600 bg-gray-800 hover:bg-gray-700 cursor-pointer transition-colors duration-200",
        data.type === 'process' && "bg-blue-900 border-blue-600",
        data.type === 'step' && "bg-gray-800 border-gray-600", 
        data.type === 'affected' && "bg-gray-900 border-gray-500"
      )}
      onClick={() => {
        if (data.onItemSelect && data.data) {
          data.onItemSelect(data.data);
        }
      }}
    >
      <div className="flex items-center gap-1.5 whitespace-nowrap">
        {getNodeIcon(data)}
        {data.status === 'completed' && <span className="text-green-400 text-sm">✓</span>}
        {data.status === 'in-progress' && <span className="text-orange-400 text-sm">⏳</span>}
        {data.status === 'pending' && <span className="text-gray-400 text-sm">○</span>}
        <span className="text-sm font-medium text-white overflow-hidden text-ellipsis">
          {renderNodeContent()}
        </span>
      </div>
    </Card>
  );
}

const nodeTypes = {
  custom: CustomNode,
};

export function QualityTreeView({ data, onItemSelect }: QualityTreeViewProps) {
  const { arenaGet, arenaSessionId, selectedItemWorld } = useArena();
  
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

  // Generate nodes and edges for React Flow
  const { nodes, edges } = useMemo(() => {
    if (!data || !data.length) return { nodes: [], edges: [] };

    console.log('Template GUID:', templateGuid);
    console.log('Template Steps:', templateWithSteps?.steps || []);
    console.log('Template Steps Length:', templateWithSteps?.steps?.length);
    console.log('Main Process Template:', { active: templateWithSteps?.active, guid: templateWithSteps?.guid });
    console.log('Main Process Steps:', processSteps?.results);
    
    const flowNodes: Node[] = [];
    const flowEdges: Edge[] = [];
    
    // Main process node (root)
    const rootNode: Node = {
      id: mainProcess.guid,
      type: 'custom',
      position: { x: 100, y: 250 },
      data: { 
        label: mainProcess.number || 'Process',
        type: 'process',
        data: mainProcess,
        onItemSelect
      },
      sourcePosition: Position.Right,
    };
    flowNodes.push(rootNode);
    
    // Template steps (these are the step templates, not instances)
    const templateSteps = templateWithSteps?.steps || [];
    
    // Map template steps to their instances
    const stepNodeData = templateSteps.map((templateStep: any, index: number) => {
      // Find corresponding step instance
      const stepInstance = stepInstances.find((instance: any) => 
        instance.template?.guid === templateStep.guid
      );
      
      const stepInstanceGuid = stepInstance?.guid;
      
      console.log(`Step ${templateStep.name}: stepInstance found:`, !!stepInstance, 'stepInstance.guid:', stepInstanceGuid);
      
      const affectedItems = stepInstanceGuid ? (allAffectedItems?.[stepInstanceGuid] || []) : [];
      console.log(`Step ${templateStep.name}: affected items count:`, affectedItems.length);
      
      return {
        templateStep,
        stepInstance,
        stepInstanceGuid,
        affectedItems,
        yPosition: -50 + (index * 120) // Vertical spacing between steps
      };
    });
    
    // Add step nodes and their affected items
    stepNodeData.forEach(({ templateStep, stepInstance, stepInstanceGuid, affectedItems, yPosition }) => {
      // Step node
      const stepNode: Node = {
        id: templateStep.guid,
        type: 'custom',
        position: { x: 400, y: yPosition },
        data: {
          label: templateStep.name,
          type: 'step',
          data: { templateStep, stepInstance },
          onItemSelect
        },
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
      };
      flowNodes.push(stepNode);
      
      // Edge from root to step
      flowEdges.push({
        id: `${rootNode.id}-to-${stepNode.id}`,
        source: rootNode.id,
        target: stepNode.id,
        type: 'default',
        style: { stroke: '#6b7280', strokeWidth: 2 },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: '#6b7280',
        },
      });
      
      // Add affected item nodes
      affectedItems.forEach((affected: any, affectedIndex: number) => {
        const affectedNodeId = `${templateStep.guid}-affected-${affectedIndex}`;
        
        // Format the affected item name
        let affectedName = `${affected.number || 'Unknown'}, ${affected.name || ''}`.trim();
        if (affectedName.endsWith(',')) {
          affectedName = affectedName.slice(0, -1);
        }
        
        const affectedNode: Node = {
          id: affectedNodeId,
          type: 'custom',
          position: { x: 750, y: yPosition - 120 + (affectedIndex * 60) },
          data: {
            label: affectedName,
            type: 'affected',
            data: { affected, details: affected },
            onItemSelect
          },
          targetPosition: Position.Left,
        };
        flowNodes.push(affectedNode);
        
        // Edge from step to affected item
        flowEdges.push({
          id: `${stepNode.id}-to-${affectedNodeId}`,
          source: stepNode.id,
          target: affectedNodeId,
          type: 'default',
          style: { stroke: '#6b7280', strokeWidth: 2 },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: '#6b7280',
          },
        });
      });
    });
    
    console.log('Generated nodes:', flowNodes.length, flowNodes);
    return { nodes: flowNodes, edges: flowEdges };
  }, [data, mainProcess, templateWithSteps, stepInstances, allAffectedItems, onItemSelect]);

  const [nodesState, , onNodesChange] = useNodesState(nodes);
  const [edgesState, , onEdgesChange] = useEdgesState(edges);

  // Update nodes when data changes
  React.useEffect(() => {
    onNodesChange([{ type: 'reset', nodes }]);
  }, [nodes, onNodesChange]);

  // Update edges when data changes  
  React.useEffect(() => {
    onEdgesChange([{ type: 'reset', edges }]);
  }, [edges, onEdgesChange]);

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
    <div className="h-full bg-gray-950">
      <ReactFlow
        nodes={nodesState}
        edges={edgesState}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{
          padding: 0.1,
          minZoom: 0.5,
          maxZoom: 1.5,
        }}
        defaultViewport={{ x: 0, y: 0, zoom: 0.8 }}
        minZoom={0.3}
        maxZoom={2}
        className="bg-gray-950"
      >
        <Background color="#374151" gap={20} />
        <Controls 
          position="top-left" 
          className="bg-gray-800 border-gray-600"
          showInteractive={false}
        />
        
        <Panel position="top-right" className="space-x-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              // Reset to initial view
              window.location.reload();
            }}
            className="bg-gray-800 hover:bg-gray-700 border-gray-600 text-white"
          >
            <RotateCcw className="w-4 h-4 mr-1" />
            Reset View
          </Button>
        </Panel>
      </ReactFlow>
    </div>
  );
}