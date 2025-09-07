import React, { useMemo, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { GitBranch } from 'lucide-react';
import { useArena } from '@/contexts/arena-context';
import 'orgchart/dist/css/jquery.orgchart.css';
import $ from 'jquery';
import 'orgchart';

// Extend jQuery interface for orgchart
declare global {
  interface JQuery {
    orgchart(options?: any): JQuery;
  }
}

interface QualityTreeViewProps {
  data: any[];
  onItemSelect?: (item: any) => void;
}

export function QualityTreeView({ data, onItemSelect }: QualityTreeViewProps) {
  const { arenaGet, arenaSessionId } = useArena();
  const chartRef = useRef<HTMLDivElement>(null);
  
  // Get template details from the process's template GUID
  const mainProcess = data?.[0];
  const templateGuid = mainProcess?.template?.guid;
  
  // Fetch template details
  const { data: templateWithSteps } = useQuery({
    queryKey: ['arena-quality-template-steps', templateGuid],
    queryFn: () => {
      if (!templateGuid) return null;
      return arenaGet(`settings/qualityprocesses/templates/${templateGuid}`);
    },
    enabled: !!templateGuid && !!arenaSessionId,
    staleTime: 5 * 60 * 1000,
  });

  // Fetch step instances for the quality process
  const { data: processSteps } = useQuery({
    queryKey: ['arena-quality-process-steps', mainProcess?.guid],
    queryFn: () => {
      if (!mainProcess?.guid) return null;
      return arenaGet(`qualityprocesses/${mainProcess.guid}/steps`);
    },
    enabled: !!mainProcess?.guid && !!arenaSessionId,
    staleTime: 5 * 60 * 1000,
  });

  // Get step instance GUIDs
  const stepInstances = processSteps?.results || [];
  const stepInstanceGuids = stepInstances.map((step: any) => step.guid).filter(Boolean);
  
  const { data: allAffectedItems } = useQuery({
    queryKey: ['arena-quality-affected-items', mainProcess?.guid, stepInstanceGuids],
    queryFn: async () => {
      if (!mainProcess?.guid || !stepInstanceGuids.length) return {};
      
      console.log('Fetching affected items for process:', mainProcess.guid, 'steps:', stepInstanceGuids);
      const affectedResults: Record<string, any[]> = {};
      
      // Fetch affected items for each step instance
      await Promise.all(
        stepInstanceGuids.map(async (stepInstanceGuid: string) => {
          try {
            console.log(`Fetching affected items for step: ${stepInstanceGuid}`);
            const result = await arenaGet(`qualityprocesses/${mainProcess.guid}/steps/${stepInstanceGuid}/affected`);
            console.log(`Affected items for step ${stepInstanceGuid}:`, result);
            affectedResults[stepInstanceGuid] = result?.results || [];
          } catch (error) {
            console.error(`Failed to fetch affected items for step ${stepInstanceGuid}:`, error);
            affectedResults[stepInstanceGuid] = [];
          }
        })
      );
      
      console.log('All affected results:', affectedResults);
      return affectedResults;
    },
    enabled: !!mainProcess?.guid && stepInstanceGuids.length > 0 && !!arenaSessionId,
    staleTime: 5 * 60 * 1000,
  });

  // Build chart data in OrgChart format
  const chartData = useMemo(() => {
    if (!data?.length || !templateWithSteps?.steps?.length) return null;

    console.log('Building chart data with:', {
      mainProcess: mainProcess?.number,
      templateSteps: templateWithSteps.steps?.length,
      stepInstances: stepInstances?.length,
      allAffectedItems: allAffectedItems ? Object.keys(allAffectedItems).length : 0
    });

    // Build hierarchical data structure for OrgChart
    const orgData = {
      id: mainProcess.guid,
      name: mainProcess.number || 'Quality Process',
      title: 'Main Process',
      className: 'main-process',
      children: templateWithSteps.steps.map((step: any, index: number) => {
        // Find corresponding step instance
        const stepInstance = stepInstances.find((instance: any) => 
          instance.template?.name === step.name || instance.name === step.name
        );
        
        const stepInstanceGuid = stepInstance?.guid;
        const affectedItems = stepInstanceGuid ? (allAffectedItems?.[stepInstanceGuid] || []) : [];
        
        console.log(`Step ${step.name}:`, {
          stepInstanceGuid,
          stepInstance: !!stepInstance,
          affectedItemsCount: affectedItems.length
        });
        
        const stepData = {
          id: step.guid,
          name: step.name,
          title: 'Process Step',
          className: `process-step step-${index % 6}`,
          children: affectedItems.map((affected: any, affectedIndex: number) => {
            // Format the affected item name with number, name
            let affectedName = `${affected.number || 'Unknown'}, ${affected.name || ''}`.trim();
            if (affectedName.endsWith(',')) {
              affectedName = affectedName.slice(0, -1);
            }
            
            console.log(`Creating affected item: ${affectedName}`);
            
            return {
              id: `${step.guid}-affected-${affectedIndex}`,
              name: affectedName,
              title: 'Affected Item',
              className: 'affected-item',
              data: affected
            };
          })
        };
        
        return stepData;
      })
    };

    console.log('Final org data:', orgData);
    return orgData;
  }, [data, templateWithSteps, mainProcess, stepInstances, allAffectedItems]);

  // Initialize OrgChart when data is ready
  useEffect(() => {
    if (!chartData || !chartRef.current) return;

    // Clear any existing chart
    $(chartRef.current).empty();

    // Add custom CSS for pill-shaped nodes
    const style = document.createElement('style');
    style.textContent = `
      .orgchart {
        background: #0f172a !important;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      
      .orgchart .node {
        background: #1f2937 !important;
        border: none !important;
        border-radius: 20px !important;
        padding: 8px 16px !important;
        color: white !important;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3) !important;
        min-width: 200px !important;
        transition: all 0.2s ease !important;
      }
      
      .orgchart .node:hover {
        background: #374151 !important;
        transform: translateY(-2px) !important;
        box-shadow: 0 4px 12px rgba(0,0,0,0.4) !important;
      }
      
      .orgchart .node.main-process {
        background: #1e40af !important;
        padding: 12px 20px !important;
        font-size: 16px !important;
        font-weight: bold !important;
      }
      
      .orgchart .node.main-process:hover {
        background: #2563eb !important;
      }
      
      .orgchart .node .title {
        color: rgba(255,255,255,0.8) !important;
        font-size: 12px !important;
        font-weight: normal !important;
        margin-top: 4px !important;
      }
      
      .orgchart .node::before {
        content: "✓" !important;
        display: inline-block !important;
        background: #10b981 !important;
        color: white !important;
        border-radius: 50% !important;
        width: 20px !important;
        height: 20px !important;
        line-height: 20px !important;
        text-align: center !important;
        font-size: 14px !important;
        font-weight: bold !important;
        margin-right: 8px !important;
        vertical-align: middle !important;
      }
      
      .orgchart .node.process-step.step-0::before { background: #10b981 !important; }
      .orgchart .node.process-step.step-1::before { background: #f59e0b !important; }
      .orgchart .node.process-step.step-2::before { background: #8b5cf6 !important; }
      .orgchart .node.process-step.step-3::before { background: #ef4444 !important; }
      .orgchart .node.process-step.step-4::before { background: #06b6d4 !important; }
      .orgchart .node.process-step.step-5::before { background: #f97316 !important; }
      
      .orgchart .node.affected-item {
        background: #111827 !important;
        padding: 6px 12px !important;
        font-size: 13px !important;
        min-width: 250px !important;
        border: 1px solid #374151 !important;
      }
      
      .orgchart .node.affected-item:hover {
        background: #1f2937 !important;
        border: 1px solid #4b5563 !important;
      }
      
      .orgchart .node.affected-item::before {
        background: #10b981 !important;
        width: 16px !important;
        height: 16px !important;
        line-height: 16px !important;
        font-size: 12px !important;
        margin-right: 6px !important;
      }
      
      .orgchart .node.affected-item .title {
        font-size: 10px !important;
        opacity: 0.7 !important;
      }
      
      .orgchart .lines .topLine, 
      .orgchart .lines .rightLine, 
      .orgchart .lines .leftLine, 
      .orgchart .lines .downLine {
        border-color: #6b7280 !important;
        border-width: 2px !important;
      }
      
      .orgchart .lines .downLine {
        background-color: #6b7280 !important;
        height: 2px !important;
      }
    `;
    document.head.appendChild(style);

    // Initialize OrgChart
    const $chart = $(chartRef.current).orgchart({
      data: chartData,
      nodeTemplate: function(data: any) {
        return `
          <div class="title">${data.title}</div>
          <div class="content">${data.name}</div>
        `;
      },
      createNode: function($node: any, data: any) {
        $node.on('click', function(event: any) {
          event.preventDefault();
          
          // Find the corresponding data object
          let selectedData;
          if (data.id === mainProcess.guid) {
            selectedData = mainProcess;
          } else if (data.id.includes('-affected-')) {
            // This is an affected item
            selectedData = data.data;
          } else {
            // This is a process step
            selectedData = templateWithSteps?.steps.find((s: any) => s.guid === data.id);
          }
          
          if (onItemSelect && selectedData) {
            onItemSelect(selectedData);
          }
        });
      },
      pan: true,
      zoom: true
    });

    // Cleanup function
    return () => {
      try {
        $chart.empty?.();
      } catch (e) {
        // Ignore cleanup errors
      }
      document.head.removeChild(style);
    };
  }, [chartData, mainProcess, templateWithSteps, onItemSelect]);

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
    <div className="w-full h-full bg-gray-950">
      <div 
        ref={chartRef} 
        className="w-full h-full p-4"
        style={{ 
          minHeight: '400px',
          background: '#0f172a'
        }}
      />
    </div>
  );
}