import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SideNav } from "@/components/side-nav";
import { ListNav } from "@/components/list-nav";
import { MainBody } from "@/components/main-body";
import { TopNav } from "@/components/top-nav";
import { useArena } from "@/contexts/arena-context";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { User } from "@shared/schema";

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const [user, setUser] = useState<User | null>(null);
  
  const { 
    showSideNav, 
    showListNav, 
    showMainBody, 
    arenaSessionId,
    setShowSideNav,
    setShowListNav
  } = useArena();

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (!storedUser) {
      setLocation("/arena-login");
      return;
    }
    setUser(JSON.parse(storedUser));
  }, [setLocation]);

  const handleLogout = () => {
    localStorage.removeItem("user");
    setLocation("/arena-login");
  };

  if (!user || !arenaSessionId) {
    return <div className="min-h-screen bg-background" />;
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Top Navigation */}
      <TopNav />
      
      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Side Navigation - Arena Navigation Menu */}
        <div className={cn(
          "relative transition-all duration-300 ease-in-out border-r bg-card",
          showSideNav ? "w-64" : "w-12"
        )}>
          {showSideNav && <SideNav />}
          
          {/* Side Nav Toggle Button */}
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "absolute top-2 z-10 h-8 w-8",
              showSideNav ? "right-2" : "left-2"
            )}
            onClick={() => setShowSideNav(!showSideNav)}
            data-testid="button-toggle-sidenav"
          >
            {showSideNav ? (
              <ChevronLeft className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </Button>
        </div>

        {/* List Navigation - Arena Object Lists */}
        <div className={cn(
          "relative transition-all duration-300 ease-in-out border-r bg-card",
          showListNav ? "w-80" : "w-12"
        )}>
          {showListNav && <ListNav />}
          
          {/* List Nav Toggle Button */}
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "absolute top-2 z-10 h-8 w-8",
              showListNav ? "right-2" : "left-2"
            )}
            onClick={() => setShowListNav(!showListNav)}
            data-testid="button-toggle-listnav"
          >
            {showListNav ? (
              <ChevronLeft className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </Button>
        </div>

        {/* Main Body - Arena Object Details */}
        <div className={cn(
          "flex-1 transition-all duration-300 ease-in-out overflow-hidden",
          showMainBody ? "flex" : "hidden"
        )}>
          {showMainBody && <MainBody />}
        </div>

        {/* Default view when nothing is selected */}
        {!showMainBody && !showListNav && (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <h1 className="text-3xl font-bold mb-4">Arena PLM</h1>
              <p className="text-muted-foreground mb-8">Select an item from the navigation to get started</p>
              <Card className="p-6 max-w-md">
                <h2 className="text-xl font-semibold mb-4">Welcome</h2>
                <p className="text-muted-foreground">
                  Use the navigation panel to explore your Arena PLM data including items, files, changes, and quality processes.
                </p>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
