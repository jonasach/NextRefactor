import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Calendar } from 'lucide-react';

export function CalendarOutput() {
  return (
    <div className="h-full flex items-center justify-center">
      <Card className="w-full max-w-md">
        <CardContent className="pt-6">
          <div className="text-center space-y-4">
            <Calendar className="h-12 w-12 mx-auto text-muted-foreground" />
            <div>
              <h3 className="text-lg font-semibold">Calendar View</h3>
              <p className="text-sm text-muted-foreground">
                Calendar functionality is not yet implemented
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}