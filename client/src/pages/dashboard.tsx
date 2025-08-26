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
          "flex-1 w-full transition-all duration-300 ease-in-out overflow-hidden",
          showMainBody ? "flex" : "hidden"
        )}>
          {showMainBody && <MainBody />}
        </div>

        {/* Default view when nothing is selected */}
        {!showMainBody && !showListNav && (
          <div className="flex-1 flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-blue-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
            <div className="text-center max-w-2xl mx-auto p-8">
              <div className="h-24 w-24 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 dark:from-blue-600 dark:to-blue-800 flex items-center justify-center mx-auto mb-6 shadow-lg">
                <svg className="h-12 w-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-6m-8 0H3m2 0h6M9 7h6m-6 4h6m-6 4h6" />
                </svg>
              </div>
              <h1 className="text-4xl font-bold text-blue-900 dark:text-blue-200 mb-4">Arena PLM</h1>
              <p className="text-lg text-blue-700 dark:text-blue-300 mb-8 font-medium">Product Lifecycle Management System</p>
              <Card className="p-8 max-w-lg mx-auto bg-white/90 dark:bg-gray-800/90 backdrop-blur border-blue-200 dark:border-gray-600 shadow-xl">
                <h2 className="text-2xl font-bold text-blue-800 dark:text-blue-300 mb-6 flex items-center justify-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-blue-100 dark:bg-blue-900 flex items-center justify-center">
                    <svg className="h-5 w-5 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                    </svg>
                  </div>
                  Welcome
                </h2>
                <div className="space-y-4 text-left">
                  <div className="flex items-start gap-3">
                    <div className="h-6 w-6 rounded-full bg-green-100 dark:bg-green-900 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <div className="h-2 w-2 rounded-full bg-green-500"></div>
                    </div>
                    <p className="text-blue-700 dark:text-blue-300">Navigate through <span className="font-semibold">Items, Files, Changes</span> and <span className="font-semibold">Quality Processes</span></p>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="h-6 w-6 rounded-full bg-orange-100 dark:bg-orange-900 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <div className="h-2 w-2 rounded-full bg-orange-500"></div>
                    </div>
                    <p className="text-blue-700 dark:text-blue-300">View and manage your <span className="font-semibold">product documentation</span></p>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="h-6 w-6 rounded-full bg-purple-100 dark:bg-purple-900 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <div className="h-2 w-2 rounded-full bg-purple-500"></div>
                    </div>
                    <p className="text-blue-700 dark:text-blue-300">Access <span className="font-semibold">real-time data</span> from Arena PLM</p>
                  </div>
                </div>
                <div className="mt-6 pt-6 border-t border-blue-200 dark:border-gray-600">
                  <p className="text-sm text-blue-600 dark:text-blue-400 font-medium">Get started by selecting a category from the navigation panel</p>
                </div>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
