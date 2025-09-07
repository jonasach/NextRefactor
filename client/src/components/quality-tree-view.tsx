import React, { useMemo, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { GitBranch } from 'lucide-react';
import { useArena } from '@/contexts/arena-context';

// Google Charts type declaration
declare global {
  interface Window {
    google: any;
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

  // Load Google Charts and draw chart
  useEffect(() => {
    if (!data?.length || !templateWithSteps?.steps?.length || !chartRef.current) return;

    const loadGoogleCharts = () => {
      if (window.google && window.google.visualization) {
        drawChart();
        return;
      }

      // Load Google Charts script
      const script = document.createElement('script');
      script.src = 'https://www.gstatic.com/charts/loader.js';
      script.onload = () => {
        window.google.charts.load('current', { packages: ['orgchart'] });
        window.google.charts.setOnLoadCallback(drawChart);
      };
      document.head.appendChild(script);
    };

    const drawChart = () => {
      const data = new window.google.visualization.DataTable();
      data.addColumn('string', 'Name');
      data.addColumn('string', 'Parent');
      data.addColumn('string', 'ToolTip');

      // Prepare chart data: parent process + child steps
      const chartData = [];
      
      // Root node - main process
      chartData.push([
        {
          v: mainProcess.guid,
          f: `<div style="
            background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); 
            color: white; 
            padding: 12px 16px; 
            border-radius: 12px; 
            font-weight: bold; 
            font-size: 16px;
            box-shadow: 0 4px 12px rgba(37, 99, 235, 0.3);
            border: 2px solid #3b82f6;
            min-width: 200px;
            text-align: center;
          ">
            🏭 ${mainProcess.number || 'Quality Process'}
            <div style="font-size: 12px; font-weight: normal; opacity: 0.9; margin-top: 4px;">
              Main Process
            </div>
          </div>`
        },
        '',
        `Quality Process: ${mainProcess.name || mainProcess.number}`
      ]);

      // Child nodes - process steps with different colors based on type
      templateWithSteps.steps.forEach((step: any, index: number) => {
        const colors = [
          { bg: 'linear-gradient(135deg, #059669 0%, #047857 100%)', border: '#10b981' }, // Green
          { bg: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)', border: '#ef4444' }, // Red  
          { bg: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)', border: '#8b5cf6' }, // Purple
          { bg: 'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)', border: '#f97316' }, // Orange
          { bg: 'linear-gradient(135deg, #0891b2 0%, #0e7490 100%)', border: '#06b6d4' }, // Cyan
          { bg: 'linear-gradient(135deg, #4338ca 0%, #3730a3 100%)', border: '#6366f1' }  // Indigo
        ];
        const color = colors[index % colors.length];
        
        chartData.push([
          {
            v: step.guid,
            f: `<div style="
              background: ${color.bg}; 
              color: white; 
              padding: 10px 14px; 
              border-radius: 8px; 
              font-weight: 600; 
              font-size: 14px;
              box-shadow: 0 3px 8px rgba(0,0,0,0.2);
              border: 2px solid ${color.border};
              min-width: 180px;
              text-align: center;
            ">
              🔧 ${step.name}
            </div>`
          },
          mainProcess.guid,
          `Process Step: ${step.name}`
        ]);
      });

      data.addRows(chartData);

      // Chart options
      const options = {
        allowHtml: true,
        allowCollapse: true,
        backgroundColor: '#0f172a',
        nodeClass: 'org-chart-node',
        selectedNodeClass: 'org-chart-selected',
        size: 'large'
      };

      // Draw chart
      const chart = new window.google.visualization.OrgChart(chartRef.current);
      
      // Add click handler for nodes
      window.google.visualization.events.addListener(chart, 'select', () => {
        const selection = chart.getSelection();
        if (selection.length > 0) {
          const selectedRow = selection[0].row;
          const nodeId = data.getValue(selectedRow, 0);
          
          // Find the corresponding data object
          let selectedData;
          if (nodeId === mainProcess.guid) {
            selectedData = mainProcess;
          } else {
            selectedData = templateWithSteps.steps.find((s: any) => s.guid === nodeId);
          }
          
          if (onItemSelect && selectedData) {
            onItemSelect(selectedData);
          }
        }
      });

      chart.draw(data, options);
    };

    loadGoogleCharts();
  }, [data, templateWithSteps, mainProcess, onItemSelect]);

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

  // Add CSS styles for Google Charts
  useEffect(() => {
    const style = document.createElement('style');
    style.textContent = `
      .google-visualization-orgchart-table {
        background: transparent !important;
      }
      .google-visualization-orgchart-node {
        border: none !important;
        background: transparent !important;
      }
      .google-visualization-orgchart-node-medium {
        border: none !important;
      }
      .google-visualization-orgchart-connectors {
        stroke: #6b7280 !important;
        stroke-width: 2px !important;
      }
    `;
    document.head.appendChild(style);
    
    return () => {
      document.head.removeChild(style);
    };
  }, []);

  return (
    <div className="w-full h-full bg-gray-950 p-4">
      <div 
        ref={chartRef} 
        className="w-full h-full"
        style={{ 
          minHeight: '400px',
          background: '#0f172a'
        }}
      />
    </div>
  );
}