import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { 
  FaDatabase, 
  FaFileAlt, 
  FaExchangeAlt, 
  FaChartBar, 
  FaCog,
  FaGlobe,
  FaFolder,
  FaBoxes,
  FaCalendarAlt
} from 'react-icons/fa';
import { 
  MdInventory, 
  MdSettings, 
  MdDescription,
  MdOutlineChangeCircle,
  MdVerifiedUser
} from 'react-icons/md';
import { useArena } from '@/contexts/arena-context';
import { cn } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';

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

const getIconWithColor = (iconName: string) => {
  const iconMap: Record<string, { icon: React.ComponentType<{ className?: string }>, color: string, bgColor: string }> = {
    'FcGenealogy': { icon: MdInventory, color: 'text-blue-600', bgColor: 'bg-blue-100' },
    'FcDocument': { icon: FaFileAlt, color: 'text-green-600', bgColor: 'bg-green-100' },
    'FcBiohazard': { icon: MdOutlineChangeCircle, color: 'text-orange-600', bgColor: 'bg-orange-100' },
    'FcProcess': { icon: MdVerifiedUser, color: 'text-purple-600', bgColor: 'bg-purple-100' },
    'FcBarChart': { icon: FaChartBar, color: 'text-indigo-600', bgColor: 'bg-indigo-100' },
    'FcGlobe': { icon: FaGlobe, color: 'text-teal-600', bgColor: 'bg-teal-100' },
    'FcFolder': { icon: FaFolder, color: 'text-yellow-600', bgColor: 'bg-yellow-100' },
    'FcCalendar': { icon: FaCalendarAlt, color: 'text-blue-600', bgColor: 'bg-blue-100' },
  };
  
  return iconMap[iconName] || { icon: FaFileAlt, color: 'text-gray-600', bgColor: 'bg-gray-100' };
};

export function SideNav() {
  const [menuItems, setMenuItems] = useState<ArenaWorld[]>([]);
  const [openItems, setOpenItems] = useState<Record<string, boolean>>({});
  const [dynamicTemplates, setDynamicTemplates] = useState<ArenaWorld[]>([]);
  
  const {
    setShowListNav,
    setShowSideNav,
    setShowMainBody,
    setSelectedItemWorld,
    setExternalURL,
    arenaGet
  } = useArena();

  // Fetch quality process templates for dynamic menu
  const { data: templatesData } = useQuery({
    queryKey: ['/api/arena/templates'],
    queryFn: () => arenaGet('settings/qualityprocesses/templates'),
    staleTime: 10 * 60 * 1000, // 10 minutes
  });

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

  // Update menu items when templates are loaded
  useEffect(() => {
    if (templatesData?.results && menuItems.length > 0) {
      const templates = templatesData.results.map((template: any, index: number) => ({
        id: `template_${template.guid}`,
        parentId: '6',
        label: template.name,
        icon: 'FcCalendar',
        selectedPage: 'calendar',
        templateGuid: template.guid,
        outputPage: 'CalendarOutput'
      }));
      
      // Add templates to dynamic templates
      setDynamicTemplates(templates);
    }
  }, [templatesData, menuItems]);

  const handleItemClick = (item: ArenaWorld) => {
    setSelectedItemWorld(item);

    // Handle collapsible items
    if (item.children || item.id === '6') {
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
        setShowListNav(false);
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

  // Get all child items (static + dynamic templates)
  const getAllChildren = (parentId: string) => {
    const staticChildren = menuItems.filter(item => item.parentId === parentId);
    if (parentId === '6') {
      return [...staticChildren, ...dynamicTemplates];
    }
    return staticChildren;
  };

  const renderMenuItem = (item: ArenaWorld, level = 0) => {
    // Safety check for required fields
    if (!item || !item.label || !item.id) {
      console.warn('Invalid menu item:', item);
      return null;
    }
    
    const { icon: IconComponent, color: iconColor, bgColor } = getIconWithColor(item.icon);
    const isOpen = openItems[item.id];
    const allChildren = getAllChildren(item.id);
    const hasChildren = (item.children && item.children.length > 0) || allChildren.length > 0;

    return (
      <div key={item.id} className={cn("mb-1", level > 0 && "ml-4")}>
        {hasChildren ? (
          <Collapsible open={isOpen} onOpenChange={(open) => setOpenItems(prev => ({ ...prev, [item.id]: open }))}>
            <CollapsibleTrigger asChild>
              <Button
                variant="ghost"
                className="w-full justify-start h-11 px-3 nav-item-blue hover:bg-blue-50"
                onClick={() => handleItemClick(item)}
                data-testid={`button-nav-${item.label?.toLowerCase().replace(/\s+/g, '-') || 'unknown'}`}
              >
                <div className="flex items-center w-full gap-3">
                  <div className={`h-8 w-8 rounded-lg ${bgColor} flex items-center justify-center flex-shrink-0`}>
                    <IconComponent className={`h-4 w-4 ${iconColor}`} />
                  </div>
                  <span className="flex-1 text-left font-medium text-blue-700">{item.label}</span>
                  {isOpen ? (
                    <ChevronDown className="h-4 w-4 flex-shrink-0 text-blue-500" />
                  ) : (
                    <ChevronRight className="h-4 w-4 flex-shrink-0 text-blue-500" />
                  )}
                </div>
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-1">
              {allChildren.map(child => renderMenuItem(child, level + 1))}
            </CollapsibleContent>
          </Collapsible>
        ) : (
          <Button
            variant="ghost"
            className="w-full justify-start h-11 px-3 nav-item-blue hover:bg-blue-50"
            onClick={() => handleItemClick(item)}
            data-testid={`button-nav-${item.label?.toLowerCase().replace(/\s+/g, '-') || 'unknown'}`}
          >
            <div className="flex items-center w-full gap-3">
              <div className={`h-8 w-8 rounded-lg ${bgColor} flex items-center justify-center flex-shrink-0`}>
                <IconComponent className={`h-4 w-4 ${iconColor}`} />
              </div>
              <span className="flex-1 text-left font-medium text-blue-700">{item.label}</span>
            </div>
          </Button>
        )}
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="p-4 border-b flex-shrink-0 bg-gradient-to-r from-blue-50 to-indigo-50">
        <h2 className="text-lg font-bold text-blue-800">Navigation</h2>
        <p className="text-xs text-blue-600 mt-1">Product Lifecycle Management</p>
      </div>
      
      <div className="flex-1 overflow-hidden">
        <ScrollArea className="h-full">
          <div className="p-4 space-y-2">
            {menuItems.filter(item => !item.parentId).map(item => renderMenuItem(item))}
          </div>
        </ScrollArea>
      </div>
    </div>
  );
}