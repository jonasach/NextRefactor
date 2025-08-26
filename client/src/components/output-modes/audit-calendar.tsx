import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, AlertCircle } from 'lucide-react';
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, addMonths, subMonths, addYears, subYears, isSameMonth, isSameDay, isToday, addWeeks, subWeeks, addDays, subDays } from 'date-fns';
import { useArena } from '@/contexts/arena-context';
import { useQuery } from '@tanstack/react-query';

// Interface for quality process templates from Arena API
interface QualityTemplate {
  guid: string;
  name: string;
  active: boolean;
  description?: string;
  shortName?: string;
}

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

// Transformed audit interface for calendar display
interface CalendarAudit {
  id: string;
  title: string;
  dueDate: Date;
  status: string;
  description: string;
  assignedTo: string;
  priority: string;
  creator: string;
  currentStep?: string;
  completedDate?: Date;
}

type ViewMode = 'year' | 'month' | 'week' | 'day';

interface AuditCalendarProps {
  className?: string;
}

export function AuditCalendar({ className = '' }: AuditCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [selectedAudit, setSelectedAudit] = useState<CalendarAudit | null>(null);
  const [draggedAudit, setDraggedAudit] = useState<CalendarAudit | null>(null);
  const [dropZoneDate, setDropZoneDate] = useState<Date | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<QualityTemplate | null>(null);
  const { arenaGet } = useArena();
  
  // Fetch quality process templates
  const { data: templatesData, isLoading: templatesLoading } = useQuery({
    queryKey: ['/api/arena/templates'],
    queryFn: () => arenaGet('settings/qualityprocesses/templates'),
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
  
  // Fetch quality processes from Arena API (only when template is selected)
  const { data: qualityData, isLoading, error } = useQuery({
    queryKey: ['/api/arena/qualityprocesses', selectedTemplate?.guid],
    queryFn: () => selectedTemplate ? arenaGet(`qualityprocesses?limit=100&template.guid=${selectedTemplate.guid}`) : Promise.resolve(null),
    enabled: !!selectedTemplate,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Transform Arena data to calendar audit format
  const transformQualityData = (data: any): CalendarAudit[] => {
    if (!data?.results) return [];
    
    return data.results.map((item: QualityProcess) => {
      const dueDate = new Date(item.targetCompletionDateTime);
      const completedDate = item.completedDateTime ? new Date(item.completedDateTime) : undefined;
      const now = new Date();
      
      // Determine status based on Arena data and dates
      let calendarStatus = 'pending';
      if (item.status === 'COMPLETED') {
        calendarStatus = 'completed';
      } else if (item.status === 'IN_PROGRESS' || item.status === 'ACTIVE') {
        calendarStatus = 'in-progress';
      } else if (dueDate < now && item.status !== 'COMPLETED') {
        calendarStatus = 'overdue';
      }
      
      return {
        id: item.number,
        title: item.name,
        dueDate,
        status: calendarStatus,
        description: item.description || 'No description available',
        assignedTo: item.owner?.fullName || 'Unassigned',
        priority: 'Medium', // Arena doesn't provide priority, defaulting
        creator: item.creator?.fullName || 'Unknown',
        currentStep: item.currentStep?.name,
        completedDate
      };
    });
  };

  const [audits, setAudits] = useState<CalendarAudit[]>([]);
  
  // Update audits when quality data is loaded
  useEffect(() => {
    if (qualityData) {
      const transformedData = transformQualityData(qualityData);
      setAudits(transformedData);
    }
  }, [qualityData]);

  const getAuditsForDate = (date: Date) => {
    return audits.filter(audit => isSameDay(audit.dueDate, date));
  };

  // Handle drag start
  const handleDragStart = (audit: CalendarAudit, e: React.DragEvent) => {
    setDraggedAudit(audit);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', audit.id);
  };

  // Handle drag over
  const handleDragOver = (date: Date, e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDropZoneDate(date);
  };

  // Handle drag leave
  const handleDragLeave = () => {
    setDropZoneDate(null);
  };

  // Handle drop
  const handleDrop = (targetDate: Date, e: React.DragEvent) => {
    e.preventDefault();
    if (draggedAudit && !isSameDay(draggedAudit.dueDate, targetDate)) {
      // Update the audit's due date
      const updatedAudits = audits.map(audit => 
        audit.id === draggedAudit.id 
          ? { ...audit, dueDate: targetDate }
          : audit
      );
      setAudits(updatedAudits);
      // In a real app, you would save this to the backend
      console.log(`Moved audit ${draggedAudit.id} to ${format(targetDate, 'yyyy-MM-dd')}`);
    }
    setDraggedAudit(null);
    setDropZoneDate(null);
  };

  // Handle drag end
  const handleDragEnd = () => {
    setDraggedAudit(null);
    setDropZoneDate(null);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'overdue': return 'bg-red-500 text-white';
      case 'in-progress': return 'bg-yellow-500 text-white';
      case 'completed': return 'bg-green-500 text-white';
      default: return 'bg-blue-500 text-white';
    }
  };

  const getStatusDotColor = (status: string) => {
    switch (status) {
      case 'overdue': return 'bg-red-500';
      case 'in-progress': return 'bg-yellow-500';
      case 'completed': return 'bg-green-500';
      default: return 'bg-blue-500';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'overdue': return <AlertCircle className="h-2 w-2" />;
      case 'in-progress': return <Clock className="h-2 w-2" />;
      case 'completed': return <CalendarIcon className="h-2 w-2" />;
      default: return <CalendarIcon className="h-2 w-2" />;
    }
  };

  // Navigation functions
  const navigatePrevious = () => {
    switch (viewMode) {
      case 'year':
        setCurrentDate(subYears(currentDate, 1));
        break;
      case 'month':
        setCurrentDate(subMonths(currentDate, 1));
        break;
      case 'week':
        setCurrentDate(subWeeks(currentDate, 1));
        break;
      case 'day':
        setCurrentDate(subDays(currentDate, 1));
        break;
    }
  };

  const navigateNext = () => {
    switch (viewMode) {
      case 'year':
        setCurrentDate(addYears(currentDate, 1));
        break;
      case 'month':
        setCurrentDate(addMonths(currentDate, 1));
        break;
      case 'week':
        setCurrentDate(addWeeks(currentDate, 1));
        break;
      case 'day':
        setCurrentDate(addDays(currentDate, 1));
        break;
    }
  };

  const getDateRangeText = () => {
    switch (viewMode) {
      case 'year':
        return format(currentDate, 'yyyy');
      case 'month':
        return format(currentDate, 'MMMM yyyy');
      case 'week':
        const weekStart = startOfWeek(currentDate);
        const weekEnd = endOfWeek(currentDate);
        return `${format(weekStart, 'MMM d')} - ${format(weekEnd, 'MMM d, yyyy')}`;
      case 'day':
        return format(currentDate, 'EEEE, MMMM d, yyyy');
      default:
        return '';
    }
  };

  // Render different calendar views
  const renderMonthView = () => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    const calendarStart = startOfWeek(monthStart);
    const calendarEnd = endOfWeek(monthEnd);
    const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

    return (
      <div className="grid grid-cols-7 gap-1 h-full">
        {/* Day headers */}
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
          <div key={day} className="p-2 text-center font-semibold text-blue-800 bg-blue-50 border-b border-blue-200">
            {day}
          </div>
        ))}
        
        {/* Calendar days */}
        {days.map(day => {
          const dayAudits = getAuditsForDate(day);
          const isCurrentMonth = isSameMonth(day, currentDate);
          const isDayToday = isToday(day);
          
          return (
            <div
              key={day.toISOString()}
              className={`p-2 min-h-[80px] border border-gray-200 ${
                isCurrentMonth ? 'bg-white' : 'bg-gray-50'
              } ${isDayToday ? 'ring-2 ring-blue-500' : ''} ${
                dropZoneDate && isSameDay(dropZoneDate, day) ? 'bg-blue-100 ring-2 ring-blue-400' : ''
              } hover:bg-blue-50 transition-colors`}
              onDragOver={(e) => handleDragOver(day, e)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(day, e)}
            >
              <div className={`text-sm font-medium mb-1 ${
                isCurrentMonth ? 'text-gray-900' : 'text-gray-400'
              } ${isDayToday ? 'text-blue-600 font-bold' : ''}`}>
                {format(day, 'd')}
              </div>
              
              {/* Audit indicators */}
              <div className="space-y-1">
                {dayAudits.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-1">
                    {dayAudits.map(audit => (
                      <div key={audit.id} className={`w-2 h-2 rounded-full ${getStatusDotColor(audit.status)}`}></div>
                    ))}
                  </div>
                )}
                {dayAudits.map(audit => (
                  <div 
                    key={audit.id} 
                    draggable
                    className={`text-xs px-1 py-0.5 rounded-sm flex items-center gap-1 cursor-grab hover:cursor-grabbing hover:opacity-80 transition-opacity ${getStatusColor(audit.status)} ${
                      selectedAudit?.id === audit.id ? 'ring-2 ring-white ring-opacity-50' : ''
                    } ${
                      draggedAudit?.id === audit.id ? 'opacity-50' : ''
                    }`}
                    onClick={() => setSelectedAudit(audit)}
                    onDragStart={(e) => handleDragStart(audit, e)}
                    onDragEnd={handleDragEnd}
                  >
                    {getStatusIcon(audit.status)}
                    <span className="truncate">{audit.id}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderYearView = () => {
    const months = [];
    for (let i = 0; i < 12; i++) {
      const monthDate = new Date(currentDate.getFullYear(), i, 1);
      const monthAudits = audits.filter((audit: CalendarAudit) => 
        audit.dueDate.getFullYear() === currentDate.getFullYear() && 
        audit.dueDate.getMonth() === i
      );
      
      months.push(
        <Card key={i} className="border-blue-200 hover:border-blue-400 cursor-pointer transition-colors">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-blue-800">
              {format(monthDate, 'MMMM')}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="text-xs text-blue-600 mb-2">
              {monthAudits.length} audit{monthAudits.length !== 1 ? 's' : ''}
            </div>
            <div className="space-y-1">
              {monthAudits.slice(0, 3).map((audit: CalendarAudit) => (
                <div key={audit.id} className={`text-xs px-1 py-0.5 rounded-sm ${getStatusColor(audit.status)}`}>
                  {audit.id}
                </div>
              ))}
              {monthAudits.length > 3 && (
                <div className="text-xs text-gray-500">
                  +{monthAudits.length - 3} more
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      );
    }

    return (
      <div className="grid grid-cols-3 md:grid-cols-4 gap-4 h-full overflow-auto p-4">
        {months}
      </div>
    );
  };

  const renderWeekView = () => {
    const weekStart = startOfWeek(currentDate);
    const weekDays = eachDayOfInterval({ start: weekStart, end: endOfWeek(currentDate) });

    return (
      <div className="grid grid-cols-7 gap-1 h-full">
        {weekDays.map(day => {
          const dayAudits = getAuditsForDate(day);
          const isDayToday = isToday(day);
          
          return (
            <div 
              key={day.toISOString()} 
              className={`border border-gray-200 bg-white ${
                dropZoneDate && isSameDay(dropZoneDate, day) ? 'bg-blue-100 ring-2 ring-blue-400' : ''
              }`}
              onDragOver={(e) => handleDragOver(day, e)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(day, e)}
            >
              <div className={`p-2 text-center border-b ${isDayToday ? 'bg-blue-100 text-blue-800 font-bold' : 'bg-blue-50 text-blue-700'}`}>
                <div className="text-xs">{format(day, 'EEE')}</div>
                <div className="text-lg font-semibold">{format(day, 'd')}</div>
              </div>
              <div className="p-2 min-h-[200px] space-y-1">
                {dayAudits.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-2">
                    {dayAudits.map(audit => (
                      <div key={audit.id} className={`w-3 h-3 rounded-full ${getStatusDotColor(audit.status)}`}></div>
                    ))}
                  </div>
                )}
                {dayAudits.map(audit => (
                  <div 
                    key={audit.id} 
                    draggable
                    className={`text-xs px-2 py-1 rounded cursor-grab hover:cursor-grabbing hover:opacity-80 transition-opacity ${getStatusColor(audit.status)} ${
                      selectedAudit?.id === audit.id ? 'ring-2 ring-white ring-opacity-50' : ''
                    } ${
                      draggedAudit?.id === audit.id ? 'opacity-50' : ''
                    }`}
                    onClick={() => setSelectedAudit(audit)}
                    onDragStart={(e) => handleDragStart(audit, e)}
                    onDragEnd={handleDragEnd}
                  >
                    <div className="flex items-center gap-1">
                      {getStatusIcon(audit.status)}
                      <span className="font-medium">{audit.id}</span>
                    </div>
                    <div className="text-xs opacity-90 mt-1 truncate">{audit.title}</div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderDayView = () => {
    const dayAudits = getAuditsForDate(currentDate);
    
    return (
      <div className="h-full overflow-auto p-6">
        <div className="max-w-4xl mx-auto">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-blue-800 mb-2">
              {format(currentDate, 'EEEE, MMMM d, yyyy')}
            </h2>
            <p className="text-blue-600">
              {dayAudits.length} audit{dayAudits.length !== 1 ? 's' : ''} scheduled
            </p>
          </div>
          
          {dayAudits.length === 0 ? (
            <Card className="border-blue-200">
              <CardContent className="p-8 text-center">
                <CalendarIcon className="h-12 w-12 mx-auto text-blue-400 mb-4" />
                <p className="text-blue-600">No audits scheduled for this day</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {dayAudits.map(audit => (
                <Card 
                  key={audit.id} 
                  draggable
                  className={`border-blue-200 cursor-grab hover:cursor-grabbing hover:bg-blue-25 transition-colors ${
                    selectedAudit?.id === audit.id ? 'ring-2 ring-blue-400' : ''
                  } ${
                    draggedAudit?.id === audit.id ? 'opacity-50' : ''
                  }`}
                  onClick={() => setSelectedAudit(audit)}
                  onDragStart={(e) => handleDragStart(audit, e)}
                  onDragEnd={handleDragEnd}
                >
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg font-bold text-blue-800">
                        {audit.id}
                      </CardTitle>
                      <Badge className={getStatusColor(audit.status)}>
                        {audit.status.replace('-', ' ')}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-blue-700 font-medium mb-2">{audit.title}</p>
                    <p className="text-sm text-blue-600">
                      Due: {format(audit.dueDate, 'MMMM d, yyyy')}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  // Render template selection panel
  const renderTemplateSelection = () => {
    if (templatesLoading) {
      return (
        <div className="flex items-center justify-center h-full">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-blue-600">Loading templates...</p>
          </div>
        </div>
      );
    }

    const templates = templatesData?.results || [];
    
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-blue-800 mb-4">Quality Process Templates</h1>
          <p className="text-blue-600 text-lg">Select a template to view its associated quality processes in the calendar</p>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {templates.map((template: QualityTemplate) => (
            <Card 
              key={template.guid} 
              className="border-blue-200 hover:border-blue-400 hover:shadow-lg transition-all duration-200 cursor-pointer"
              onClick={() => setSelectedTemplate(template)}
            >
              <CardHeader>
                <CardTitle className="text-lg font-bold text-blue-800 line-clamp-2">
                  {template.name}
                </CardTitle>
                {template.shortName && (
                  <p className="text-sm text-blue-600 font-medium">{template.shortName}</p>
                )}
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Badge className={template.active ? 'bg-green-500 text-white' : 'bg-gray-500 text-white'}>
                      {template.active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  {template.description && (
                    <p className="text-sm text-gray-600 line-clamp-3">{template.description}</p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        
        {templates.length === 0 && (
          <div className="text-center py-12">
            <AlertCircle className="h-16 w-16 mx-auto text-blue-300 mb-4" />
            <h3 className="text-xl font-bold text-blue-800 mb-2">No Templates Found</h3>
            <p className="text-blue-600">No quality process templates are available at this time.</p>
          </div>
        )}
      </div>
    );
  };

  const renderCalendarContent = () => {
    if (isLoading) {
      return (
        <div className="flex items-center justify-center h-full">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-blue-600">Loading quality processes...</p>
          </div>
        </div>
      );
    }
    
    if (error) {
      return (
        <div className="flex items-center justify-center h-full">
          <div className="text-center text-red-600">
            <AlertCircle className="h-8 w-8 mx-auto mb-4" />
            <p>Error loading quality processes</p>
            <p className="text-sm mt-2">{String(error)}</p>
          </div>
        </div>
      );
    }
    
    switch (viewMode) {
      case 'year': return renderYearView();
      case 'month': return renderMonthView();
      case 'week': return renderWeekView();
      case 'day': return renderDayView();
      default: return renderMonthView();
    }
  };

  // Show template selection if no template is selected
  if (!selectedTemplate) {
    return (
      <div className={`h-full w-full bg-gradient-to-br from-blue-50 to-indigo-50 ${className}`}>
        {renderTemplateSelection()}
      </div>
    );
  }

  return (
    <div className={`h-full w-full flex flex-col bg-gradient-to-br from-blue-50 to-indigo-50 ${className}`}>
      {/* Header with navigation and view controls */}
      <div className="bg-white border-b border-blue-200 p-4 shadow-sm">
        {/* Template Header */}
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-blue-100">
          <div className="flex items-center space-x-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedTemplate(null)}
              className="border-blue-300 text-blue-700 hover:bg-blue-50"
            >
              <ChevronLeft className="h-4 w-4 mr-2" />
              Back to Templates
            </Button>
            <div>
              <h2 className="text-lg font-bold text-blue-800">{selectedTemplate.name}</h2>
              {selectedTemplate.shortName && (
                <p className="text-sm text-blue-600">{selectedTemplate.shortName}</p>
              )}
            </div>
          </div>
          <Badge className={selectedTemplate.active ? 'bg-green-500 text-white' : 'bg-gray-500 text-white'}>
            {selectedTemplate.active ? 'Active' : 'Inactive'}
          </Badge>
        </div>
        
        <div className="flex items-center justify-between mb-4">
          {/* Navigation */}
          <div className="flex items-center space-x-4">
            <Button
              variant="outline"
              size="sm"
              onClick={navigatePrevious}
              className="border-blue-300 text-blue-700 hover:bg-blue-50"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            
            <h1 className="text-xl font-bold text-blue-800 min-w-[200px] text-center">
              {getDateRangeText()}
            </h1>
            
            <Button
              variant="outline"
              size="sm"
              onClick={navigateNext}
              className="border-blue-300 text-blue-700 hover:bg-blue-50"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          {/* View Toggle */}
          <div className="flex items-center space-x-2">
            {(['year', 'month', 'week', 'day'] as ViewMode[]).map(mode => (
              <Button
                key={mode}
                variant={viewMode === mode ? 'default' : 'outline'}
                size="sm"
                onClick={() => setViewMode(mode)}
                className={viewMode === mode 
                  ? 'bg-blue-600 text-white' 
                  : 'border-blue-300 text-blue-700 hover:bg-blue-50'
                }
              >
                {mode.charAt(0).toUpperCase() + mode.slice(1)}
              </Button>
            ))}
          </div>

          {/* Today button */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentDate(new Date())}
            className="border-blue-300 text-blue-700 hover:bg-blue-50"
          >
            Today
          </Button>
        </div>
        
        {/* Legend */}
        <div className="flex items-center justify-center space-x-6 py-2 bg-blue-25 rounded-lg">
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 rounded-full bg-red-500"></div>
            <span className="text-sm font-medium text-blue-700">Overdue</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
            <span className="text-sm font-medium text-blue-700">In Progress</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 rounded-full bg-green-500"></div>
            <span className="text-sm font-medium text-blue-700">Completed</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 rounded-full bg-blue-500"></div>
            <span className="text-sm font-medium text-blue-700">Pending</span>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Calendar Panel - ~5/8 width */}
        <div className="flex-[3] flex flex-col border-r border-blue-200">
          <div className="flex-1 overflow-hidden">
            {renderCalendarContent()}
          </div>
        </div>
        
        {/* Detail Panel - ~3/8 width */}
        <div className="flex-[2] bg-white p-6 overflow-auto">
          {selectedAudit ? (
            <div>
              <h2 className="text-xl font-bold text-blue-800 mb-4">{selectedAudit.id}</h2>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-blue-600 uppercase tracking-wide">Title</label>
                  <p className="text-lg text-gray-900 mt-1">{selectedAudit.title}</p>
                </div>
                
                <div>
                  <label className="text-sm font-medium text-blue-600 uppercase tracking-wide">Due Date</label>
                  <p className="text-lg text-gray-900 mt-1">{format(selectedAudit.dueDate, 'EEEE, MMMM d, yyyy')}</p>
                </div>
                
                <div>
                  <label className="text-sm font-medium text-blue-600 uppercase tracking-wide">Status</label>
                  <div className="mt-1">
                    <Badge className={`${getStatusColor(selectedAudit.status)} text-sm px-3 py-1`}>
                      {selectedAudit.status.replace('-', ' ').toUpperCase()}
                    </Badge>
                  </div>
                </div>
                
                <div className="border-t border-blue-100 pt-4 mt-6">
                  <label className="text-sm font-medium text-blue-600 uppercase tracking-wide">Description</label>
                  <p className="text-gray-700 mt-2 leading-relaxed">
                    This audit ensures compliance with regulatory requirements and internal quality standards. 
                    Review includes documentation verification, process validation, and corrective action tracking.
                  </p>
                </div>
                
                <div>
                  <label className="text-sm font-medium text-blue-600 uppercase tracking-wide">Assigned To</label>
                  <p className="text-gray-900 mt-1">Quality Assurance Team</p>
                </div>
                
                <div>
                  <label className="text-sm font-medium text-blue-600 uppercase tracking-wide">Priority</label>
                  <p className="text-gray-900 mt-1">{selectedAudit.status === 'overdue' ? 'High' : 'Medium'}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-center">
              <div>
                <CalendarIcon className="h-16 w-16 mx-auto text-blue-300 mb-4" />
                <h3 className="text-lg font-semibold text-blue-800 mb-2">Select an Audit</h3>
                <p className="text-blue-600">
                  Click on any audit item in the calendar to view its details here.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}