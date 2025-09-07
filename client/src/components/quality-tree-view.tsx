import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { GitBranch, FileText, User, Calendar, Tag, ArrowRight, Play, CheckCircle, Clock, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useArena } from '@/contexts/arena-context';

interface FlowNode {
  id: string;
  name: string;
  type: 'process' | 'step' | 'decision' | 'end';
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

  // Transform quality data into flow chart structure
  const flowData = useMemo(() => {
    if (!data || data.length === 0) return [];

    // Create timeline for the first quality process
    if (!mainProcess) return [];

    console.log('Quality Process Data:', mainProcess);
    console.log('Template with Steps:', templateWithSteps);
    console.log('Template GUID:', templateGuid);

    // First try to get steps from the fetched template, then from embedded template, then from process itself
    let templateSteps = templateWithSteps?.steps || mainProcess.template?.steps || mainProcess.steps || [];
    
    console.log('Template Steps:', templateSteps);
    console.log('Template Steps Length:', templateSteps.length);
    console.log('Main Process Template:', mainProcess.template);
    console.log('Main Process Steps:', mainProcess.steps);
    
    // Don't use fallback steps - only show real Arena template steps
    if (templateSteps.length === 0) {
      console.log('No template steps found - will only show main process without steps');
      console.log('Template data check:', {
        templateWithSteps,
        mainProcessTemplate: mainProcess.template,
        mainProcessSteps: mainProcess.steps,
        templateGuid
      });
    }
    
    // Calculate branching decision tree layout
    const stepsToShow = templateSteps && templateSteps.length > 0 ? templateSteps : 
      mainProcess.currentStep ? [mainProcess.currentStep] : [];
    
    const rootX = 100;       // X position for main event (far left)
    const rootY = 250;       // Y position for main event (center)
    const level1X = 400;     // X position for first level steps  
    const level2X = 750;     // X position for second level outcomes
    const levelSpacing = 180; // Vertical spacing between nodes at same level

    const nodes: FlowNode[] = [
      // Main process node (root of decision tree)
      {
        id: mainProcess.guid || 'main',
        name: mainProcess.number || mainProcess.name || 'Quality Event',
        type: 'process',
        status: mainProcess.status?.toLowerCase() || 'in-progress',
        assignee: (mainProcess.owner?.fullName || mainProcess.creator?.fullName || '').split(' ')[0],
        data: mainProcess,
        position: { x: rootX, y: rootY }
      }
    ];

    // Add first level - main quality steps (branching from root)
    if (templateSteps && templateSteps.length > 0) {
      const level1Steps = templateSteps.slice(0, 3); // Show first 3 steps as main branches
      const startY = rootY - ((level1Steps.length - 1) * levelSpacing / 2);
      
      level1Steps.forEach((step: any, index: number) => {
        let stepStatus: 'pending' | 'in-progress' | 'completed' | 'blocked' = 'pending';
        if (mainProcess.currentStep?.name === step.name) {
          stepStatus = mainProcess.status?.toLowerCase() === 'completed' ? 'completed' : 'in-progress';
        } else if (mainProcess.status?.toLowerCase() === 'completed') {
          stepStatus = 'completed';
        }

        const stepY = startY + (index * levelSpacing);

        nodes.push({
          id: step.guid || `step-${index}`,
          name: step.name || `Step ${index + 1}`,
          type: 'step',
          status: stepStatus,
          assignee: step.defaultOwner?.fullName?.split(' ')[0] || 'Team',
          data: step,
          position: { x: level1X, y: stepY }
        });

        // Add second level - outcomes/decisions for each step
        const outcomes = [
          { name: 'Approved', status: 'completed' },
          { name: 'Rejected', status: 'blocked' },
          { name: 'Needs Review', status: 'pending' }
        ];

        outcomes.forEach((outcome, outcomeIndex) => {
          const outcomeY = stepY - 75 + (outcomeIndex * 75); // Spread outcomes around step

          nodes.push({
            id: `${step.guid || `step-${index}`}-outcome-${outcomeIndex}`,
            name: outcome.name,
            type: 'decision',
            status: outcome.status as any,
            assignee: 'System',
            data: { ...step, outcome: outcome.name },
            position: { x: level2X, y: outcomeY }
          });
        });
      });
    }

    console.log('Generated nodes:', nodes.length, nodes.map(n => ({ id: n.id, name: n.name, type: n.type, position: n.position })));
    return nodes;
  }, [data, templateWithSteps]);

  const getNodeIcon = (node: FlowNode) => {
    switch (node.type) {
      case 'process':
        return <Play className="h-5 w-5 text-blue-600" />;
      case 'step':
        return node.status === 'completed' ? <CheckCircle className="h-5 w-5 text-green-600" /> :
               node.status === 'in-progress' ? <Clock className="h-5 w-5 text-orange-600" /> :
               node.status === 'blocked' ? <AlertCircle className="h-5 w-5 text-red-600" /> :
               <Tag className="h-5 w-5 text-gray-600" />;
      case 'decision':
        return <GitBranch className="h-5 w-5 text-purple-600" />;
      case 'end':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      default:
        return <FileText className="h-5 w-5" />;
    }
  };

  const getNodeColors = (node: FlowNode) => {
    switch (node.status) {
      case 'completed':
        return {
          border: 'border-green-300',
          bg: 'bg-green-50 dark:bg-green-950',
          text: 'text-green-800 dark:text-green-200'
        };
      case 'in-progress':
        return {
          border: 'border-orange-300',
          bg: 'bg-orange-50 dark:bg-orange-950',
          text: 'text-orange-800 dark:text-orange-200'
        };
      case 'blocked':
        return {
          border: 'border-red-300',
          bg: 'bg-red-50 dark:bg-red-950',
          text: 'text-red-800 dark:text-red-200'
        };
      case 'pending':
      default:
        return {
          border: 'border-gray-300 dark:border-gray-600',
          bg: 'bg-white dark:bg-gray-800',
          text: 'text-gray-800 dark:text-gray-200'
        };
    }
  };

  const getStatusBadge = (status?: string) => {
    if (!status) return null;
    
    const variants: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
      'pending': 'secondary',
      'in-progress': 'default', 
      'completed': 'outline',
      'blocked': 'destructive',
      'open': 'default'
    };

    return (
      <Badge variant={variants[status] || 'outline'} className="text-xs">
        {status.replace('-', ' ')}
      </Badge>
    );
  };

  const renderConnector = (fromNode: FlowNode, toNode: FlowNode) => {
    const startX = fromNode.position.x + 80; // Center of from node (160/2)
    const startY = fromNode.position.y + 112; // Bottom of from node (28 * 4 = 112px)
    const endX = toNode.position.x + 80;     // Center of to node
    const endY = toNode.position.y;         // Top of to node
    
    return (
      <svg
        key={`connector-${fromNode.id}-${toNode.id}`}
        className="absolute top-0 left-0 pointer-events-none z-10"
        style={{
          width: '100%',
          height: '100%'
        }}
      >
        <defs>
          <marker
            id="arrowhead"
            markerWidth="10"
            markerHeight="7"
            refX="9"
            refY="3.5"
            orient="auto"
          >
            <polygon
              points="0 0, 10 3.5, 0 7"
              fill="#6b7280"
            />
          </marker>
        </defs>
        <line
          x1={startX}
          y1={startY}
          x2={endX}
          y2={endY}
          stroke="#6b7280"
          strokeWidth="2"
          markerEnd="url(#arrowhead)"
        />
      </svg>
    );
  };

  const renderNode = (node: FlowNode) => {
    const colors = getNodeColors(node);
    
    return (
      <Card
        key={node.id}
        className={cn(
          "absolute w-40 h-28 cursor-pointer transition-all duration-200 hover:shadow-lg hover:scale-105 z-20",
          colors.border,
          colors.bg
        )}
        style={{
          left: `${node.position.x}px`,
          top: `${node.position.y}px`
        }}
        onClick={() => {
          if (onItemSelect && node.data) {
            onItemSelect(node.data);
          }
        }}
      >
        <CardContent className="p-2 h-full flex flex-col justify-center items-center text-center">
          <div className="flex items-center justify-center mb-1">
            {getNodeIcon(node)}
          </div>
          <div className={cn("text-xs font-medium text-center px-1", colors.text)} style={{ lineHeight: '1.2' }}>
            {node.name}
          </div>
          {node.status && (
            <div className="mt-1">
              {getStatusBadge(node.status)}
            </div>
          )}
          {node.assignee && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
              <User className="h-2 w-2" />
              <span className="truncate text-xs">{node.assignee.split(' ')[0]}</span>
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  if (!flowData || flowData.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <GitBranch className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-muted-foreground mb-2">No Quality Process Selected</h3>
          <p className="text-muted-foreground">Select a quality process to view the flow chart</p>
        </div>
      </div>
    );
  }

  // Calculate the bounds for the flow chart
  const maxX = Math.max(...flowData.map(node => node.position.x + 120));
  const maxY = Math.max(...flowData.map(node => node.position.y + 80));

  return (
    <div className="h-full overflow-auto bg-gray-50 dark:bg-gray-900">
      <div className="p-4">
        <div className="flex items-center gap-2 mb-6">
          <h3 className="text-lg font-semibold">Quality Process Flow</h3>
          <Badge variant="secondary" className="text-sm font-medium">
            {data[0]?.name || data[0]?.title || 'Quality Event'} 
            {data[0]?.number && ` (${data[0].number})`}
          </Badge>
          {data[0]?.status && (
            <Badge variant={data[0].status.toLowerCase() === 'completed' ? 'outline' : 'default'}>
              {data[0].status}
            </Badge>
          )}
        </div>
        
        <div 
          className="relative bg-white dark:bg-gray-800 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg overflow-auto"
          style={{
            width: '100%',
            height: '700px',
            maxWidth: '100%'
          }}
        >
          <div
            className="relative"
            style={{
              width: Math.max(maxX + 100, 1200),
              height: Math.max(maxY + 100, 600),
              minHeight: '600px'
            }}
          >
          {/* Render decision tree connectors */}
          {flowData.map((node) => {
            const connections = [];
            
            // Connect root to level 1 steps
            if (node.type === 'process') {
              const level1Nodes = flowData.filter(n => n.type === 'step');
              level1Nodes.forEach(stepNode => {
                connections.push(
                  <svg
                    key={`root-${stepNode.id}`}
                    className="absolute top-0 left-0 pointer-events-none z-10"
                    style={{ width: '100%', height: '100%' }}
                  >
                    <line
                      x1={node.position.x + 160}
                      y1={node.position.y + 56}
                      x2={stepNode.position.x}
                      y2={stepNode.position.y + 56}
                      stroke="#94a3b8"
                      strokeWidth="2"
                    />
                    <polygon
                      points={`${stepNode.position.x - 8},${stepNode.position.y + 46} ${stepNode.position.x - 8},${stepNode.position.y + 66} ${stepNode.position.x + 2},${stepNode.position.y + 56}`}
                      fill="#94a3b8"
                    />
                  </svg>
                );
              });
            }
            
            // Connect level 1 steps to level 2 outcomes
            if (node.type === 'step') {
              const outcomeNodes = flowData.filter(n => n.id.startsWith(`${node.id}-outcome`));
              outcomeNodes.forEach(outcomeNode => {
                connections.push(
                  <svg
                    key={`step-${outcomeNode.id}`}
                    className="absolute top-0 left-0 pointer-events-none z-10"
                    style={{ width: '100%', height: '100%' }}
                  >
                    <line
                      x1={node.position.x + 160}
                      y1={node.position.y + 56}
                      x2={outcomeNode.position.x}
                      y2={outcomeNode.position.y + 56}
                      stroke="#cbd5e1"
                      strokeWidth="1"
                      strokeDasharray="4,2"
                    />
                    <polygon
                      points={`${outcomeNode.position.x - 6},${outcomeNode.position.y + 50} ${outcomeNode.position.x - 6},${outcomeNode.position.y + 62} ${outcomeNode.position.x + 2},${outcomeNode.position.y + 56}`}
                      fill="#cbd5e1"
                    />
                  </svg>
                );
              });
            }
            
            return connections;
          }).flat()}
          
            {/* Render nodes */}
            {flowData.map(renderNode)}
          </div>
        </div>
      </div>
    </div>
  );
}