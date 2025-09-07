import React from 'react';
import { useArena } from '@/contexts/arena-context';
import { TableOutput } from './table-output';
import { FilesTableOutput } from './files-table-output';
import { ChangesTableOutput } from './changes-table-output';
import { QualityTableOutput } from './quality-table-output';

export function TableOutputRouter() {
  const { selectedItemWorld } = useArena();

  if (!selectedItemWorld) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <p className="text-muted-foreground">No world selected</p>
        </div>
      </div>
    );
  }

  // Route to world-specific components based on the world label
  switch (selectedItemWorld.label) {
    case 'Item':
    case 'Equipment':
      // Items and Equipment use the original TableOutput (completely unchanged)
      return <TableOutput />;
    
    case 'Files':
      // Files uses its own copy (we can customize this later)
      return <FilesTableOutput />;
    
    case 'Changes':
      // Changes uses its own copy (we can customize this later)
      return <ChangesTableOutput />;
    
    case 'Quality':
      // Quality uses its own copy (we can customize this later)
      return <QualityTableOutput />;
    
    case 'Request':
    default:
      // Other worlds use the original TableOutput as fallback
      return <TableOutput />;
  }
}