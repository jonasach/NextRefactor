import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useArena } from '@/contexts/arena-context';
import { AlertTriangle, CheckCircle, XCircle, Play, Loader2 } from 'lucide-react';

interface UpdateResult {
  guid: string;
  number?: string;
  success: boolean;
  siteType?: string;
  error?: string;
}

export function TypeFieldFix() {
  const { arenaGet, arenaPut } = useArena();
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState<UpdateResult[]>([]);
  const [summary, setSummary] = useState<{ total: number; success: number; failed: number } | null>(null);

  const SITE_TYPES = ['SITE 1', 'SITE 2', 'SITE 3', 'SITE 4', 'SITE 5', 'SITE 6', 'SITE 7'];

  const getRandomSiteType = () => {
    return SITE_TYPES[Math.floor(Math.random() * SITE_TYPES.length)];
  };

  const runTypeFix = async () => {
    setIsRunning(true);
    setResults([]);
    setSummary(null);

    try {
      // Step 1: Get all quality processes using the exact endpoint from Quality section  
      console.log('Fetching all quality processes...');
      // Use the exact working endpoint from arenaworlds.json Quality section
      const qualityProcesses = await arenaGet('qualityprocesses?template.guid=HZJ27VMR84NJ2L4FZGTM&owner.guid=5N7QVJAFWS9SBUDWU63Z');
      
      console.log('API Response:', qualityProcesses);
      
      if (!qualityProcesses.results || qualityProcesses.results.length === 0) {
        setSummary({ total: 0, success: 0, failed: 0 });
        setIsRunning(false);
        return;
      }

      const total = qualityProcesses.results.length;
      let successCount = 0;
      let failedCount = 0;
      const updateResults: UpdateResult[] = [];

      // Step 2: Update each quality process
      for (let i = 0; i < qualityProcesses.results.length; i++) {
        const process = qualityProcesses.results[i];
        const randomSiteType = getRandomSiteType();

        try {
          console.log(`Updating ${process.number || process.guid} with type: ${randomSiteType}`);
          
          await arenaPut(`qualityprocesses/${process.guid}`, {
            type: randomSiteType
          });

          successCount++;
          updateResults.push({
            guid: process.guid,
            number: process.number,
            success: true,
            siteType: randomSiteType
          });

        } catch (error) {
          failedCount++;
          updateResults.push({
            guid: process.guid,
            number: process.number,
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error'
          });
        }

        // Update results in real-time
        setResults([...updateResults]);

        // Small delay to avoid overwhelming API
        if (i < qualityProcesses.results.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 200));
        }
      }

      setSummary({ total, success: successCount, failed: failedCount });

    } catch (error) {
      console.error('Script failed:', error);
      setSummary({ total: 0, success: 0, failed: 1 });
    }

    setIsRunning(false);
  };

  return (
    <div className="h-full w-full p-6 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-gray-900 dark:to-gray-800 overflow-auto">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <Card className="border-blue-200 dark:border-gray-600">
          <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-gray-800 dark:to-gray-900">
            <CardTitle className="flex items-center gap-2 text-blue-800 dark:text-blue-300">
              <AlertTriangle className="h-5 w-5" />
              Fix Type Fields Utility
            </CardTitle>
            <p className="text-blue-600 dark:text-blue-400 text-sm">
              This one-time utility will update all existing quality processes with random "type" field values from SITE 1 through SITE 7.
              <br />
              <span className="text-xs opacity-75">Using endpoint format: qualityprocesses/[guid] with body: type field</span>
            </p>
          </CardHeader>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                  Click the button below to start the update process. This will:
                </p>
                <ul className="text-sm text-gray-600 dark:text-gray-400 list-disc list-inside space-y-1">
                  <li>Fetch all existing quality processes</li>
                  <li>Assign a random SITE value (SITE 1-7) to each record</li>
                  <li>Update the "type" field for each record</li>
                  <li>Show real-time progress and results</li>
                </ul>
              </div>
              <Button
                onClick={runTypeFix}
                disabled={isRunning}
                className="bg-blue-600 hover:bg-blue-700 text-white"
                data-testid="button-fix-types"
              >
                {isRunning ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Running...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 mr-2" />
                    Fix Type Fields
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Summary */}
        {summary && (
          <Card className="border-green-200 dark:border-gray-600">
            <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-gray-800 dark:to-gray-900">
              <CardTitle className="text-green-800 dark:text-green-300">Summary Results</CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{summary.total}</div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">Total Processed</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-green-600 dark:text-green-400">{summary.success}</div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">Successfully Updated</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-red-600 dark:text-red-400">{summary.failed}</div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">Failed</div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Results */}
        {results.length > 0 && (
          <Card className="border-gray-200 dark:border-gray-600">
            <CardHeader>
              <CardTitle className="text-gray-800 dark:text-gray-300">
                Update Results ({results.length} {results.length === 1 ? 'record' : 'records'})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="max-h-96 overflow-y-auto">
                <div className="space-y-2 p-4">
                  {results.map((result, index) => (
                    <div
                      key={`${result.guid}-${index}`}
                      className={`flex items-center justify-between p-3 rounded-md border ${
                        result.success
                          ? 'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800'
                          : 'bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {result.success ? (
                          <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                        ) : (
                          <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
                        )}
                        <div>
                          <div className="font-medium text-sm">
                            {result.number || result.guid}
                          </div>
                          {result.error && (
                            <div className="text-xs text-red-600 dark:text-red-400">
                              {result.error}
                            </div>
                          )}
                        </div>
                      </div>
                      {result.success && result.siteType && (
                        <Badge variant="secondary" className="text-xs">
                          {result.siteType}
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Instructions */}
        {!isRunning && results.length === 0 && (
          <Card className="border-yellow-200 dark:border-gray-600">
            <CardHeader className="bg-gradient-to-r from-yellow-50 to-amber-50 dark:from-gray-800 dark:to-gray-900">
              <CardTitle className="text-yellow-800 dark:text-yellow-300">Important Notice</CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <div className="space-y-3 text-sm text-gray-600 dark:text-gray-400">
                <p>
                  <strong>This is a one-time utility script.</strong> It will update ALL existing quality processes
                  with random "type" field values.
                </p>
                <p>
                  <strong>Warning:</strong> This operation cannot be easily undone. Make sure you want to proceed
                  before clicking the "Fix Type Fields" button.
                </p>
                <p>
                  <strong>What it does:</strong> Each quality process will get a random value from "SITE 1", "SITE 2",
                  "SITE 3", "SITE 4", "SITE 5", "SITE 6", or "SITE 7" assigned to its "type" field.
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}