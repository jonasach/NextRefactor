import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { 
  FileText, 
  Database, 
  GitBranch, 
  BarChart3, 
  Globe,
  Folder,
  Settings
} from 'lucide-react';
import { useArena } from '@/contexts/arena-context';
import { cn } from '@/lib/utils';

interface ArenaWorld {
  id: string;
  parentId?: string | null;
  label: string;
  icon: string;
  selectedPage?: string;
  arenaEndPoint?: string;
  arenaSearchEndPoint?: string;
  arenaListName?: string;
  arenaListNumber?: string;
  outputPage?: string;
  externalURL?: string;
  children?: ArenaWorld[];
}

const getIcon = (iconName: string) => {
  const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
    'FcGenealogy': Database,
    'FcDocument': FileText,
    'FcBiohazard': GitBranch,
    'FcProcess': Settings,
    'FcBarChart': BarChart3,
    'FcGlobe': Globe,
    'FcFolder': Folder,
  };
  
  return iconMap[iconName] || FileText;
};

export function SideNav() {
  const [menuItems, setMenuItems] = useState<ArenaWorld[]>([]);
  const [openItems, setOpenItems] = useState<Record<string, boolean>>({});
  
  const {
    setShowListNav,
    setShowSideNav,
    setShowMainBody,
    setSelectedItemWorld,
    setExternalURL
  } = useArena();

  // Load Arena worlds configuration
  useEffect(() => {
    const loadArenaWorlds = async () => {
      try {
        const response = await fetch('/arenaworlds.json');
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        console.log('Loaded Arena worlds:', data);
        
        // Ensure data is an array and has the expected structure
        if (Array.isArray(data)) {
          setMenuItems(data);
        } else {
          console.error('Arena worlds data is not an array:', data);
          setMenuItems([]);
        }
      } catch (error) {
        console.error('Failed to load Arena worlds configuration:', error);
        setMenuItems([]);
      }
    };

    loadArenaWorlds();
  }, []);

  const handleItemClick = (item: ArenaWorld) => {
    setSelectedItemWorld(item);

    // Handle collapsible items
    if (item.children) {
      setOpenItems(prev => ({
        ...prev,
        [item.id]: !prev[item.id]
      }));
      return;
    }
    
    setExternalURL(item.externalURL || null);

    // Handle different output modes
    switch (item.outputPage) {
      case 'FormOutput':
        setShowSideNav(true);
        setShowListNav(true);
        setShowMainBody(true);
        break;

      case 'FormOutputDefault':
        setShowSideNav(true);
        setShowListNav(true);
        setShowMainBody(true);
        break;

      case 'FileOutput':
        setShowSideNav(true);
        setShowListNav(true);
        setShowMainBody(true);
        break;

      case 'UrlOutput':
        setShowSideNav(true);
        setShowListNav(true);
        setShowMainBody(true);
        break;

      case 'CalendarOutput':
        setShowSideNav(true);
        setShowListNav(true);
        setShowMainBody(true);
        break;

      case 'RawOutput':
        setShowSideNav(true);
        setShowListNav(true);
        setShowMainBody(false);
        break;

      default:
        setShowSideNav(true);
        setShowListNav(true);
        setShowMainBody(true);
    }
  };

  const renderMenuItem = (item: ArenaWorld, level = 0) => {
    // Safety check for required fields
    if (!item || !item.label || !item.id) {
      console.warn('Invalid menu item:', item);
      return null;
    }
    
    const IconComponent = getIcon(item.icon);
    const isOpen = openItems[item.id];
    const hasChildren = item.children && item.children.length > 0;

    return (
      <div key={item.id} className={cn("mb-1", level > 0 && "ml-4")}>
        {hasChildren ? (
          <Collapsible open={isOpen} onOpenChange={(open) => setOpenItems(prev => ({ ...prev, [item.id]: open }))}>
            <CollapsibleTrigger asChild>
              <Button
                variant="ghost"
                className="w-full justify-start h-9 px-3"
                onClick={() => handleItemClick(item)}
                data-testid={`button-nav-${item.label?.toLowerCase().replace(/\s+/g, '-') || 'unknown'}`}
              >
                <div className="flex items-center w-full">
                  <IconComponent className="h-4 w-4 mr-3 flex-shrink-0" />
                  <span className="flex-1 text-left">{item.label}</span>
                  {isOpen ? (
                    <ChevronDown className="h-4 w-4 flex-shrink-0" />
                  ) : (
                    <ChevronRight className="h-4 w-4 flex-shrink-0" />
                  )}
                </div>
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-1">
              {item.children?.map(child => renderMenuItem(child, level + 1))}
            </CollapsibleContent>
          </Collapsible>
        ) : (
          <Button
            variant="ghost"
            className="w-full justify-start h-9 px-3"
            onClick={() => handleItemClick(item)}
            data-testid={`button-nav-${item.label?.toLowerCase().replace(/\s+/g, '-') || 'unknown'}`}
          >
            <IconComponent className="h-4 w-4 mr-3 flex-shrink-0" />
            <span className="flex-1 text-left">{item.label}</span>
          </Button>
        )}
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="p-4 border-b flex-shrink-0">
        <h2 className="text-lg font-semibold">Arena PLM</h2>
      </div>
      
      <div className="flex-1 overflow-hidden">
        <ScrollArea className="h-full">
          <ScrollBar className="w-3 bg-muted hover:bg-muted-foreground/20" />
          <div className="p-4 space-y-1">
            {menuItems.map(item => renderMenuItem(item))}
          </div>
        </ScrollArea>
      </div>
    </div>
  );
}