import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ExternalLink, Globe } from 'lucide-react';
import { useArena } from '@/contexts/arena-context';

export function UrlOutput() {
  const { externalURL, selectedItemWorld } = useArena();

  if (!externalURL) {
    return (
      <div className="h-full flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="text-center space-y-4">
              <Globe className="h-12 w-12 mx-auto text-muted-foreground" />
              <div>
                <h3 className="text-lg font-semibold">No URL Available</h3>
                <p className="text-sm text-muted-foreground">
                  This item doesn't have an external URL configured
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const openInNewTab = () => {
    window.open(externalURL, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-4 border-b bg-background/95 backdrop-blur">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">{selectedItemWorld?.label || 'External Link'}</h2>
            <p className="text-sm text-muted-foreground">External application or resource</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={openInNewTab}
            data-testid="button-open-external"
          >
            <ExternalLink className="h-4 w-4 mr-2" />
            Open in New Tab
          </Button>
        </div>
      </div>

      {/* Iframe Container */}
      <div className="flex-1 overflow-hidden">
        <iframe
          src={externalURL}
          className="w-full h-full border-0"
          title={selectedItemWorld?.label || 'External Content'}
          allow="fullscreen"
          data-testid="iframe-external-url"
        >
          <div className="p-6">
            <Card>
              <CardContent className="pt-6 text-center space-y-4">
                <Globe className="h-12 w-12 mx-auto text-muted-foreground" />
                <div>
                  <h3 className="text-lg font-semibold">Unable to Load Content</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Your browser doesn't support iframes or the external site blocks embedding.
                  </p>
                  <Button onClick={openInNewTab} data-testid="button-fallback-open">
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Open in New Tab
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </iframe>
      </div>
    </div>
  );
}