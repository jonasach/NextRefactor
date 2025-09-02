import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy, Webhook, Activity, Clock, CheckCircle, AlertCircle, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import { useToast } from '@/hooks/use-toast';

interface WebhookEvent {
  id: string;
  timestamp: string;
  type: string;
  status: 'processed' | 'pending' | 'failed';
  summary: string;
  body?: any;
  headers?: any;
}

export function WebHooksOutput() {
  const { toast } = useToast();
  const [webhookUrl, setWebhookUrl] = useState('');
  
  // Generate the webhook URL based on current host
  useEffect(() => {
    const currentHost = window.location.host;
    const protocol = window.location.protocol;
    setWebhookUrl(`${protocol}//${currentHost}/api/webhooks/arena`);
  }, []);

  // Fetch webhook history
  const { data: webhooksData, isLoading, refetch } = useQuery({
    queryKey: ['/api/webhooks'],
    refetchInterval: 5000, // Auto-refresh every 5 seconds
  });

  const webhooks: WebhookEvent[] = (webhooksData as { webhooks: WebhookEvent[] })?.webhooks || [];

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: "Copied!",
        description: "Webhook URL copied to clipboard",
      });
    } catch (error) {
      toast({
        title: "Failed to copy",
        description: "Could not copy webhook URL to clipboard",
        variant: "destructive",
      });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'processed':
        return 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/20 dark:text-green-300';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/20 dark:text-yellow-300';
      case 'failed':
        return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/20 dark:text-red-300';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200 dark:bg-gray-900/20 dark:text-gray-300';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'processed':
        return <CheckCircle className="h-4 w-4" />;
      case 'pending':
        return <Clock className="h-4 w-4" />;
      case 'failed':
        return <AlertCircle className="h-4 w-4" />;
      default:
        return <Activity className="h-4 w-4" />;
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
            <Webhook className="h-6 w-6 text-yellow-600" />
            Arena WebHooks
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Monitor and manage Arena webhook alerts and integrations
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          className="flex items-center gap-2"
          data-testid="button-refresh-webhooks"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </div>

      {/* Webhook Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-blue-600" />
            Webhook Configuration
          </CardTitle>
          <CardDescription>
            Use this URL in Arena to send webhook alerts to this system
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="webhook-url">Arena Webhook URL</Label>
            <div className="flex gap-2 mt-2">
              <Input
                id="webhook-url"
                value={webhookUrl}
                readOnly
                className="font-mono text-sm"
                data-testid="input-webhook-url"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => copyToClipboard(webhookUrl)}
                className="shrink-0"
                data-testid="button-copy-url"
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>
          
          <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg border border-blue-200 dark:border-blue-800">
            <h4 className="font-medium text-blue-900 dark:text-blue-200 mb-2">Configuration Instructions:</h4>
            <ol className="text-sm text-blue-800 dark:text-blue-300 space-y-1 list-decimal list-inside">
              <li>Copy the webhook URL above</li>
              <li>Go to Arena → Administration → Webhooks</li>
              <li>Create a new webhook configuration</li>
              <li>Paste the URL and configure the events you want to monitor</li>
              <li>Arena will send alerts to this system automatically</li>
            </ol>
          </div>
        </CardContent>
      </Card>

      {/* Webhook Events */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-green-600" />
            Recent Webhook Events
          </CardTitle>
          <CardDescription>
            History of webhook alerts received from Arena
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="h-6 w-6 animate-spin text-blue-600" />
              <span className="ml-2 text-sm text-gray-600 dark:text-gray-400">Loading webhook events...</span>
            </div>
          ) : webhooks.length === 0 ? (
            <div className="text-center py-8">
              <Webhook className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">No Webhook Events</h3>
              <p className="text-gray-600 dark:text-gray-400">
                Configure Arena to send webhooks using the URL above to see events here
              </p>
            </div>
          ) : (
            <div className="overflow-hidden border rounded-md">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[140px]">Timestamp</TableHead>
                    <TableHead className="w-[100px]">Status</TableHead>
                    <TableHead className="w-[120px]">Type</TableHead>
                    <TableHead>Summary</TableHead>
                    <TableHead className="w-[80px]">ID</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {webhooks.map((webhook) => (
                    <TableRow key={webhook.id} data-testid={`row-webhook-${webhook.id}`}>
                      <TableCell className="font-mono text-xs">
                        {format(new Date(webhook.timestamp), 'MMM dd, HH:mm:ss')}
                      </TableCell>
                      <TableCell>
                        <Badge className={`${getStatusColor(webhook.status)} flex items-center gap-1`}>
                          {getStatusIcon(webhook.status)}
                          {webhook.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {webhook.type}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-[400px]">
                        <span className="text-sm truncate block" title={webhook.summary}>
                          {webhook.summary}
                        </span>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-gray-500">
                        {webhook.id.slice(-6)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Action Configuration (Placeholder) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-purple-600" />
            Webhook Actions
          </CardTitle>
          <CardDescription>
            Configure automated actions based on webhook events (Coming Soon)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-6 text-gray-500 dark:text-gray-400">
            <div className="space-y-2">
              <p className="font-medium">Action Configuration Panel</p>
              <p className="text-sm">
                This is where you'll configure actions like:
              </p>
              <ul className="text-sm text-left max-w-md mx-auto space-y-1">
                <li>• Update fields based on webhook data</li>
                <li>• Move workflow states</li>
                <li>• Delete or archive items</li>
                <li>• Send notifications</li>
                <li>• Trigger other integrations</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}