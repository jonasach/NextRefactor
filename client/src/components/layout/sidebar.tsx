import { Link } from "wouter";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  Home, 
  Box, 
  FolderOpen, 
  FileText, 
  Users, 
  BarChart3 
} from "lucide-react";

interface SidebarProps {
  isOpen: boolean;
  filters: {
    active: boolean;
    draft: boolean;
    archived: boolean;
  };
  onFiltersChange: (filters: any) => void;
  objectCounts: {
    active: number;
    draft: number;
    archived: number;
  };
}

export default function Sidebar({ isOpen, filters, onFiltersChange, objectCounts }: SidebarProps) {
  const navigationItems = [
    { href: "/", icon: Home, label: "Dashboard", active: true },
    { href: "/objects", icon: Box, label: "Objects", active: false },
    { href: "/projects", icon: FolderOpen, label: "Projects", active: false },
    { href: "/documents", icon: FileText, label: "Documents", active: false },
    { href: "/teams", icon: Users, label: "Teams", active: false },
    { href: "/reports", icon: BarChart3, label: "Reports", active: false },
  ];

  const handleFilterChange = (filterName: string, checked: boolean) => {
    onFiltersChange({
      ...filters,
      [filterName]: checked,
    });
  };

  if (!isOpen) {
    return null;
  }

  return (
    <aside className="w-60 bg-ms-surface border-r border-ms-border flex-shrink-0 transition-all duration-300" data-testid="sidebar-container">
      <div className="p-4">
        <nav className="space-y-1">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center space-x-3 px-3 py-2 rounded-md font-medium transition-colors ${
                  item.active
                    ? "bg-ms-blue text-white"
                    : "hover:bg-gray-100 dark:hover:bg-gray-700 text-ms-text"
                }`}
                data-testid={`nav-${item.label.toLowerCase()}`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        
        <div className="mt-8">
          <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">
            Filters
          </h3>
          <div className="space-y-2">
            <div className="space-y-1">
              <label className="flex items-center space-x-2 cursor-pointer">
                <Checkbox
                  checked={filters.active}
                  onCheckedChange={(checked) => handleFilterChange("active", !!checked)}
                  className="rounded border-gray-300 text-ms-blue focus:ring-ms-blue"
                  data-testid="filter-active"
                />
                <span className="text-sm text-ms-text">Active Objects</span>
                <span className="text-xs text-gray-400 dark:text-gray-500 ml-auto" data-testid="count-active">
                  {objectCounts.active}
                </span>
              </label>
              
              <label className="flex items-center space-x-2 cursor-pointer">
                <Checkbox
                  checked={filters.draft}
                  onCheckedChange={(checked) => handleFilterChange("draft", !!checked)}
                  className="rounded border-gray-300 text-ms-blue focus:ring-ms-blue"
                  data-testid="filter-draft"
                />
                <span className="text-sm text-ms-text">Draft Objects</span>
                <span className="text-xs text-gray-400 dark:text-gray-500 ml-auto" data-testid="count-draft">
                  {objectCounts.draft}
                </span>
              </label>
              
              <label className="flex items-center space-x-2 cursor-pointer">
                <Checkbox
                  checked={filters.archived}
                  onCheckedChange={(checked) => handleFilterChange("archived", !!checked)}
                  className="rounded border-gray-300 text-ms-blue focus:ring-ms-blue"
                  data-testid="filter-archived"
                />
                <span className="text-sm text-ms-text">Archived</span>
                <span className="text-xs text-gray-400 dark:text-gray-500 ml-auto" data-testid="count-archived">
                  {objectCounts.archived}
                </span>
              </label>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
