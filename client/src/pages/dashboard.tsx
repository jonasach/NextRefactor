import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Card } from "@/components/ui/card";
import { SideNav } from "@/components/side-nav";
import { ListNav } from "@/components/list-nav";
import { MainBody } from "@/components/main-body";
import { TopNav } from "@/components/top-nav";
import { useArena } from "@/contexts/arena-context";
import { cn } from "@/lib/utils";
import type { User } from "@shared/schema";

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const [user, setUser] = useState<User | null>(null);
  
  const { 
    showSideNav, 
    showListNav, 
    showMainBody, 
    arenaSessionId 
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
          "transition-all duration-300 ease-in-out border-r bg-card",
          showSideNav ? "w-64" : "w-0 overflow-hidden"
        )}>
          {showSideNav && <SideNav />}
        </div>

        {/* List Navigation - Arena Object Lists */}
        <div className={cn(
          "transition-all duration-300 ease-in-out border-r bg-card",
          showListNav ? "w-80" : "w-0 overflow-hidden"
        )}>
          {showListNav && <ListNav />}
        </div>

        {/* Main Body - Arena Object Details */}
        <div className={cn(
          "flex-1 transition-all duration-300 ease-in-out",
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
