import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Calendar, Clock, User, AlertCircle, Search, Filter, ChevronDown, ChevronUp, FileText, ExternalLink } from 'lucide-react';
import { format, parseISO, isPast, isSameDay, isToday, isTomorrow, isThisWeek, isThisMonth } from 'date-fns';
import { useArena } from '@/contexts/arena-context';
import { useQuery } from '@tanstack/react-query';
import { cn } from '@/lib/utils';

// Interface for quality process data from Arena API
interface QualityProcess {
  guid: string;
  number: string;
  name: string;
  description: string;
  status: string;
  targetCompletionDateTime: string;
  completedDateTime?: string;
  creator: {
    fullName: string;
    email: string;
  };
  owner: {
    fullName: string;
    email: string;
  };
  currentStep?: {
    name: string;
  };
}

// Transformed event interface for list display
interface ListEvent {
  id: string;
  name: string;
  title: string;
  dueDate: Date;
  status: string;
  description: string;
  assignedTo: string;
  priority: string;
  creator: string;
  currentStep?: string;
  completedDate?: Date;
  number: string;
}

interface EventListViewProps {
  className?: string;
  templateGuid?: string;
}

type FilterMode = 'all' | 'today' | 'tomorrow' | 'thisWeek' | 'thisMonth' | 'overdue' | 'completed';
type SortMode = 'dueDate' | 'status' | 'name' | 'created';

export function EventListView({ className = '', templateGuid }: EventListViewProps) {
  const { arenaGet } = useArena();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [sortMode, setSortMode] = useState<SortMode>('dueDate');
  const [sortAscending, setSortAscending] = useState(true);
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());

  console.log('EventListView: templateGuid:', templateGuid);

  const { data: qualityProcesses = [], isLoading } = useQuery({
    queryKey: ['arena-quality-processes', templateGuid],
    queryFn: async () => {
      if (!templateGuid) return [];
      
      try {
        const result = await arenaGet(`qualityprocesses?template.guid=${templateGuid}`);
        console.log('EventListView: Fetched quality processes:', result);
        return result.results || [];
      } catch (error) {
        console.error('EventListView: Failed to fetch quality processes:', error);
        return [];
      }
    },
    enabled: !!templateGuid,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Transform Arena data to list events
  const events: ListEvent[] = qualityProcesses.map((qp: QualityProcess) => ({
    id: qp.guid,
    name: qp.name,
    title: qp.name,
    number: qp.number,
    dueDate: parseISO(qp.targetCompletionDateTime),
    status: qp.status,
    description: qp.description || '',
    assignedTo: qp.owner?.fullName || 'Unassigned',
    priority: isPast(parseISO(qp.targetCompletionDateTime)) && qp.status !== 'COMPLETE' ? 'high' : 'normal',
    creator: qp.creator?.fullName || 'Unknown',
    currentStep: qp.currentStep?.name,
    completedDate: qp.completedDateTime ? parseISO(qp.completedDateTime) : undefined,
  }));

  // Filter events based on selected filter
  const filteredEvents = events.filter(event => {
    // Search filter
    if (searchTerm && !event.name.toLowerCase().includes(searchTerm.toLowerCase()) && 
        !event.number.toLowerCase().includes(searchTerm.toLowerCase()) &&
        !event.assignedTo.toLowerCase().includes(searchTerm.toLowerCase())) {
      return false;
    }

    // Date/Status filter
    switch (filterMode) {
      case 'today':
        return isToday(event.dueDate);
      case 'tomorrow':
        return isTomorrow(event.dueDate);
      case 'thisWeek':
        return isThisWeek(event.dueDate);
      case 'thisMonth':
        return isThisMonth(event.dueDate);
      case 'overdue':
        return isPast(event.dueDate) && event.status !== 'COMPLETE';
      case 'completed':
        return event.status === 'COMPLETE';
      default:
        return true;
    }
  });

  // Sort events
  const sortedEvents = [...filteredEvents].sort((a, b) => {
    let comparison = 0;
    
    switch (sortMode) {
      case 'dueDate':
        comparison = a.dueDate.getTime() - b.dueDate.getTime();
        break;
      case 'status':
        comparison = a.status.localeCompare(b.status);
        break;
      case 'name':
        comparison = a.name.localeCompare(b.name);
        break;
      case 'created':
        comparison = a.creator.localeCompare(b.creator);
        break;
    }
    
    return sortAscending ? comparison : -comparison;
  });

  const toggleExpanded = (eventId: string) => {
    const newExpanded = new Set(expandedItems);
    if (newExpanded.has(eventId)) {
      newExpanded.delete(eventId);
    } else {
      newExpanded.add(eventId);
    }
    setExpandedItems(newExpanded);
  };

  const getStatusColor = (status: string) => {
    switch (status.toUpperCase()) {
      case 'COMPLETE':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'IN_PROGRESS':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'OVERDUE':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'PENDING':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getPriorityColor = (priority: string) => {
    return priority === 'high' ? 'text-red-600' : 'text-gray-600';
  };

  const formatDueDate = (date: Date) => {
    if (isToday(date)) return 'Today';
    if (isTomorrow(date)) return 'Tomorrow';
    return format(date, 'MMM dd, yyyy');
  };

  if (isLoading) {
    return (
      <div className={cn("p-6", className)}>
        <div className="space-y-4">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className={cn("h-full flex flex-col overflow-hidden", className)}>
      {/* Filters and Search */}
      <div className="p-4 border-b bg-gray-50 dark:bg-gray-800 space-y-4 flex-shrink-0">
        <div className="flex flex-col sm:flex-row gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
              placeholder="Search events, numbers, or assignees..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
              data-testid="input-search-events"
            />
          </div>
          
          {/* Filter */}
          <Select value={filterMode} onValueChange={(value) => setFilterMode(value as FilterMode)}>
            <SelectTrigger className="w-full sm:w-40" data-testid="select-filter-events">
              <Filter className="h-4 w-4 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Events</SelectItem>
              <SelectItem value="today">Due Today</SelectItem>
              <SelectItem value="tomorrow">Due Tomorrow</SelectItem>
              <SelectItem value="thisWeek">This Week</SelectItem>
              <SelectItem value="thisMonth">This Month</SelectItem>
              <SelectItem value="overdue">Overdue</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>

          {/* Sort */}
          <div className="flex gap-2">
            <Select value={sortMode} onValueChange={(value) => setSortMode(value as SortMode)}>
              <SelectTrigger className="w-32" data-testid="select-sort-events">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="dueDate">Due Date</SelectItem>
                <SelectItem value="status">Status</SelectItem>
                <SelectItem value="name">Name</SelectItem>
                <SelectItem value="created">Creator</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSortAscending(!sortAscending)}
              data-testid="button-sort-direction"
            >
              {sortAscending ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        {/* Results count */}
        <div className="text-sm text-gray-600 dark:text-gray-400">
          Showing {sortedEvents.length} of {events.length} events
        </div>
      </div>

      {/* Event List */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4">
        {sortedEvents.length === 0 ? (
          <div className="text-center py-12">
            <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">No events found</h3>
            <p className="text-gray-600 dark:text-gray-400">
              {searchTerm || filterMode !== 'all' 
                ? 'Try adjusting your search or filter criteria'
                : 'No events are available for this template'
              }
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {sortedEvents.map((event) => {
              const isExpanded = expandedItems.has(event.id);
              const isOverdue = isPast(event.dueDate) && event.status !== 'COMPLETE';
              
              return (
                <Card 
                  key={event.id} 
                  className={cn(
                    "transition-all duration-200 hover:shadow-md cursor-pointer",
                    isOverdue && "border-red-200 bg-red-50 dark:bg-red-950/20"
                  )}
                  onClick={() => toggleExpanded(event.id)}
                  data-testid={`card-event-${event.id}`}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <CardTitle className="text-lg">{event.name}</CardTitle>
                          <Badge 
                            variant="outline" 
                            className={cn("text-xs", getStatusColor(event.status))}
                          >
                            {event.status.replace('_', ' ')}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
                          <div className="flex items-center gap-1">
                            <FileText className="h-4 w-4" />
                            {event.number}
                          </div>
                          <div className="flex items-center gap-1">
                            <Calendar className={cn("h-4 w-4", getPriorityColor(event.priority))} />
                            <span className={getPriorityColor(event.priority)}>
                              {formatDueDate(event.dueDate)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <User className="h-4 w-4" />
                            {event.assignedTo}
                          </div>
                          {isOverdue && (
                            <div className="flex items-center gap-1 text-red-600">
                              <AlertCircle className="h-4 w-4" />
                              Overdue
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </div>
                    </div>
                  </CardHeader>
                  
                  {isExpanded && (
                    <CardContent className="pt-0">
                      <div className="border-t pt-4 space-y-3">
                        {event.description && (
                          <div>
                            <h4 className="font-medium text-sm text-gray-900 dark:text-gray-100 mb-1">Description</h4>
                            <p className="text-sm text-gray-600 dark:text-gray-400">{event.description}</p>
                          </div>
                        )}
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                          <div>
                            <h4 className="font-medium text-gray-900 dark:text-gray-100 mb-1">Created by</h4>
                            <p className="text-gray-600 dark:text-gray-400">{event.creator}</p>
                          </div>
                          
                          {event.currentStep && (
                            <div>
                              <h4 className="font-medium text-gray-900 dark:text-gray-100 mb-1">Current Step</h4>
                              <p className="text-gray-600 dark:text-gray-400">{event.currentStep}</p>
                            </div>
                          )}
                          
                          <div>
                            <h4 className="font-medium text-gray-900 dark:text-gray-100 mb-1">Due Date</h4>
                            <p className="text-gray-600 dark:text-gray-400">
                              {format(event.dueDate, 'PPP')} at {format(event.dueDate, 'p')}
                            </p>
                          </div>
                          
                          {event.completedDate && (
                            <div>
                              <h4 className="font-medium text-gray-900 dark:text-gray-100 mb-1">Completed</h4>
                              <p className="text-gray-600 dark:text-gray-400">
                                {format(event.completedDate, 'PPP')} at {format(event.completedDate, 'p')}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}