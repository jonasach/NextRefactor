import React from 'react';
import { useArena } from '@/contexts/arena-context';
import { ItemsTableOutput } from './items-table-output';
import { FilesTableOutput } from './files-table-output';
import { TableOutput as LegacyTableOutput } from './table-output'; // Keep legacy as fallback

export function TableOutputRouter() {
  const { selectedItemWorld } = useArena();

  if (!selectedItemWorld) {
    return <div className="h-full flex items-center justify-center">
      <div className="text-center">
        <p className="text-muted-foreground">No world selected</p>
      </div>
    </div>;
  }

  // Route to world-specific components based on the world label or endpoint
  switch (selectedItemWorld.label) {
    case 'Item':
      return <ItemsTableOutput />;
    
    case 'Files':
      return <FilesTableOutput />;
    
    case 'Equipment':
      // Equipment is essentially items with equipment-specific filtering
      return <ItemsTableOutput />;
    
    // For now, these worlds will use the legacy TableOutput until they get their own components
    case 'Changes':
    case 'Quality': 
    case 'Request':
    default:
      console.log('TableOutputRouter: Using legacy TableOutput for world:', selectedItemWorld.label);
      return <LegacyTableOutput />;
  }
}