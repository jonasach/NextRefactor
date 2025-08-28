import React from 'react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Settings, Home, Mail, Search, Bell } from 'lucide-react';
import { FaHome, FaCog, FaEnvelope, FaBell, FaSearch, FaUser } from 'react-icons/fa';
import { MdDashboard, MdSettings } from 'react-icons/md';
import { useArena } from '@/contexts/arena-context';
import { useScreenSize } from '@/hooks/use-mobile';
import { ThemeToggle } from '@/components/theme-toggle';
import { cn } from '@/lib/utils';

export function TopNav() {
  const screenSize = useScreenSize();
  const { 
    showSettingsNav, 
    setShowSettingsNav, 
    setShowSideNav,
    setShowMainBody,
    setShowListNav,
    arenaSessionId,
  } = useArena();

  const handleHomeClick = () => {
    setShowSideNav(true);
    setShowListNav(false);
    setShowMainBody(false);
  };

  const handleLogout = () => {
    window.location.href = '/login';
  };

  return (
    <div className="outlook-ribbon dark:bg-gray-900 dark:border-gray-700">
      <div className={cn(
        "flex items-center gap-4",
        screenSize === 'mobile' ? "h-14 px-3" : "h-16 px-6"
      )}>
        {/* Arena PLM Brand */}
        <div className="flex items-center gap-3">
          <div className={cn(
            "rounded-lg bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center",
            screenSize === 'mobile' ? "h-8 w-8" : "h-10 w-10"
          )}>
            <MdDashboard className={cn(
              "text-white",
              screenSize === 'mobile' ? "h-4 w-4" : "h-6 w-6"
            )} />
          </div>
          <div className="flex flex-col">
            <span className={cn(
              "font-bold text-gray-800 dark:text-gray-200 leading-none",
              screenSize === 'mobile' ? "text-base" : "text-lg"
            )}>Arena PLM</span>
            {screenSize !== 'mobile' && (
              <span className="text-xs text-blue-600 dark:text-blue-400 leading-none">Product Lifecycle Management</span>
            )}
          </div>
        </div>

        {/* Ribbon Actions */}
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleHomeClick}
            className={cn(
              "flex-col gap-1 nav-item-blue hover:bg-blue-50 dark:hover:bg-blue-950 touch-manipulation",
              screenSize === 'mobile' ? "h-10 px-2 text-xs" : "h-12 px-4 text-xs"
            )}
            data-testid="button-home"
          >
            <FaHome className={cn(
              "text-blue-600 dark:text-blue-400",
              screenSize === 'mobile' ? "h-4 w-4" : "h-5 w-5"
            )} />
            {screenSize !== 'mobile' && (
              <span className="text-blue-700 dark:text-blue-300 font-medium">Home</span>
            )}
          </Button>
          
          {screenSize !== 'mobile' && (
            <>
              <Button
                variant="ghost"
                size="sm"
                className="h-12 px-4 flex-col gap-1 text-xs nav-item-blue hover:bg-blue-50 dark:hover:bg-blue-950 touch-manipulation"
              >
                <FaSearch className="h-5 w-5 text-green-600 dark:text-green-400" />
                <span className="text-blue-700 dark:text-blue-300 font-medium">Search</span>
              </Button>
              
              <Button
                variant="ghost"
                size="sm"
                className="h-12 px-4 flex-col gap-1 text-xs nav-item-blue hover:bg-blue-50 dark:hover:bg-blue-950 touch-manipulation"
              >
                <FaBell className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                <span className="text-blue-700 dark:text-blue-300 font-medium">Alerts</span>
              </Button>
            </>
          )}
        </div>

        {/* Arena Session ID Display */}
        {arenaSessionId && (
          <div className="flex items-center space-x-2 px-3 py-1.5 bg-blue-50 dark:bg-gray-800 border border-blue-200 dark:border-gray-600 rounded-lg">
            <span className="text-xs font-medium text-blue-700 dark:text-blue-300">Session:</span>
            <span className="text-xs font-mono font-semibold text-blue-800 dark:text-blue-200 bg-white dark:bg-gray-700 px-2 py-1 rounded border dark:border-gray-500">
              {arenaSessionId.slice(-8)}
            </span>
          </div>
        )}

        {/* Spacer */}
        <div className="flex-1" />

        {/* Settings Toggle */}
        <div className="flex items-center gap-2">
          <Button
            variant={showSettingsNav ? "default" : "ghost"}
            size="sm"
            onClick={() => setShowSettingsNav(!showSettingsNav)}
            className={`h-12 px-4 flex-col gap-1 text-xs ${showSettingsNav ? 'bg-blue-600 text-white' : 'nav-item-blue hover:bg-blue-50 dark:hover:bg-blue-950'}`}
            data-testid="button-settings"
          >
            <FaCog className={`h-5 w-5 ${showSettingsNav ? 'text-white' : 'text-purple-600 dark:text-purple-400'}`} />
            <span className={`font-medium ${showSettingsNav ? 'text-white' : 'text-blue-700 dark:text-blue-300'}`}>Settings</span>
          </Button>
        </div>

        {/* User Profile & Logout */}
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Avatar className="h-9 w-9 border-2 border-blue-200 dark:border-blue-700">
            <AvatarImage src="/assets/images/avatar/1.jpg" alt="User Avatar" />
            <AvatarFallback className="bg-blue-100 text-blue-700 font-semibold dark:bg-blue-900 dark:text-blue-300">
              <FaUser className="h-4 w-4" />
            </AvatarFallback>
          </Avatar>
          <Button
            variant="outline"
            size="sm"
            onClick={handleLogout}
            className="h-9 px-4 border-blue-300 text-blue-700 hover:bg-blue-50 hover:border-blue-400 dark:border-blue-600 dark:text-blue-300 dark:hover:bg-blue-950"
            data-testid="button-logout"
          >
            Logout
          </Button>
        </div>
      </div>
    </div>
  );
}