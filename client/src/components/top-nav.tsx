import React from 'react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Settings, Home } from 'lucide-react';
import { useArena } from '@/contexts/arena-context';

export function TopNav() {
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
    <div className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-14 items-center px-4">
        {/* Avatar */}
        <Avatar className="h-8 w-8 mr-4">
          <AvatarImage src="/assets/images/avatar/1.jpg" alt="User Avatar" />
          <AvatarFallback>JE</AvatarFallback>
        </Avatar>

        {/* Home Button (on mobile) */}
        <Button
          variant="outline"
          size="sm"
          onClick={handleHomeClick}
          className="mr-4 md:hidden"
          data-testid="button-home"
        >
          <Home className="h-4 w-4 mr-2" />
          Home
        </Button>

        {/* Arena Session ID Display */}
        {arenaSessionId && (
          <div className="flex items-center space-x-2 px-3 py-1 bg-muted rounded-md">
            <span className="text-xs font-mono text-muted-foreground">Session:</span>
            <span className="text-xs font-mono text-primary">
              {arenaSessionId.slice(-8)}
            </span>
          </div>
        )}

        {/* Spacer */}
        <div className="flex-1" />

        {/* Settings Toggle */}
        <div className="flex items-center space-x-2">
          <Switch
            id="settings-mode"
            checked={showSettingsNav}
            onCheckedChange={setShowSettingsNav}
            data-testid="switch-settings"
          />
          <Label htmlFor="settings-mode" className="flex items-center space-x-1 cursor-pointer">
            <Settings className="h-4 w-4" />
            <span className="hidden md:inline">Settings</span>
          </Label>
        </div>

        {/* Logout Button */}
        <Button
          variant="ghost"
          size="sm"
          onClick={handleLogout}
          className="ml-4"
          data-testid="button-logout"
        >
          Logout
        </Button>
      </div>
    </div>
  );
}