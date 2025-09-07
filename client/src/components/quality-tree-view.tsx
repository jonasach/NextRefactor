import React, { useRef, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { GitBranch } from 'lucide-react';
import { useArena } from '@/contexts/arena-context';

interface QualityTreeViewProps {
  data: any[];
  onItemSelect?: (item: any) => void;
}

export function QualityTreeView({ data, onItemSelect }: QualityTreeViewProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const { arenaSessionId, arenaGet } = useArena();

  // Get the main quality process (assuming first item)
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
      
      const affectedResults: Record<string, any[]> = {};
      
      // Fetch affected items for each step instance
      await Promise.all(
        stepInstanceGuids.map(async (stepInstanceGuid: string) => {
          try {
            const result = await arenaGet(`qualityprocesses/${mainProcess.guid}/steps/${stepInstanceGuid}/affected`);
            affectedResults[stepInstanceGuid] = result?.results || [];
          } catch (error) {
            affectedResults[stepInstanceGuid] = [];
          }
        })
      );
      
      return affectedResults;
    },
    enabled: !!mainProcess?.guid && stepInstanceGuids.length > 0 && !!arenaSessionId,
    staleTime: 5 * 60 * 1000,
  });

  // Build chart data in Google Charts format
  const chartData = useMemo(() => {
    if (!data?.length || !templateWithSteps?.steps?.length) return null;

    const rows: any[] = [];
    
    // Add root node
    rows.push([
      { v: mainProcess.guid, f: mainProcess.number || mainProcess.name || 'Quality Process' },
      '',
      'Main Process'
    ]);

    // Add process steps
    templateWithSteps.steps.forEach((step: any, index: number) => {
      rows.push([
        { v: step.guid, f: step.name },
        mainProcess.guid,
        'Process Step'
      ]);

      // Find corresponding step instance
      const stepInstance = stepInstances.find((instance: any) => 
        instance.template?.name === step.name || instance.name === step.name
      );
      
      const stepInstanceGuid = stepInstance?.guid;
      const affectedItems = stepInstanceGuid ? (allAffectedItems?.[stepInstanceGuid] || []) : [];
      
      // Add affected items for this step
      affectedItems.forEach((affected: any, affectedIndex: number) => {
        // Format the affected item name with number, name
        let affectedName = `${affected.number || 'Unknown'}, ${affected.name || ''}`.trim();
        if (affectedName.endsWith(',')) {
          affectedName = affectedName.slice(0, -1);
        }
        
        rows.push([
          { v: `${step.guid}-affected-${affectedIndex}`, f: affectedName },
          step.guid,
          'Affected Item'
        ]);
      });
    });

    return rows;
  }, [data, templateWithSteps, mainProcess, stepInstances, allAffectedItems]);

  // Initialize Google Charts when data is ready
  useEffect(() => {
    if (!chartData || !chartRef.current) return;

    // Load Google Charts
    const loadGoogleCharts = () => {
      if ((window as any).google && (window as any).google.charts) {
        drawChart();
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://www.gstatic.com/charts/loader.js';
      script.onload = () => {
        const google = (window as any).google;
        google.charts.load('current', { packages: ['orgchart'] });
        google.charts.setOnLoadCallback(drawChart);
      };
      document.head.appendChild(script);
    };

    const drawChart = () => {
      const google = (window as any).google;
      const data = new google.visualization.DataTable();
      data.addColumn('string', 'Name');
      data.addColumn('string', 'Manager');
      data.addColumn('string', 'ToolTip');

      data.addRows(chartData);

      const options = {
        allowHtml: true,
        allowCollapse: false,
        nodeClass: 'quality-node',
        selectedNodeClass: 'quality-node-selected',
        size: 'large'
      };

      const chart = new google.visualization.OrgChart(chartRef.current);
      
      // Add click handler
      google.visualization.events.addListener(chart, 'select', () => {
        const selection = chart.getSelection();
        if (selection.length > 0) {
          const selectedRow = selection[0].row;
          const selectedId = data.getValue(selectedRow, 0);
          
          // Find corresponding data
          let selectedData;
          if (typeof selectedId === 'object' && selectedId.v === mainProcess.guid) {
            selectedData = mainProcess;
          } else if (typeof selectedId === 'object' && selectedId.v.includes('-affected-')) {
            // This is an affected item - would need to look up the actual item data
            selectedData = { guid: selectedId.v, name: selectedId.f };
          } else {
            // This is a process step
            selectedData = templateWithSteps?.steps.find((s: any) => s.guid === (typeof selectedId === 'object' ? selectedId.v : selectedId));
          }
          
          if (onItemSelect && selectedData) {
            onItemSelect(selectedData);
          }
        }
      });

      chart.draw(data, options);

      // Apply styles after chart renders to override Google's defaults
      setTimeout(() => {
        // Add custom CSS for dark pill styling
        const style = document.createElement('style');
        style.id = 'google-charts-quality-style';
        style.textContent = `
          div[style*="google-visualization-orgchart"] * {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
          }
          
          div[style*="google-visualization-orgchart"] table {
            background: #0f172a !important;
          }
          
          div[style*="google-visualization-orgchart"] div[style*="color"] {
            background: #1f2937 !important;
            border: 2px solid #374151 !important;
            border-radius: 25px !important;
            color: white !important;
            padding: 12px 20px !important;
            font-size: 14px !important;
            font-weight: 600 !important;
            min-width: 200px !important;
            max-width: 300px !important;
            cursor: pointer !important;
            transition: all 0.2s ease !important;
            position: relative !important;
            box-shadow: 0 4px 12px rgba(0,0,0,0.5) !important;
            text-align: center !important;
            display: block !important;
            opacity: 1 !important;
            visibility: visible !important;
            height: auto !important;
            line-height: 1.4 !important;
          }
          
          div[style*="google-visualization-orgchart"] div[style*="color"]:before {
            content: "✓" !important;
            display: inline-block !important;
            width: 20px !important;
            height: 20px !important;
            background: #10b981 !important;
            color: white !important;
            border-radius: 50% !important;
            text-align: center !important;
            line-height: 20px !important;
            font-size: 14px !important;
            font-weight: bold !important;
            margin-right: 10px !important;
            vertical-align: middle !important;
          }
          
          div[style*="google-visualization-orgchart"] div[style*="color"]:hover {
            background: #374151 !important;
            border: 2px solid #4b5563 !important;
            transform: translateY(-3px) !important;
            box-shadow: 0 6px 20px rgba(0,0,0,0.6) !important;
          }
        `;
        
        // Remove existing style if present
        const existingStyle = document.getElementById('google-charts-quality-style');
        if (existingStyle) {
          existingStyle.remove();
        }
        
        document.head.appendChild(style);

        // Also directly apply styles to existing nodes
        const nodes = chartRef.current?.querySelectorAll('div[style*="color"]');
        nodes?.forEach((node: any) => {
          node.style.cssText += `
            background: #1f2937 !important;
            border: 2px solid #374151 !important;
            border-radius: 25px !important;
            color: white !important;
            padding: 12px 20px !important;
            font-size: 14px !important;
            font-weight: 600 !important;
            min-width: 200px !important;
            box-shadow: 0 4px 12px rgba(0,0,0,0.5) !important;
            text-align: center !important;
            display: block !important;
            opacity: 1 !important;
            visibility: visible !important;
            height: auto !important;
          `;
        });
      }, 100);
    };

    loadGoogleCharts();

    // Cleanup function
    return () => {
      const existingStyle = document.getElementById('google-charts-quality-style');
      if (existingStyle) {
        existingStyle.remove();
      }
    };
  }, [chartData, mainProcess, templateWithSteps, onItemSelect]);

  if (!data || !data.length) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500 bg-slate-900">
        <div className="text-center">
          <GitBranch className="mx-auto mb-2 text-4xl" />
          <p>No quality process data available</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full bg-slate-900">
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