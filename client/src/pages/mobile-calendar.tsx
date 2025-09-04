import { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { AuditCalendar } from '@/components/output-modes/audit-calendar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Calendar, ArrowLeft, Settings } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useArena } from '@/contexts/arena-context';

export function MobileCalendar() {
  const [, setLocation] = useLocation();
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [isInstallPromptVisible, setIsInstallPromptVisible] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const { arenaGet, arenaSessionId } = useArena();
  
  // Always require authentication for mobile app
  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (!storedUser || !arenaSessionId) {
      // Clear any stale data and redirect to login
      localStorage.removeItem("user");
      setLocation("/");
      return;
    }
  }, [setLocation, arenaSessionId]);

  // Fetch quality process templates
  const { data: templatesData, isLoading: templatesLoading } = useQuery({
    queryKey: ['/api/arena/templates'],
    queryFn: () => arenaGet('settings/qualityprocesses/templates'),
    staleTime: 10 * 60 * 1000,
  });

  const templates = templatesData?.results || [];

  // Set default template when templates load
  useEffect(() => {
    if (templates.length > 0 && !selectedTemplate) {
      setSelectedTemplate(templates[0].guid);
    }
  }, [templates, selectedTemplate]);

  // PWA install prompt handling
  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsInstallPromptVisible(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      console.log(`User response to the install prompt: ${outcome}`);
      setDeferredPrompt(null);
      setIsInstallPromptVisible(false);
    }
  };

  if (templatesLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <Card className="w-80 mx-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-blue-800">
              <Calendar className="h-6 w-6" />
              Arena Calendar
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
            <p className="text-center text-gray-600">Loading templates...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-white">
      {/* Mobile Header */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-4 py-3 shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Calendar className="h-6 w-6" />
            <div>
              <h1 className="text-lg font-bold">Arena Calendar</h1>
              <p className="text-blue-100 text-sm">Quality Process Events</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="text-white hover:bg-white/20"
          >
            <Settings className="h-5 w-5" />
          </Button>
        </div>
        
        {/* Template Selector */}
        {templates.length > 0 && (
          <div className="mt-3">
            <select
              value={selectedTemplate}
              onChange={(e) => setSelectedTemplate(e.target.value)}
              className="w-full p-2 rounded-lg bg-white/10 text-white placeholder-blue-200 border border-white/20 focus:border-white/40 focus:outline-none"
            >
              {templates.map((template: any) => (
                <option 
                  key={template.guid} 
                  value={template.guid}
                  className="text-gray-900"
                >
                  {template.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Install App Prompt */}
      {isInstallPromptVisible && (
        <div className="bg-blue-50 border-b border-blue-200 px-4 py-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-blue-900">Install Arena Calendar</p>
              <p className="text-xs text-blue-700">Add to home screen for quick access</p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsInstallPromptVisible(false)}
                className="text-blue-600"
              >
                Later
              </Button>
              <Button
                size="sm"
                onClick={handleInstallClick}
                className="bg-blue-600 hover:bg-blue-700"
              >
                Install
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Calendar Component */}
      <div className="flex-1 overflow-hidden">
        {selectedTemplate ? (
          <AuditCalendar 
            templateGuid={selectedTemplate}
            className="h-full mobile-optimized"
          />
        ) : (
          <div className="h-full flex items-center justify-center">
            <Card className="mx-4">
              <CardContent className="p-6 text-center">
                <Calendar className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  No Templates Available
                </h3>
                <p className="text-gray-600">
                  Please configure quality process templates to view events.
                </p>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}