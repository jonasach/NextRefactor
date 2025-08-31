import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { 
  Box, 
  Menu, 
  Search, 
  Plus, 
  RefreshCw, 
  Download, 
  ChevronDown,
  LogOut,
  User as UserIcon
} from "lucide-react";
import type { User } from "@shared/schema";

interface HeaderProps {
  user: User;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onSidebarToggle: () => void;
  onLogout: () => void;
}

export default function Header({ 
  user, 
  searchQuery, 
  onSearchChange, 
  onSidebarToggle, 
  onLogout 
}: HeaderProps) {
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  return (
    <header className="bg-ms-surface border-b border-ms-border px-4 py-2 flex items-center justify-between shadow-sm">
      <div className="flex items-center space-x-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={onSidebarToggle}
          className="lg:hidden p-2 hover:bg-gray-100"
          data-testid="button-sidebar-toggle"
        >
          <Menu className="h-4 w-4 text-ms-text" />
        </Button>
        
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 bg-ms-blue rounded-md flex items-center justify-center">
            <Box className="h-4 w-4 text-white" />
          </div>
          <h1 className="text-lg font-semibold text-ms-text">ARena PLM</h1>
        </div>
      </div>
      
      <div className="flex items-center space-x-3">
        <div className="hidden md:flex items-center bg-gray-50 dark:bg-gray-800 rounded-md px-3 py-1.5 w-80">
          <Search className="h-4 w-4 text-gray-400 dark:text-gray-500 mr-2" />
          <Input
            type="text"
            placeholder="Search objects..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="bg-transparent border-none outline-none flex-1 text-sm placeholder:text-gray-400 dark:placeholder:text-gray-500 dark:text-gray-200"
            data-testid="input-search"
          />
        </div>
        
        <div className="flex items-center space-x-1">
          <Button
            variant="ghost"
            size="sm"
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700"
            title="New Object"
            data-testid="button-new"
          >
            <Plus className="h-4 w-4 text-ms-text" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700"
            title="Refresh"
            data-testid="button-refresh"
          >
            <RefreshCw className="h-4 w-4 text-ms-text" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700"
            title="Export"
            data-testid="button-export"
          >
            <Download className="h-4 w-4 text-ms-text" />
          </Button>
        </div>
        
        <DropdownMenu open={userMenuOpen} onOpenChange={setUserMenuOpen}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="flex items-center space-x-2 p-2 hover:bg-gray-100"
              data-testid="button-user-menu"
            >
              <div className="w-8 h-8 bg-ms-blue rounded-full flex items-center justify-center">
                <span className="text-white text-sm font-medium">{user.initials}</span>
              </div>
              <span className="hidden md:block text-sm font-medium text-ms-text">{user.name}</span>
              <ChevronDown className="h-3 w-3 text-gray-400" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem disabled>
              <UserIcon className="mr-2 h-4 w-4" />
              <div className="flex flex-col">
                <span className="font-medium">{user.name}</span>
                <span className="text-xs text-gray-500">{user.email}</span>
              </div>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onLogout} data-testid="button-logout">
              <LogOut className="mr-2 h-4 w-4" />
              <span>Logout</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
