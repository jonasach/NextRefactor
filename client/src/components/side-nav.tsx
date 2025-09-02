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
  FaChartLine,
  FaCog,
  FaGlobe,
  FaFolder,
  FaBoxes,
  FaCalendarAlt,
  FaCogs
} from 'react-icons/fa';
import { 
  MdInventory, 
  MdSettings, 
  MdDescription,
  MdOutlineChangeCircle,
  MdVerifiedUser,
  MdMemory,
  MdSync,
  MdList,
  MdAccountTree,
  MdViewList,
  MdBusiness
} from 'react-icons/md';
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

const getIconWithColor = (iconName: string) => {
  const iconMap: Record<string, { icon: React.ComponentType<{ className?: string }>, color: string, bgColor: string }> = {
    'FcGenealogy': { icon: MdInventory, color: 'text-blue-600 dark:text-blue-400', bgColor: 'bg-blue-100 dark:bg-blue-900/30' },
    'FcDocument': { icon: FaFileAlt, color: 'text-green-600 dark:text-green-400', bgColor: 'bg-green-100 dark:bg-green-900/30' },
    'FcBiohazard': { icon: MdOutlineChangeCircle, color: 'text-orange-600 dark:text-orange-400', bgColor: 'bg-orange-100 dark:bg-orange-900/30' },
    'FcProcess': { icon: MdVerifiedUser, color: 'text-purple-600 dark:text-purple-400', bgColor: 'bg-purple-100 dark:bg-purple-900/30' },
    'FcBarChart': { icon: FaChartBar, color: 'text-indigo-600 dark:text-indigo-400', bgColor: 'bg-indigo-100 dark:bg-indigo-900/30' },
    'FcGlobe': { icon: FaGlobe, color: 'text-teal-600 dark:text-teal-400', bgColor: 'bg-teal-100 dark:bg-teal-900/30' },
    'FcFolder': { icon: FaFolder, color: 'text-yellow-600 dark:text-yellow-400', bgColor: 'bg-yellow-100 dark:bg-yellow-900/30' },
    'FcCalendar': { icon: FaCalendarAlt, color: 'text-blue-600 dark:text-blue-400', bgColor: 'bg-blue-100 dark:bg-blue-900/30' },
    // New colorful icons
    'FcElectronics': { icon: MdMemory, color: 'text-blue-600 dark:text-blue-400', bgColor: 'bg-blue-100 dark:bg-blue-900/30' },
    'FcSynchronize': { icon: MdSync, color: 'text-green-600 dark:text-green-400', bgColor: 'bg-green-100 dark:bg-green-900/30' },
    'FcApproval': { icon: MdVerifiedUser, color: 'text-green-600 dark:text-green-400', bgColor: 'bg-green-100 dark:bg-green-900/30' },
    'FcLineChart': { icon: FaChartLine, color: 'text-purple-600', bgColor: 'bg-purple-100' },
    'FcPlanner': { icon: FaCalendarAlt, color: 'text-blue-600 dark:text-blue-400', bgColor: 'bg-blue-100 dark:bg-blue-900/30' },
    'FcSettings': { icon: MdSettings, color: 'text-gray-600 dark:text-gray-400', bgColor: 'bg-gray-100 dark:bg-gray-800' },
    'FcTemplate': { icon: MdDescription, color: 'text-orange-600 dark:text-orange-400', bgColor: 'bg-orange-100 dark:bg-orange-900/30' },
    'FcList': { icon: MdList, color: 'text-indigo-600', bgColor: 'bg-indigo-100' },
    'FcWorkflow': { icon: MdAccountTree, color: 'text-teal-600', bgColor: 'bg-teal-100' },
    'FcViewDetails': { icon: MdViewList, color: 'text-cyan-600', bgColor: 'bg-cyan-100' },
    'FcBusinessman': { icon: MdBusiness, color: 'text-green-600', bgColor: 'bg-green-100' },
    'FcOrgUnit': { icon: FaCogs, color: 'text-blue-600 dark:text-blue-400', bgColor: 'bg-blue-100 dark:bg-blue-900/30' },
    'FcSurvey': { icon: MdDescription, color: 'text-orange-600', bgColor: 'bg-orange-100' },
    'FcFlashOn': { icon: FaChartLine, color: 'text-yellow-600 dark:text-yellow-400', bgColor: 'bg-yellow-100 dark:bg-yellow-900/30' },
  };
  
  return iconMap[iconName] || { icon: FaFileAlt, color: 'text-gray-600 dark:text-gray-400', bgColor: 'bg-gray-100 dark:bg-gray-800' };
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
        const response = await fetch(`/arenaworlds.json?v=${Date.now()}`);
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
    console.log('SideNav: Clicked item:', item);
    
    // Special handling for Equipment - directly navigate to equipment items
    if (item.id === '7' && item.label === 'Equipment') {
      const equipmentItem = {
        ...item,
        arenaEndPoint: 'equipment-category',
        selectedGUID: '4M6PUHJ75AT3M5HMZYH7'
      };
      console.log('SideNav: Using equipment category navigation:', equipmentItem);
      setSelectedItemWorld(equipmentItem);
    }
    // Special handling for Event Calendar - force correct endpoint
    else if (item.id === '8') {
      const correctedItem = {
        ...item,
        label: 'Event Calendar',
        arenaEndPoint: 'settings/qualityprocesses/templates',
        arenaListName: 'name',
        arenaListNumber: 'shortName'
      };
      console.log('SideNav: Using corrected item for Event Calendar:', correctedItem);
      setSelectedItemWorld(correctedItem);
    } else {
      setSelectedItemWorld(item);
    }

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
        setShowListNav(true);  // Show second nav for Event Calendar templates
        setShowMainBody(true);
        break;

      case 'RawOutput':
        setShowSideNav(true);
        setShowListNav(true);
        setShowMainBody(false);
        break;

      case 'TypeFieldFix':
        setShowSideNav(true);
        setShowListNav(false);  // No secondary nav needed for utility
        setShowMainBody(true);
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
    
    const { icon: IconComponent, color: iconColor, bgColor } = getIconWithColor(item.icon);
    const isOpen = openItems[item.id];
    const hasChildren = item.children && item.children.length > 0;

    return (
      <div key={item.id} className={cn("mb-1", level > 0 && "ml-4")}>
        {hasChildren ? (
          <Collapsible open={isOpen} onOpenChange={(open) => setOpenItems(prev => ({ ...prev, [item.id]: open }))}>
            <CollapsibleTrigger asChild>
              <Button
                variant="ghost"
                className="w-full justify-start h-11 px-3 nav-item-blue hover:bg-blue-50 dark:hover:bg-blue-950"
                onClick={() => handleItemClick(item)}
                data-testid={`button-nav-${item.label?.toLowerCase().replace(/\s+/g, '-') || 'unknown'}`}
              >
                <div className="flex items-center w-full gap-3">
                  <div className={`h-8 w-8 rounded-lg ${bgColor} flex items-center justify-center flex-shrink-0`}>
                    <IconComponent className={`h-4 w-4 ${iconColor}`} />
                  </div>
                  <span className="flex-1 text-left font-medium text-blue-700 dark:text-blue-300">{item.label}</span>
                  {isOpen ? (
                    <ChevronDown className="h-4 w-4 flex-shrink-0 text-blue-500 dark:text-blue-400" />
                  ) : (
                    <ChevronRight className="h-4 w-4 flex-shrink-0 text-blue-500 dark:text-blue-400" />
                  )}
                </div>
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-1">
              {item.children?.map(childId => {
                const child = menuItems.find(menuItem => menuItem.id === String(childId));
                return child ? renderMenuItem(child, level + 1) : null;
              })}
            </CollapsibleContent>
          </Collapsible>
        ) : (
          <Button
            variant="ghost"
            className="w-full justify-start h-11 px-3 nav-item-blue hover:bg-blue-50 dark:hover:bg-blue-950"
            onClick={() => handleItemClick(item)}
            data-testid={`button-nav-${item.label?.toLowerCase().replace(/\s+/g, '-') || 'unknown'}`}
          >
            <div className="flex items-center w-full gap-3">
              <div className={`h-8 w-8 rounded-lg ${bgColor} flex items-center justify-center flex-shrink-0`}>
                <IconComponent className={`h-4 w-4 ${iconColor}`} />
              </div>
              <span className="flex-1 text-left font-medium text-blue-700 dark:text-blue-300">{item.label}</span>
            </div>
          </Button>
        )}
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col overflow-hidden dark:bg-gray-900">
      <div className="p-4 border-b flex-shrink-0 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-gray-800 dark:to-gray-900 dark:border-gray-700">
        <h2 className="text-lg font-bold text-blue-800 dark:text-blue-300">Navigation</h2>
        <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">Product Lifecycle Management</p>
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