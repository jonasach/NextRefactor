import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, AlertCircle, X, Plus, User, FileText, Settings, ChevronDown, ChevronUp } from 'lucide-react';
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, addMonths, subMonths, addYears, subYears, isSameMonth, isSameDay, isToday, addWeeks, subWeeks, addDays, subDays } from 'date-fns';
import { useArena } from '@/contexts/arena-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';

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
}

// Supplier interface
interface Supplier {
  name: string;
  guid: string;
}

type ViewMode = 'year' | 'month' | 'week' | 'day' | 'cards';


interface AuditCalendarProps {
  className?: string;
  templateGuid?: string;
}

export function AuditCalendar({ className = '', templateGuid }: AuditCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [selectedAudit, setSelectedAudit] = useState<CalendarAudit | null>(null);
  const [isDetailPanelOpen, setIsDetailPanelOpen] = useState(false);
  const [isCreatePanelOpen, setIsCreatePanelOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [createFormData, setCreateFormData] = useState({
    name: '',
    description: '',
    selectedSupplier: ''
  });
  
  // Bulk Event Creation Flyout State
  const [isBulkCreationPanelOpen, setIsBulkCreationPanelOpen] = useState(false);
  const [calendarSectionOpen, setCalendarSectionOpen] = useState(true);
  const [stepAttributesSectionOpen, setStepAttributesSectionOpen] = useState(false);
  const [bulkCreationConfig, setBulkCreationConfig] = useState({
    selectedTemplate: '',
    selectedSupplier: '',
    selectedItemCategory: '',
    createSupplierEvents: false,
    createItemEvents: false,
    selectedYears: [] as number[],
    selectedDays: [] as number[],
    selectedMonths: {
      january: false,
      february: false,
      march: false,
      april: false,
      may: false,
      june: false,
      july: false,
      august: false,
      september: false,
      october: false,
      november: false,
      december: false
    },
    // Type-ahead search states
    supplierSearchTerm: '',
    // Step attribute values
    stepAttributeValues: {} as Record<string, { value: string; random: boolean }>,
    // Product/Company context for smart sample data
    productCompanyType: ''
  });
  
  // Supplier selection state
  const [selectedSupplier, setSelectedSupplier] = useState<string>(''); // Will be set when suppliers load
  
  // Bulk Edit State
  const [isBulkEditPanelOpen, setIsBulkEditPanelOpen] = useState(false);
  const [bulkEditConfig, setBulkEditConfig] = useState({
    selectedTemplate: '',
    selectedSupplier: '',
    selectedItemCategory: '',
    editItemEvents: false,
    editSupplierEvents: false,
    selectedYears: [] as number[],
    selectedMonths: [] as number[],
    selectedDays: [] as number[],
    selectedSteps: [] as string[],
    closeEvent: false,
    supplierSearchTerm: ''
  });
  
  // Fetch suppliers from Arena API - always available for flyout
  const { data: suppliersData, isLoading: suppliersLoading } = useQuery({
    queryKey: ['/api/arena/suppliers'],
    queryFn: () => arenaGet('suppliers?limit=400'),
    staleTime: 10 * 60 * 1000, // 10 minutes
    enabled: true, // Always fetch for flyout dropdown
  });

  // Fetch all quality process templates for the dropdown
  const { data: allTemplatesData } = useQuery({
    queryKey: ['/api/arena/all-templates'],
    queryFn: () => arenaGet('settings/qualityprocesses/templates'),
    staleTime: 10 * 60 * 1000, // 10 minutes
    enabled: true, // Always fetch templates for the dropdown
  });
  
  // Transform suppliers data, alphabetize, and set default selection
  const suppliers: Supplier[] = (suppliersData?.results?.map((supplier: any) => ({
    name: supplier.name,
    guid: supplier.guid
  })) || []).sort((a: Supplier, b: Supplier) => a.name.localeCompare(b.name));
  
  // Set default supplier when suppliers load
  useEffect(() => {
    if (suppliers.length > 0 && !selectedSupplier) {
      setSelectedSupplier(suppliers[0].guid);
    }
  }, [suppliers, selectedSupplier]);
  
  // Debug logging for selected audit changes
  useEffect(() => {
    console.log('AuditCalendar: selectedAudit changed to:', selectedAudit);
  }, [selectedAudit]);
  
  // Open panel when audit is selected, close when deselected
  useEffect(() => {
    if (selectedAudit) {
      setIsDetailPanelOpen(true);
    } else {
      setIsDetailPanelOpen(false);
    }
  }, [selectedAudit]);
  
  const [draggedAudit, setDraggedAudit] = useState<CalendarAudit | null>(null);
  const [dropZoneDate, setDropZoneDate] = useState<Date | null>(null);
  const [hoveredAudit, setHoveredAudit] = useState<CalendarAudit | null>(null);
  const [hoverPosition, setHoverPosition] = useState<{ x: number; y: number } | null>(null);
  const [showTooltip, setShowTooltip] = useState(false);
  const [showContextMenu, setShowContextMenu] = useState(false);
  const [contextMenuPosition, setContextMenuPosition] = useState({ x: 0, y: 0 });
  const [contextMenuEvent, setContextMenuEvent] = useState<CalendarAudit | null>(null);
  
  // Day popup state
  const [showDayPopup, setShowDayPopup] = useState(false);
  const [selectedDayEvents, setSelectedDayEvents] = useState<CalendarAudit[]>([]);
  const [selectedDayDate, setSelectedDayDate] = useState<Date | null>(null);
  const { arenaGet, arenaPut, arenaPost, arenaDelete, setSelectedGUID } = useArena();
  const queryClient = useQueryClient();
  
  // Clear selected audit when template changes and force reload data
  useEffect(() => {
    setSelectedAudit(null);
    // Force reload the calendar data when template changes
    if (templateGuid) {
      queryClient.invalidateQueries({ 
        queryKey: ['/api/arena/qualityprocesses', templateGuid] 
      });
    }
  }, [templateGuid, queryClient]);
  
  // Get the full Arena data for the selected audit
  const getSelectedQualityProcess = () => {
    if (!selectedAudit || !qualityData?.results) return null;
    return qualityData.results.find((item: QualityProcess) => item.number === selectedAudit.id);
  };
  
  // Get the full Arena data for any audit by ID
  const getQualityProcessByAuditId = (auditId: string) => {
    if (!qualityData?.results) return null;
    return qualityData.results.find((item: QualityProcess) => item.number === auditId);
  };
  
  // Fetch quality processes from Arena API (only when template is selected)
  const endpoint = templateGuid 
    ? `qualityprocesses?limit=400&template.guid=${templateGuid}&responseview=full`
    : 'qualityprocesses?limit=400&responseview=full';
    
  const { data: qualityData, isLoading, error } = useQuery({
    queryKey: ['/api/arena/qualityprocesses', templateGuid],
    queryFn: () => arenaGet(endpoint),
    staleTime: 5 * 60 * 1000, // 5 minutes
    enabled: !!templateGuid, // Only fetch when a template is selected
  });

  // Fetch template data to get number format info
  const { data: templateData } = useQuery({
    queryKey: ['/api/arena/templates', templateGuid],
    queryFn: () => arenaGet(`settings/qualityprocesses/templates/${templateGuid}`),
    staleTime: 10 * 60 * 1000, // 10 minutes
    enabled: !!templateGuid,
  });

  // Fetch users to get valid owner GUIDs for event creation
  const { data: usersData } = useQuery({
    queryKey: ['/api/arena/users'],
    queryFn: () => arenaGet('settings/users?limit=400&offset=0'),
    staleTime: 10 * 60 * 1000, // 10 minutes
    enabled: true, // Always fetch users since owner is required
  });

  // Fetch item categories for bulk creation dropdown
  const { data: itemCategoriesData } = useQuery({
    queryKey: ['/api/arena/item-categories'],
    queryFn: () => arenaGet('settings/items/categories'),
    staleTime: 10 * 60 * 1000, // 10 minutes
    enabled: true, // Always fetch for flyout dropdown
  });

  // Fetch all step attributes from selected template
  const { data: templateStepData } = useQuery({
    queryKey: ['/api/arena/template-all-step-attributes', bulkCreationConfig.selectedTemplate],
    queryFn: async () => {
      if (!bulkCreationConfig.selectedTemplate) return null;
      const templateData = await arenaGet(`settings/qualityprocesses/templates/${bulkCreationConfig.selectedTemplate}`);
      // Get all steps with their attributes
      return templateData?.steps || [];
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
    enabled: !!bulkCreationConfig.selectedTemplate,
  });

  // Fetch items from selected category
  const { data: categoryItemsData } = useQuery({
    queryKey: ['/api/arena/category-items', bulkCreationConfig.selectedItemCategory],
    queryFn: () => {
      if (!bulkCreationConfig.selectedItemCategory) return null;
      return arenaGet(`items?limit=400&category.guid=${bulkCreationConfig.selectedItemCategory}&responseview=full`);
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    enabled: !!bulkCreationConfig.selectedItemCategory,
  });

  // Get array of valid user GUIDs for random assignment
  const availableOwners = usersData?.results?.map((user: any) => user.guid) || [];
  
  // Get array of available items from selected category
  const availableItems = categoryItemsData?.results || [];
  
  // Get array of available item categories
  const availableCategories = itemCategoriesData?.results || [];
  
  // Get all steps with attributes
  const allSteps = templateStepData || [];
  
  // Flatten all attributes from all steps for easier access
  const allStepAttributes = allSteps.flatMap((step: any, stepIndex: number) => 
    (step.attributes || []).map((attr: any) => ({
      ...attr,
      stepName: step.name,
      stepIndex: stepIndex + 1,
      stepGuid: step.guid
    }))
  );
  
  // Auto-populate step attributes with random flags when template changes
  useEffect(() => {
    if (allStepAttributes.length > 0 && bulkCreationConfig.selectedTemplate) {
      console.log('Auto-populating step attributes for template:', bulkCreationConfig.selectedTemplate);
      console.log('Found step attributes:', allStepAttributes.length);
      
      // Create initial configuration for all step attributes with random=true
      const initialStepAttributeValues = allStepAttributes.reduce((acc: Record<string, { value: string; random: boolean }>, attr: any) => {
        acc[attr.guid] = {
          value: '',
          random: true // Default to random for all attributes
        };
        return acc;
      }, {} as Record<string, { value: string; random: boolean }>);
      
      console.log('Setting initial step attribute values:', initialStepAttributeValues);
      
      setBulkCreationConfig(prev => ({
        ...prev,
        stepAttributeValues: initialStepAttributeValues
      }));
    }
  }, [allStepAttributes.length, bulkCreationConfig.selectedTemplate]);
  
  // Context-aware sample data generation based on product/company type
  const getContextualSampleTexts = (productType: string): string[] => {
    const type = productType.toLowerCase();
    
    if (type.includes('electronic') || type.includes('circuit') || type.includes('semiconductor')) {
      return [
        'PCB solder joint inspection completed',
        'Component placement verification passed',
        'Electrical test protocols verified',
        'EMC compliance documentation reviewed',
        'IC packaging quality assessed'
      ];
    } else if (type.includes('medical') || type.includes('pharmaceutical') || type.includes('healthcare')) {
      return [
        'FDA compliance documentation verified',
        'Biocompatibility testing completed',
        'Sterility validation protocols reviewed',
        'Clinical trial data assessment finished',
        'ISO 13485 audit requirements met'
      ];
    } else if (type.includes('automotive') || type.includes('vehicle') || type.includes('car')) {
      return [
        'IATF 16949 compliance verified',
        'Crash test safety validation completed',
        'Emissions testing protocols reviewed',
        'Supply chain traceability confirmed',
        'Automotive APQP milestone achieved'
      ];
    } else if (type.includes('aerospace') || type.includes('aviation') || type.includes('aircraft')) {
      return [
        'AS9100 quality standards verified',
        'Flight safety critical analysis completed',
        'FAA certification documentation reviewed',
        'Material traceability requirements met',
        'Aerospace PPAP approval obtained'
      ];
    } else if (type.includes('food') || type.includes('beverage') || type.includes('nutrition')) {
      return [
        'HACCP compliance verification completed',
        'FDA food safety inspection passed',
        'Nutritional labeling accuracy confirmed',
        'Allergen control procedures validated',
        'Shelf life testing protocols reviewed'
      ];
    } else if (type.includes('chemical') || type.includes('pharmaceutical') || type.includes('cosmetic')) {
      return [
        'Chemical safety data sheet updated',
        'Batch purity analysis completed',
        'Regulatory compliance documentation verified',
        'Toxicology assessment protocols reviewed',
        'Environmental impact study finished'
      ];
    } else {
      // Default generic quality texts
      return [
        'Quality assessment completed',
        'Standard compliance verified',
        'Process validation successful',
        'Documentation reviewed',
        'Inspection results documented'
      ];
    }
  };

  // Random value generation function with context awareness
  const generateRandomStepValue = (attr: any): string => {
    const fieldName = attr.name.toLowerCase();
    const stepName = attr.stepName?.toLowerCase() || '';
    const templateName = allTemplatesData?.results?.find((t: any) => t.guid === bulkCreationConfig.selectedTemplate)?.name?.toLowerCase() || '';
    
    // Handle dropdown fields first
    if (attr.fieldType === 'DROP_DOWN' || attr.fieldType === 'FIXED_DROP_DOWN') {
      if (attr.possibleValues && attr.possibleValues.length > 0) {
        const randomIndex = Math.floor(Math.random() * attr.possibleValues.length);
        return attr.possibleValues[randomIndex];
      }
    }
    
    // Handle boolean fields
    if (attr.fieldType === 'BOOLEAN') {
      return Math.random() > 0.5 ? 'true' : 'false';
    }
    
    // Handle number fields with context
    if (attr.fieldType === 'NUMBER' || attr.fieldType === 'POSITIVE_DOUBLE') {
      if (fieldName.includes('serial') || fieldName.includes('part number') || fieldName.includes('item')) {
        const prefixes = ['MD', 'QA', 'CAR', 'NCR', 'RMA', 'LOT'];
        const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
        return `${prefix}${String(Math.floor(Math.random() * 9000) + 1000)}`;
      } else if (fieldName.includes('quantity') || fieldName.includes('count')) {
        return String(Math.floor(Math.random() * 500) + 1);
      } else if (fieldName.includes('cost') || fieldName.includes('price')) {
        return String((Math.random() * 10000 + 100).toFixed(2));
      } else {
        return String(Math.floor(Math.random() * 100) + 1);
      }
    }
    
    // Handle text fields with intelligent context
    if (attr.fieldType === 'SINGLE_LINE_TEXT' || attr.fieldType === 'MULTI_LINE_TEXT') {
      
      // Team/Personnel fields
      if (fieldName.includes('team leader') || fieldName.includes('leader')) {
        const leaders = ['Sarah Johnson', 'Mike Chen', 'Dr. Patricia Williams', 'James Rodriguez', 'Lisa Anderson'];
        return leaders[Math.floor(Math.random() * leaders.length)];
      }
      
      if (fieldName.includes('team member') || fieldName.includes('member')) {
        const members = [
          'QA Engineer: Alex Thompson\nProcess Engineer: Maria Garcia\nSupplier Specialist: David Kim',
          'Quality Analyst: Jennifer Lee\nCompliance Officer: Robert Taylor\nManufacturing Lead: Emma Davis',
          'Senior Inspector: Carlos Mendez\nQuality Manager: Jessica Brown\nProcess Technician: Ryan O\'Connor'
        ];
        return members[Math.floor(Math.random() * members.length)];
      }
      
      if (fieldName.includes('engineer') || fieldName.includes('responsible')) {
        const engineers = ['Emily Zhang (Quality Engineer)', 'Michael Parker (Process Engineer)', 'Dr. Amanda Foster (Senior QA)'];
        return engineers[Math.floor(Math.random() * engineers.length)];
      }
      
      // Part/Serial Number fields
      if (fieldName.includes('serial') || fieldName.includes('part number') || fieldName.includes('model')) {
        const prefixes = ['MD', 'QA', 'SN', 'PN', 'LOT'];
        const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
        const nums = Array.from({length: 3}, () => String(Math.floor(Math.random() * 1000) + 100)).join(', ');
        return `${prefix}${nums}`;
      }
      
      // Problem/Issue description fields  
      if (fieldName.includes('problem') || fieldName.includes('issue') || fieldName.includes('defect') || fieldName.includes('nonconform')) {
        const capaProblems = [
          `Problem Description and Initial Assessment:

ISSUE IDENTIFICATION:
Customer complaint received regarding premature failure of MD1000-series components in field applications. Initial investigation reveals systematic quality control breakdown affecting multiple production batches manufactured between March 2024 and August 2024.

FAILURE MODE ANALYSIS:
Primary Failure Characteristics:
- Dimensional variation in critical interface dimensions (±0.005" vs ±0.002" specification)
- Surface finish degradation exceeding Ra 125μin specification (measured values 180-220μin)
- Material hardness deviation from HRC 58-62 specification (measured values HRC 52-57)
- Premature wear patterns indicating inadequate heat treatment process control

ROOT CAUSE INVESTIGATION FINDINGS:
Manufacturing Process Issues:
1. CNC machining centers #3, #7, and #12 showing tool wear beyond replacement intervals
2. Coolant contamination affecting surface finish quality in grinding operations
3. Heat treatment furnace temperature calibration drift ±25°F over 6-month period
4. Inadequate fixture design causing workpiece distortion during high-stress operations

Quality Control Gaps:
1. Incoming inspection sampling rate reduced from 10% to 2% without engineering approval
2. Statistical process control charts not updated for revised tolerance specifications
3. Final inspection checklist missing critical dimensional verification requirements
4. Operator training records show 40% of personnel certification expired

SUPPLIER IMPACT ASSESSMENT:
Affected supplier facilities include primary machining contractor (Precision Manufacturing Inc.) and secondary heat treatment provider (Thermal Processing Corp.). Supplier audit findings documented in QA-2024-087 reveal systematic quality management system deficiencies requiring immediate corrective action.

CUSTOMER IMPACT EVALUATION:
Field failure analysis indicates 2,847 potentially affected units shipped to 47 customer locations across North American region. Customer satisfaction scores declined from 4.6/5.0 to 3.2/5.0 following initial failure reports. Estimated warranty exposure $847,000 with additional service costs $156,000.

REGULATORY COMPLIANCE CONSIDERATIONS:
FDA quality system regulation compliance review initiated due to medical device application impact. ISO 13485 certification audit accelerated to verify quality management system effectiveness. Regulatory notification requirements under 21 CFR 820.198 being evaluated for mandatory reporting.`,

          `Comprehensive Defect Analysis Report:

DEFECT CHARACTERIZATION:
Surface finish anomalies identified on anodized aluminum components during final quality inspection. Defective parts exhibit pitting, discoloration, and dimensional inconsistencies affecting both aesthetic appearance and functional performance requirements.

FAILURE INVESTIGATION METHODOLOGY:
Systematic evaluation approach incorporating:
- Metallurgical analysis using scanning electron microscopy (SEM)
- Energy dispersive X-ray spectroscopy (EDS) for elemental composition
- Surface profilometry measurement for Ra/Rz specifications
- Cross-sectional examination of anodized layer thickness and uniformity

LABORATORY FINDINGS:
Chemical Analysis Results:
- Anodizing bath contamination detected: Iron content 47ppm (specification <10ppm)
- Aluminum hydroxide precipitate formation affecting surface quality
- pH variance from 1.8-2.2 specification (measured values 2.8-3.4)
- Temperature control instability ±8°C during anodizing process

Physical Properties Impact:
- Anodized layer thickness variation 15-45μm (specification 25±5μm)
- Corrosion resistance reduced by 60% in salt spray testing
- Adhesion strength decreased from 2000psi to 1200psi specification
- Surface hardness inconsistency affecting wear resistance performance

PROCESS CONTROL ASSESSMENT:
Anodizing Line Investigation:
1. Filtration system maintenance overdue by 3 months causing bath contamination
2. Temperature monitoring calibration drift affecting process consistency
3. Voltage regulation malfunction during high-production periods
4. Inadequate pre-treatment cleaning procedures allowing surface contamination

Quality Monitoring Deficiencies:
1. SPC charts not maintained for critical process parameters
2. Bath chemistry analysis frequency reduced from daily to weekly
3. Visual inspection lighting insufficient for defect detection
4. Operator training inadequate for surface quality assessment

SUPPLIER QUALITY EVALUATION:
Third-party anodizing contractor (Advanced Surface Technologies) audit reveals quality management system gaps including inadequate process documentation, insufficient preventive maintenance programs, and lack of statistical process control implementation.

CORRECTIVE ACTION REQUIREMENTS:
Immediate containment actions include 100% incoming inspection, supplier production hold, and customer notification protocol. Long-term improvements require anodizing process optimization, enhanced supplier oversight, and comprehensive quality system overhaul.`,

          `Electrical Failure Investigation Summary:

FAILURE MODE DESCRIPTION:
Intermittent electrical failures detected in circuit board assemblies during environmental stress screening and customer field installations. Failure pattern indicates systematic reliability issues requiring comprehensive root cause analysis and corrective action implementation.

FAILURE ANALYSIS METHODOLOGY:
Multi-phase investigation approach:
- Electrical performance testing under various environmental conditions
- Microsectional analysis of solder joint integrity and intermetallic formation
- Thermal cycling simulation with real-time resistance monitoring
- X-ray inspection for internal defect identification and void analysis

TECHNICAL FINDINGS:
Solder Joint Analysis:
- Brittle intermetallic compound formation exceeding 5μm thickness specification
- Thermal fatigue cracking in high-stress lead attachment points
- Void content 12-18% (specification <5%) affecting thermal and electrical conductivity
- Insufficient wetting angle indicating flux contamination or inadequate pre-heating

Component Reliability Assessment:
- Coefficient of thermal expansion mismatch between components and PCB substrate
- Inadequate component placement accuracy affecting solder joint formation
- Reflow temperature profile deviating from manufacturer specifications
- Lead-free solder alloy composition variance affecting mechanical properties

PROCESS CONTROL EVALUATION:
Surface Mount Technology (SMT) Line Analysis:
1. Reflow oven temperature profile validation overdue by 6 months
2. Solder paste storage and handling procedures not following manufacturer guidelines
3. Pick-and-place machine calibration affecting component placement accuracy
4. Nitrogen atmosphere purity below specification during reflow process

Quality Control Assessment:
1. Automated optical inspection (AOI) programming inadequate for critical solder joints
2. In-circuit testing coverage insufficient for detecting intermittent failures
3. Environmental stress screening parameters not optimized for failure detection
4. Statistical sampling plan inadequate for low-defect-rate failure modes

ENVIRONMENTAL STRESS ANALYSIS:
Accelerated life testing reveals failure acceleration factor of 2.5x under high-temperature, high-humidity conditions. Thermal shock testing demonstrates progressive degradation beginning at 200 cycles (specification requires 1000 cycles minimum).

FIELD PERFORMANCE CORRELATION:
Customer installation environments showing correlation between failure rates and ambient temperature variations exceeding ±10°C daily fluctuation. Geographic analysis indicates higher failure rates in coastal regions with elevated humidity and salt air exposure.

SUPPLIER PARTNERSHIP ASSESSMENT:
PCB assembly contractor (Electronic Manufacturing Solutions) quality management evaluation reveals process control deficiencies requiring enhanced supplier oversight, revised quality agreements, and mandatory process capability studies.`
        ];
        const generalProblems = [
          `Quality Non-Conformance Investigation:

ISSUE SUMMARY:
Quality specification deviation identified during final inspection requiring immediate containment and comprehensive corrective action. Non-conforming characteristics affect product performance and customer satisfaction requiring systematic investigation and resolution.

INSPECTION FINDINGS:
Critical Dimension Analysis:
- Dimensional measurements outside specification limits affecting fit and function
- Surface finish requirements not meeting customer specifications
- Material properties deviation from engineering requirements
- Assembly tolerances accumulating beyond acceptable limits

Quality Control Process Review:
- Inspection procedures inadequate for detecting marginal non-conformances
- Measurement system analysis revealing gage repeatability and reproducibility issues
- Inspector training and certification records showing compliance gaps
- Work instruction accuracy and completeness requiring immediate revision

CONTAINMENT ACTIONS IMPLEMENTED:
Immediate Response:
1. Production line shutdown until corrective action completion
2. All finished goods inventory segregated pending re-inspection
3. Customer notification initiated for potentially affected shipments
4. Enhanced inspection protocols activated for all subsequent production

Quality Assurance Enhancement:
1. 100% inspection implemented for critical characteristics
2. Additional inspection points established throughout production process
3. Measurement equipment calibration verification completed
4. Inspector competency assessment and re-certification initiated

IMPACT ASSESSMENT:
Production Impact:
- Manufacturing efficiency reduced 25% due to enhanced inspection requirements
- Delivery schedule delays affecting 12 customer orders
- Rework and scrap costs estimated $73,000 for affected inventory
- Labor productivity impact requiring overtime authorization

Customer Relationship Management:
- Proactive customer communication preventing complaint escalation
- Technical support response team mobilized for field assistance
- Customer satisfaction monitoring increased frequency
- Service level agreement compliance maintained through expedited corrective action

CORRECTIVE ACTION PLANNING:
Root Cause Analysis:
- Process capability study initiated for affected manufacturing operations
- Supplier quality assessment scheduled within 30 days
- Quality management system audit focusing on inspection effectiveness
- Training needs analysis for all quality personnel

Long-term Prevention:
- Statistical process control implementation for critical parameters
- Preventive maintenance program enhancement
- Quality planning integration with product development process
- Continuous improvement culture development through quality awareness training`,

          `Manufacturing Process Deviation Analysis:

PROCESS CONTROL ASSESSMENT:
Systematic evaluation of manufacturing process parameters reveals significant drift from established control limits affecting product quality and consistency. Statistical process control data indicates increasing variability requiring immediate investigation and corrective action.

PARAMETER DEVIATION ANALYSIS:
Temperature Control Issues:
- Process temperature variance ±15°C from specification (±5°C maximum allowed)
- Heating element degradation affecting zone temperature uniformity
- Thermal sensor calibration drift documented over 3-month period
- Inadequate temperature control system maintenance contributing to instability

Pressure and Flow Rate Monitoring:
- Hydraulic pressure fluctuation exceeding ±10% specification limits
- Flow rate inconsistency affecting material distribution uniformity
- System leakage contributing to pressure instability
- Inadequate preventive maintenance schedule for hydraulic components

QUALITY IMPACT EVALUATION:
Product Characteristic Variation:
- Dimensional tolerance capability index (Cpk) degraded from 1.67 to 0.89
- Surface finish consistency affected by process parameter instability
- Material properties variation exceeding specification ranges
- Assembly fit issues requiring manual adjustment increasing labor costs

Customer Quality Metrics:
- First-pass yield reduction from 97.2% to 91.4% over 6-month period
- Customer complaint rate increased 340% compared to previous year
- Return merchandise authorization requests elevated to unacceptable levels
- Customer audit findings requiring immediate corrective action response

PROCESS IMPROVEMENT REQUIREMENTS:
Equipment Reliability Enhancement:
1. Predictive maintenance program implementation for critical equipment
2. Real-time process monitoring system installation
3. Automatic process control system upgrade
4. Equipment calibration frequency optimization

Operator Training and Competency:
1. Process parameter awareness training for all production personnel
2. Statistical process control interpretation skills development
3. Problem-solving methodology training implementation
4. Quality consciousness culture development initiative

SUPPLIER INTEGRATION ASSESSMENT:
Material quality consistency evaluation reveals incoming material specification compliance requiring enhanced supplier quality agreements, increased inspection frequency, and supplier development program implementation.

REGULATORY COMPLIANCE VERIFICATION:
Quality management system assessment confirms process control requirements compliance while identifying improvement opportunities for enhanced customer satisfaction and regulatory adherence.`
        ];
        
        const problems = templateName.includes('capa') || templateName.includes('corrective') ? capaProblems : generalProblems;
        return problems[Math.floor(Math.random() * problems.length)];
      }
      
      // Root cause fields
      if (fieldName.includes('root cause') || fieldName.includes('cause')) {
        const causes = [
          'Inadequate process control parameters leading to dimensional variation exceeding specified tolerances.',
          'Insufficient incoming inspection procedures allowing non-conforming materials to enter production flow.',
          'Equipment calibration drift due to extended maintenance intervals affecting measurement accuracy.',
          'Training gap in operator procedures resulting in inconsistent application of quality standards.',
          'Environmental control deficiency affecting process stability during seasonal temperature variations.'
        ];
        return causes[Math.floor(Math.random() * causes.length)];
      }
      
      // Containment action fields
      if (fieldName.includes('containment') || fieldName.includes('immediate')) {
        const actions = [
          'Immediate 100% inspection implemented for all units in inventory. Segregation of suspect lots completed. Customer notification initiated.',
          'Production line shutdown until root cause resolution. All work-in-process quarantined pending disposition review.',
          'Enhanced incoming inspection procedures activated. Supplier hold implemented pending corrective action verification.',
          'Field service alert issued to identify affected units. Replacement parts expedited for customer installations.',
          'Temporary process monitoring increased to hourly intervals. Statistical process control limits tightened pending permanent fix.'
        ];
        return actions[Math.floor(Math.random() * actions.length)];
      }
      
      // Corrective action fields
      if (fieldName.includes('corrective') || fieldName.includes('action') || fieldName.includes('prevent')) {
        const actions = [
          'Implement revised process control plan with enhanced monitoring. Update work instructions and provide additional operator training.',
          'Establish supplier quality agreement with mandatory incoming inspection. Conduct supplier audit within 30 days.',
          'Install automated measurement system with real-time SPC monitoring. Calibrate all inspection equipment immediately.',
          'Revise maintenance schedule to include predictive monitoring. Implement condition-based maintenance protocols.',
          'Update training curriculum to include failure mode awareness. Establish competency verification for all operators.'
        ];
        return actions[Math.floor(Math.random() * actions.length)];
      }
      
      // Impact/Description fields
      if (fieldName.includes('impact') || fieldName.includes('description') || fieldName.includes('detail')) {
        const impacts = [
          'Potential field failures affecting 2,500 units shipped over 6-month period. Customer satisfaction risk requires immediate response.',
          'Production efficiency reduced by 15% due to increased inspection requirements. Delivery schedule impact being assessed.',
          'Material cost increase of $45,000 due to rework and scrap. Supplier recovery claim being prepared.',
          'Regulatory compliance concern requiring FDA notification. Quality system audit scheduled to verify effectiveness.',
          'Customer complaint escalation to executive level. Comprehensive response plan activated to restore confidence.'
        ];
        return impacts[Math.floor(Math.random() * impacts.length)];
      }
      
      // Verification/Validation fields
      if (fieldName.includes('verification') || fieldName.includes('validation') || fieldName.includes('effectiveness')) {
        const verifications = [
          'Statistical analysis of 500 units confirms process capability restored to Cpk > 1.33. Control charts demonstrate sustained stability.',
          'Third-party audit verification completed with zero findings. Supplier quality rating restored to approved status.',
          'Customer field performance data shows 99.8% reliability improvement. No additional failures reported in 90-day monitoring period.',
          'Internal quality metrics demonstrate 85% reduction in defect rate. Process control effectiveness validated through extended production run.',
          'Regulatory inspection completed with full compliance confirmation. Quality system effectiveness documented and approved.'
        ];
        return verifications[Math.floor(Math.random() * verifications.length)];
      }
      
      // Default contextual text based on company type or general quality terms
      const defaultTexts = getContextualSampleTexts(bulkCreationConfig.productCompanyType);
      return defaultTexts[Math.floor(Math.random() * defaultTexts.length)];
    }
    
    return '';
  };

  // Fetch steps data for the selected quality process
  const selectedQualityProcess = getSelectedQualityProcess();
  const { data: stepsData, isLoading: stepsLoading, error: stepsError } = useQuery({
    queryKey: ['/api/arena/steps', selectedQualityProcess?.guid],
    queryFn: () => {
      console.log('Fetching steps for quality process:', selectedQualityProcess?.guid);
      return arenaGet(`qualityprocesses/${selectedQualityProcess?.guid}/steps`);
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
    enabled: !!selectedQualityProcess?.guid,
  });

  // Transform Arena data to calendar audit format
  const transformQualityData = (data: any): CalendarAudit[] => {
    if (!data?.results) return [];
    
    return data.results.map((item: QualityProcess) => {
      const dueDate = new Date(item.targetCompletionDateTime);
      const completedDate = item.completedDateTime ? new Date(item.completedDateTime) : undefined;
      const now = new Date();
      
      // Determine status based on Arena data, step progress, and dates
      let calendarStatus = 'pending';
      if (item.status === 'COMPLETED') {
        calendarStatus = 'completed';
      } else if (item.status === 'IN_PROGRESS' || item.status === 'ACTIVE') {
        calendarStatus = 'in-progress';
      } else if (dueDate < now && item.status !== 'COMPLETED') {
        calendarStatus = 'overdue';
      }
      
      // Override status to 'in-progress' if step 1 is complete but overall process isn't complete
      // We can detect this by checking if currentStep is not the first step (assuming it progresses sequentially)
      if (item.status !== 'COMPLETED' && item.currentStep?.name && item.currentStep.name !== 'Initiate') {
        calendarStatus = 'in-progress';
      }
      
      return {
        id: item.number,
        name: item.name,
        title: item.description || item.name,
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
  const handleDrop = async (targetDate: Date, e: React.DragEvent) => {
    e.preventDefault();
    if (draggedAudit && !isSameDay(draggedAudit.dueDate, targetDate)) {
      try {
        // Find the quality process to get its GUID
        const qualityProcess = qualityData.results.find((item: QualityProcess) => item.number === draggedAudit.id);
        if (!qualityProcess) {
          console.error('Quality process not found for audit:', draggedAudit.id);
          return;
        }

        console.log(`Updating audit ${draggedAudit.id} (${qualityProcess.guid}) to ${format(targetDate, 'yyyy-MM-dd')}`);
        
        // Optimistic update: Update the local cache immediately for instant UI feedback
        const queryKey = ['/api/arena/qualityprocesses', templateGuid];
        queryClient.setQueryData(queryKey, (oldData: any) => {
          if (!oldData?.results) return oldData;
          
          return {
            ...oldData,
            results: oldData.results.map((item: QualityProcess) => 
              item.guid === qualityProcess.guid 
                ? { ...item, targetCompletionDateTime: targetDate.toISOString() }
                : item
            )
          };
        });

        // Update the target completion date via Arena API
        const updateData = {
          targetCompletionDateTime: targetDate.toISOString().split('T')[0]
        };
        
        // Make API call in background - don't block UI
        arenaPut(`qualityprocesses/${qualityProcess.guid}`, updateData)
          .then(() => {
            console.log('Successfully updated target completion date');
          })
          .catch((error) => {
            console.error('Failed to update audit date:', error);
            // Revert optimistic update on error
            queryClient.invalidateQueries({ queryKey });
            alert('Failed to update event date. Changes have been reverted.');
          });
        
      } catch (error) {
        console.error('Failed to update audit date:', error);
        alert('Failed to update event date. Please try again.');
      }
    }
    setDraggedAudit(null);
    setDropZoneDate(null);
  };

  // Handle drag end
  const handleDragEnd = () => {
    setDraggedAudit(null);
    setDropZoneDate(null);
  };

  // Hover handlers for tooltip
  const handleMouseEnter = (audit: CalendarAudit, event: React.MouseEvent) => {
    console.log('Mouse enter triggered for:', audit.id);
    const rect = event.currentTarget.getBoundingClientRect();
    setHoveredAudit(audit);
    setHoverPosition({ 
      x: rect.left + rect.width / 2, 
      y: rect.top - 10 
    });
    setTimeout(() => {
      console.log('Showing tooltip for:', audit.id);
      setShowTooltip(true);
    }, 100);
  };

  const handleMouseLeave = () => {
    console.log('Mouse leave triggered');
    setHoveredAudit(null);
    setHoverPosition(null);
    setShowTooltip(false);
  };

  // Handle right-click context menu
  const handleContextMenu = (e: React.MouseEvent, audit: CalendarAudit) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenuPosition({ x: e.clientX, y: e.clientY });
    setContextMenuEvent(audit);
    setShowContextMenu(true);
  };

  // Handle day cell click to show all events for that day
  const handleDayClick = (date: Date, dayAudits: CalendarAudit[], event: React.MouseEvent) => {
    // Don't show popup if clicking on an event card
    const target = event.target as HTMLElement;
    if (target.closest('[data-event-card]')) {
      return;
    }
    
    // Stop the event from bubbling to prevent immediate closure by document click listener
    event.preventDefault();
    event.stopPropagation();
    
    setSelectedDayDate(date);
    setSelectedDayEvents(dayAudits);
    setShowDayPopup(true);
    
    // Close context menu if open
    setShowContextMenu(false);
  };

  // Close context menu and day popup when clicking elsewhere
  useEffect(() => {
    const handleClickOutside = () => {
      setShowContextMenu(false);
      setShowDayPopup(false);
    };
    
    if (showContextMenu || showDayPopup) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [showContextMenu, showDayPopup]);

  // Delete quality process
  const deleteQualityProcess = async (audit: CalendarAudit) => {
    if (!audit) return;
    
    // Find the quality process by audit ID
    const qualityProcess = qualityData?.results?.find((item: QualityProcess) => item.number === audit.id);
    if (!qualityProcess) {
      console.error('Could not find quality process for audit:', audit.id);
      return;
    }

    try {
      console.log(`Deleting quality process: ${audit.id} (${qualityProcess.guid})`);
      const deleteResponse = await arenaDelete(`qualityprocesses/${qualityProcess.guid}`);
      console.log(`Delete response:`, deleteResponse);
      
      // Refresh the calendar data
      queryClient.invalidateQueries({ 
        queryKey: ['/api/arena/qualityprocesses', templateGuid] 
      });
      
      // Close any open panels if this was the selected audit
      if (selectedAudit?.id === audit.id) {
        setSelectedAudit(null);
      }
      
      console.log(`Successfully deleted quality process: ${audit.id}`);
    } catch (error) {
      console.error(`Failed to delete quality process: ${audit.id}`, error);
      console.error(`Error details:`, JSON.stringify(error, null, 2));
    } finally {
      setShowContextMenu(false);
    }
  };

  // Close/Complete quality process
  const closeQualityProcess = async (audit: CalendarAudit) => {
    if (!audit) return;
    
    // Find the quality process by audit ID
    const qualityProcess = qualityData?.results?.find((item: QualityProcess) => item.number === audit.id);
    if (!qualityProcess) {
      console.error('Could not find quality process for audit:', audit.id);
      return;
    }

    try {
      console.log(`Closing quality process: ${audit.id} (${qualityProcess.guid})`);
      
      const closePayload = {
        qualityProcess: {
          guid: qualityProcess.guid
        },
        complete: true,
        comment: `${audit.id} has been resolved.`
      };
      
      const closeResponse = await arenaPost('qualityprocesses/statuschanges', closePayload);
      console.log(`Close response:`, closeResponse);
      
      // Refresh the calendar data
      queryClient.invalidateQueries({ 
        queryKey: ['/api/arena/qualityprocesses', templateGuid] 
      });
      
      // Close any open panels if this was the selected audit
      if (selectedAudit?.id === audit.id) {
        setSelectedAudit(null);
      }
      
      console.log(`Successfully closed quality process: ${audit.id}`);
    } catch (error) {
      console.error(`Failed to close quality process: ${audit.id}`, error);
      console.error(`Error details:`, JSON.stringify(error, null, 2));
    } finally {
      setShowContextMenu(false);
    }
  };

  // Handle bulk edit - close selected steps for matching events
  const handleBulkEdit = async () => {
    if (bulkEditConfig.selectedSteps.length === 0 && !bulkEditConfig.closeEvent) {
      alert('Please select at least one step to close or choose "Close Event".');
      return;
    }
    
    const results = [];
    const errors = [];
    
    console.log('Starting bulk edit with criteria:', bulkEditConfig);
    console.log(`Will process ${bulkEditConfig.selectedSteps.length} steps in sequence:`, bulkEditConfig.selectedSteps);
    
    // Use the qualityData (events for the selected template) from navigation
    // Filter these events based on the bulk edit criteria
    const allEventsForTemplate = qualityData?.results || [];
    
    const matchingEvents = allEventsForTemplate.filter((qualityProcess: QualityProcess) => {
      // Year filter
      if (bulkEditConfig.selectedYears.length > 0) {
        const eventYear = new Date(qualityProcess.targetCompletionDateTime).getFullYear();
        if (!bulkEditConfig.selectedYears.includes(eventYear)) {
          return false;
        }
      }
      
      // Month filter
      if (bulkEditConfig.selectedMonths.length > 0) {
        const eventMonth = new Date(qualityProcess.targetCompletionDateTime).getMonth() + 1; // getMonth() is 0-based
        if (!bulkEditConfig.selectedMonths.includes(eventMonth)) {
          return false;
        }
      }
      
      // Day filter
      if (bulkEditConfig.selectedDays.length > 0) {
        const eventDay = new Date(qualityProcess.targetCompletionDateTime).getDate();
        if (!bulkEditConfig.selectedDays.includes(eventDay)) {
          return false;
        }
      }
      
      // TODO: Add item and supplier filtering logic when needed
      
      return true;
    });
    
    console.log(`Found ${matchingEvents.length} events matching criteria`);
    
    if (matchingEvents.length === 0) {
      alert('No events match the selected criteria.');
      return;
    }
    
    // Handle Close Event option (complete entire process)
    if (bulkEditConfig.closeEvent) {
      console.log(`\n--- Closing ${matchingEvents.length} events entirely ---`);
      
      for (const qualityProcess of matchingEvents) {
        try {
          console.log(`Closing entire event ${qualityProcess.number}`);
          
          const response = await arenaPost('qualityprocesses/statuschanges', {
            qualityProcess: {
              guid: qualityProcess.guid
            },
            complete: true,
            comment: `${qualityProcess.number} has been resolved via bulk close.`
          });
          
          console.log(`Successfully closed entire event ${qualityProcess.number}:`, response);
          
          results.push({
            eventId: qualityProcess.number,
            step: 'Complete Event',
            stepIteration: 1,
            success: true
          });
          
          // Small delay between requests
          await new Promise(resolve => setTimeout(resolve, 200));
          
        } catch (error) {
          console.error(`Error closing event ${qualityProcess.number}:`, error);
          errors.push(`Failed to close ${qualityProcess.number}: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
      }
    } else {
      // Process multiple steps sequentially - advance events through all selected steps
      const allEvents = [...matchingEvents]; // Work with a copy
      
      for (let stepIndex = 0; stepIndex < bulkEditConfig.selectedSteps.length; stepIndex++) {
        const targetStepName = bulkEditConfig.selectedSteps[stepIndex];
        console.log(`\n--- Processing step ${stepIndex + 1}/${bulkEditConfig.selectedSteps.length}: ${targetStepName} ---`);
        
        // Find events currently at this step
        const eventsAtCurrentStep = allEvents.filter(qp => 
          qp.currentStep && qp.currentStep.name === targetStepName
        );
        
        console.log(`Found ${eventsAtCurrentStep.length} events currently at step "${targetStepName}"`);
        
        // Process each event at this step
        for (const qualityProcess of eventsAtCurrentStep) {
          try {
            console.log(`Processing event ${qualityProcess.number} at step "${targetStepName}"`);
            
            const response = await arenaPost('qualityprocesses/statuschanges', {
              qualityProcess: {
                guid: qualityProcess.guid,
                step: {
                  guid: qualityProcess.currentStep.guid
                }
              },
              complete: true,
              comment: `Stage ${qualityProcess.currentStep.name} has been completed for ${qualityProcess.number} via bulk edit (step ${stepIndex + 1}/${bulkEditConfig.selectedSteps.length}).`
            });
            
            console.log(`Successfully closed stage for ${qualityProcess.number}:`, response);
            
            // Update the event's current step in our local copy for next iteration
            if (response.qualityProcess && response.qualityProcess.currentStep) {
              qualityProcess.currentStep = response.qualityProcess.currentStep;
            }
            
            results.push({
              eventId: qualityProcess.number,
              step: targetStepName,
              stepIteration: stepIndex + 1,
              success: true
            });
            
            // Small delay between requests
            await new Promise(resolve => setTimeout(resolve, 200));
            
          } catch (error) {
            console.error(`Error processing event ${qualityProcess.number} for step ${targetStepName}:`, error);
            errors.push(`Failed to process ${qualityProcess.number} at step ${targetStepName}: ${error instanceof Error ? error.message : 'Unknown error'}`);
          }
        }
        
        // Pause between step iterations to allow Arena to process
        if (stepIndex < bulkEditConfig.selectedSteps.length - 1) {
          console.log(`Waiting 2 seconds before processing next step...`);
          await new Promise(resolve => setTimeout(resolve, 2000));
        }
      }
    }
    
    // Refresh the calendar data after bulk operations
    queryClient.invalidateQueries({ 
      queryKey: ['/api/arena/qualityprocesses', templateGuid] 
    });
    
    // Show results
    const successCount = results.filter(r => r.success).length;
    const summary = `Bulk Edit Complete:\\n✅ ${successCount} events processed successfully\\n❌ ${results.filter(r => !r.success).length} skipped (wrong step)\\n${errors.length > 0 ? `💥 ${errors.length} errors` : ''}`;
    
    console.log('Bulk edit results:', { results, errors });
    alert(summary);
    
    // Close the flyout
    setIsBulkEditPanelOpen(false);
    
    // Reset config
    setBulkEditConfig({
      selectedTemplate: '',
      selectedSupplier: '',
      selectedItemCategory: '',
      editItemEvents: false,
      editSupplierEvents: false,
      selectedYears: [],
      selectedMonths: [],
      selectedDays: [],
      selectedSteps: [],
      closeEvent: false,
      supplierSearchTerm: ''
    });
  };

  // Close/Complete current stage only
  const closeCurrentStage = async (audit: CalendarAudit) => {
    if (!audit) return;
    
    // Find the quality process by audit ID
    const qualityProcess = qualityData?.results?.find((item: QualityProcess) => item.number === audit.id);
    if (!qualityProcess) {
      console.error('Could not find quality process for audit:', audit.id);
      return;
    }

    try {
      console.log(`Closing current stage for quality process: ${audit.id} (${qualityProcess.guid})`);
      
      const closeStagePayload = {
        qualityProcess: {
          guid: qualityProcess.guid,
          step: {
            guid: qualityProcess.currentStep?.guid
          }
        },
        complete: true,
        comment: `Stage ${qualityProcess.currentStep?.name} has been completed for ${audit.id}.`
      };
      
      const closeResponse = await arenaPost('qualityprocesses/statuschanges', closeStagePayload);
      console.log(`Close stage response:`, closeResponse);
      
      // Refresh the calendar data
      queryClient.invalidateQueries({ 
        queryKey: ['/api/arena/qualityprocesses', templateGuid] 
      });
      
      console.log(`Successfully closed current stage for quality process: ${audit.id}`);
    } catch (error) {
      console.error(`Failed to close current stage for quality process: ${audit.id}`, error);
      console.error(`Error details:`, JSON.stringify(error, null, 2));
    } finally {
      setShowContextMenu(false);
    }
  };

  // Helper function to avoid weekends by moving to Friday or Monday
  const avoidWeekends = (date: Date): Date => {
    const day = date.getDay(); // 0 = Sunday, 6 = Saturday
    
    if (day === 0) { // Sunday -> move to Monday
      return addDays(date, 1);
    } else if (day === 6) { // Saturday -> move to Friday
      return subDays(date, 1);
    }
    
    return date; // Weekday, no change needed
  };

  // Create events from flyout configuration
  const createEventsFromFlyout = async () => {
    if (!bulkCreationConfig.selectedTemplate) {
      alert('Please select a template first.');
      return;
    }

    const selectedTemplate = allTemplatesData?.results?.find(
      (template: QualityTemplate) => template.guid === bulkCreationConfig.selectedTemplate
    );
    
    if (!selectedTemplate) {
      alert('Selected template not found.');
      return;
    }

    // Get selected months, years, and days
    const selectedMonthNames = Object.entries(bulkCreationConfig.selectedMonths)
      .filter(([_, isSelected]) => isSelected)
      .map(([monthKey, _]) => monthKey);
      
    if (selectedMonthNames.length === 0) {
      alert('Please select at least one month.');
      return;
    }
    
    if (bulkCreationConfig.selectedYears.length === 0) {
      alert('Please select at least one year.');
      return;
    }
    
    if (bulkCreationConfig.selectedDays.length === 0) {
      alert('Please select at least one day.');
      return;
    }

    try {
      const events = [];
      
      // Create events for each combination of year, month, and day
      for (const year of bulkCreationConfig.selectedYears) {
        for (const monthKey of selectedMonthNames) {
          for (const day of bulkCreationConfig.selectedDays) {
            const monthMap: Record<string, number> = {
              january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
              july: 6, august: 7, september: 8, october: 9, november: 10, december: 11
            };
            
            const monthIndex = monthMap[monthKey];
            let eventDate = new Date(year, monthIndex, day);
            
            // Avoid weekends by moving to Friday or Monday
            eventDate = avoidWeekends(eventDate);
            
            const dateString = format(eventDate, 'yyyy-MM-dd');
        
            // Determine event naming and affected entities
            let eventName = '';
            let eventDescription = '';
            let affectedEntity = null;
            
            // Priority: If items are selected, create item event by randomly selecting from category
            if (bulkCreationConfig.createItemEvents && bulkCreationConfig.selectedItemCategory && availableItems.length > 0) {
              // Randomly select an item from the category
              const randomItem = availableItems[Math.floor(Math.random() * availableItems.length)];
              if (randomItem) {
                eventName = `${selectedTemplate.name}:${eventDate.getFullYear()}:${monthKey}:${eventDate.getDate()} of ${randomItem.name}`;
                eventDescription = `Quality process for item ${randomItem.number} (${randomItem.name}) scheduled for ${format(eventDate, 'MMMM d, yyyy')}.`;
                affectedEntity = { affectedItem: randomItem };
              }
            }
            // Otherwise, if suppliers are selected, create supplier event
            else if (bulkCreationConfig.createSupplierEvents && bulkCreationConfig.selectedSupplier) {
              const selectedSupplier = suppliers.find(supplier => supplier.guid === bulkCreationConfig.selectedSupplier);
              if (selectedSupplier) {
                eventName = `${selectedTemplate.name}:${eventDate.getFullYear()}:${monthKey}:${eventDate.getDate()} of ${selectedSupplier.name}`;
                eventDescription = `Quality process for supplier ${selectedSupplier.name} scheduled for ${format(eventDate, 'MMMM d, yyyy')}.`;
                affectedEntity = { affectedSupplier: selectedSupplier };
              }
            }
            // Otherwise, create generic event without affected entities
            else {
              eventName = `${selectedTemplate.name}:${eventDate.getFullYear()}:${monthKey}:${eventDate.getDate()}`;
              eventDescription = `Quality process scheduled for ${format(eventDate, 'MMMM d, yyyy')}.`;
              affectedEntity = null;
            }
            
            // Add the event
            events.push({
              name: eventName,
              description: eventDescription,
              date: dateString,
              ...(affectedEntity || {})
            });
          }
        }
      }
      
      if (events.length === 0) {
        alert('No events to create. Please select at least one month.');
        return;
      }
      
      // Create each event
      for (const event of events) {
        // Try different users until one works for creating quality processes
        console.log('Bulk simple - Available owners:', availableOwners);
        if (availableOwners.length === 0) {
          throw new Error('No users available - owner is required for quality processes');
        }
        
        let randomOwnerGuid = null;
        let userAttempts = 0;
        const maxUserAttempts = Math.min(3, availableOwners.length); // Try up to 3 different users
        
        while (!randomOwnerGuid && userAttempts < maxUserAttempts) {
          randomOwnerGuid = availableOwners[Math.floor(Math.random() * availableOwners.length)];
          userAttempts++;
        }
        
        console.log('Bulk simple - Selected random owner GUID:', randomOwnerGuid);
          
        const newEvent = {
          description: event.description,
          name: event.name,
          owner: {
            guid: randomOwnerGuid
          },
          template: {
            guid: bulkCreationConfig.selectedTemplate,
            numberFormat: selectedTemplate?.numberFormats?.[0] ? {
              prefix: {
                guid: selectedTemplate.numberFormats[0].prefixes?.[0]?.guid
              }
            } : undefined
          },
          type: "Critical",
          targetCompletionDateTime: event.date
        };
        
        console.log('Bulk simple - About to create event with payload:', JSON.stringify(newEvent, null, 2));
        
        // Create the event
        const createdEvent = await arenaPost('qualityprocesses', newEvent);
        console.log(`Created event: ${event.name}`);
        
        // Add affected items/suppliers if event was created successfully
        if (createdEvent?.guid) {
          const stepGuid = createdEvent.currentStep?.guid;
          if (stepGuid) {
            // Add affected item if this is an item event
            if ('affectedItem' in event && event.affectedItem) {
              const itemPayloads = [
                // Try 1: Based on API error message structure
                { 
                  affected: { 
                    guid: event.affectedItem.guid 
                  } 
                },
                // Try 2: Nested structure with item reference
                { 
                  item: { 
                    guid: event.affectedItem.guid 
                  } 
                },
                // Try 3: Direct GUID only
                { guid: event.affectedItem.guid },
                // Try 4: With explicit item field
                { itemGuid: event.affectedItem.guid }
              ];
              
              let itemAdded = false;
              for (let i = 0; i < itemPayloads.length && !itemAdded; i++) {
                try {
                  console.log(`Trying item payload ${i + 1}:`, JSON.stringify(itemPayloads[i]));
                  await arenaPost(`qualityprocesses/${createdEvent.guid}/steps/${stepGuid}/affected`, itemPayloads[i]);
                  console.log(`Added item ${event.affectedItem.number} to event ${event.name} with payload ${i + 1}`);
                  itemAdded = true;
                } catch (error) {
                  console.log(`Item payload ${i + 1} failed:`, error);
                }
              }
              
              if (!itemAdded) {
                console.log(`All item payload attempts failed for ${event.affectedItem.number}`);
              }
            }
            
            // Add affected supplier if this is a supplier event
            if ('affectedSupplier' in event && event.affectedSupplier) {
              const supplierPayloads = [
                // Try 1: Based on API error message structure
                { 
                  affected: { 
                    guid: event.affectedSupplier.guid 
                  } 
                },
                // Try 2: Nested structure with supplier reference
                { 
                  supplier: { 
                    guid: event.affectedSupplier.guid 
                  } 
                },
                // Try 3: Direct GUID only
                { guid: event.affectedSupplier.guid },
                // Try 4: With explicit supplier field
                { supplierGuid: event.affectedSupplier.guid }
              ];
              
              let supplierAdded = false;
              for (let i = 0; i < supplierPayloads.length && !supplierAdded; i++) {
                try {
                  console.log(`Trying supplier payload ${i + 1}:`, JSON.stringify(supplierPayloads[i]));
                  await arenaPost(`qualityprocesses/${createdEvent.guid}/steps/${stepGuid}/affected`, supplierPayloads[i]);
                  console.log(`Added supplier ${event.affectedSupplier.name} to event ${event.name} with payload ${i + 1}`);
                  supplierAdded = true;
                } catch (error) {
                  console.log(`Supplier payload ${i + 1} failed:`, error);
                }
              }
              
              if (!supplierAdded) {
                console.log(`All supplier payload attempts failed for ${event.affectedSupplier.name}`);
              }
            }
          }
        }
        
        // Update all step attributes if any are configured
        console.log(`Flyout - Checking all step attributes for event ${event.name}:`);
        console.log(`Flyout - Created event GUID:`, createdEvent?.guid);
        console.log(`Flyout - Template steps (length: ${allSteps.length}):`, allSteps);
        console.log(`Flyout - Bulk config step attribute values:`, bulkCreationConfig.stepAttributeValues);
        console.log(`Flyout - All step attributes (length: ${allStepAttributes.length}):`, allStepAttributes);
        
        console.log(`Flyout - Current step from created event:`, createdEvent.currentStep);
        
        if (createdEvent?.guid && createdEvent.currentStep?.guid && allSteps.length > 0) {
          console.log(`Flyout - Starting step advancement and population for event ${event.name}`);
          
          // Track the current step as we advance through the workflow
          let currentEventStepGuid = createdEvent.currentStep.guid;
          let currentEventStepName = createdEvent.currentStep.name;
          
          // Process each step in order
          for (let stepIndex = 0; stepIndex < allSteps.length; stepIndex++) {
            const templateStep = allSteps[stepIndex];
            console.log(`Flyout - Processing step ${stepIndex + 1}/${allSteps.length}: ${templateStep.name}`);
            
            // Check if this is the current step (by name matching)
            if (templateStep.name !== currentEventStepName) {
              console.log(`Flyout - Skipping step ${templateStep.name} - not current step (${currentEventStepName})`);
              continue;
            }
            
            // Find attributes for this step
            const stepSpecificAttributesToUpdate = Object.entries(bulkCreationConfig.stepAttributeValues)
              .filter(([attrGuid, config]) => {
                const attribute = allStepAttributes.find((attr: any) => attr.guid === attrGuid);
                return attribute && attribute.stepGuid === templateStep.guid && ((config.value && config.value.trim() !== '') || (config.random ?? true));
              })
              .map(([attrGuid, config]) => {
                const attribute = allStepAttributes.find((attr: any) => attr.guid === attrGuid);
                if (!attribute) return null;
                
                // Use random value if checkbox is checked (default), otherwise use the entered value
                const value = (config.random ?? true) ? 
                  generateRandomStepValue(attribute) : 
                  config.value;
                
                return {
                  apiName: attribute.apiName,
                  fieldType: attribute.fieldType,
                  guid: attribute.guid,
                  name: attribute.name,
                  value: value || ''
                };
              })
              .filter(Boolean);
            
            // Update step attributes if any exist
            if (stepSpecificAttributesToUpdate.length > 0) {
              try {
                const updatePayload = {
                  attributes: stepSpecificAttributesToUpdate
                };
                console.log(`Flyout - Updating step ${templateStep.name} (${stepIndex + 1}/${allSteps.length}) attributes for event ${event.name}:`, updatePayload);
                await arenaPut(`qualityprocesses/${createdEvent.guid}/steps/${currentEventStepGuid}`, updatePayload);
                console.log(`Flyout - Successfully updated step ${templateStep.name} attributes for event ${event.name}`);
              } catch (error) {
                console.log(`Flyout - Failed to update step ${templateStep.name} attributes for event ${event.name}:`, error);
              }
            } else {
              console.log(`Flyout - No attributes to update for step ${templateStep.name}`);
            }
            
            // Advance to next step (unless this is the last step)
            if (stepIndex < allSteps.length - 1) {
              try {
                const advancePayload = {
                  qualityProcess: {
                    guid: createdEvent.guid,
                    step: {
                      guid: currentEventStepGuid
                    }
                  },
                  complete: true,
                  comment: `Step ${templateStep.name} completed automatically by bulk creation.`
                };
                
                console.log(`Flyout - Advancing from step ${templateStep.name} to next step for event ${event.name}`);
                const advanceResponse = await arenaPost('qualityprocesses/statuschanges', advancePayload);
                console.log(`Flyout - Successfully advanced step for event ${event.name}:`, advanceResponse);
                
                // Update current step info for next iteration (if response contains next step info)
                if (advanceResponse?.qualityProcess?.currentStep) {
                  currentEventStepGuid = advanceResponse.qualityProcess.currentStep.guid;
                  currentEventStepName = advanceResponse.qualityProcess.currentStep.name;
                  console.log(`Flyout - Next step is: ${currentEventStepName} (${currentEventStepGuid})`);
                } else {
                  // Fallback: use template step order
                  const nextTemplateStep = allSteps[stepIndex + 1];
                  currentEventStepName = nextTemplateStep.name;
                  console.log(`Flyout - Using template fallback for next step: ${currentEventStepName}`);
                }
                
              } catch (error: any) {
                console.log(`Flyout - Failed to advance step ${templateStep.name} for event ${event.name}:`, error);
                
                // The error might be caught earlier in the Arena API wrapper, check for 3167 in the step name or try approval for sign-off steps
                const isSignOffStep = templateStep.name.toLowerCase().includes('signoff') || templateStep.name.toLowerCase().includes('sign-off');
                
                if (isSignOffStep) {
                  console.log(`Flyout - Attempting approval for sign-off step ${templateStep.name}`);
                  
                  try {
                    // First, get the available approvers for this step
                    console.log(`Flyout - Getting approvers for step ${templateStep.name}`);
                    const approversResponse = await arenaGet(`qualityprocesses/${createdEvent.guid}/steps/${currentEventStepGuid}/decisions`);
                    console.log(`Flyout - Available approvers:`, approversResponse);
                    
                    if (approversResponse && approversResponse.results && approversResponse.results.length > 0) {
                      console.log(`Flyout - Found ${approversResponse.results.length} approvers for step ${templateStep.name}`);
                      
                      // Submit approval for ALL approvers (since decisionType is ALL_REQUIRED)
                      for (let i = 0; i < approversResponse.results.length; i++) {
                        const approverDecision = approversResponse.results[i];
                        console.log(`Flyout - Processing approver ${i + 1}/${approversResponse.results.length}:`, approverDecision);
                        
                        // Submit approval using the specific approver's decision GUID
                        const approvalPayload = {
                          decision: "APPROVED",
                          comments: "Approved automatically by bulk creation process"
                        };
                        
                        console.log(`Flyout - Submitting approval for approver ${i + 1}:`);
                        console.log(`Flyout - Approval URL: qualityprocesses/${createdEvent.guid}/steps/${currentEventStepGuid}/decisions/${approverDecision.guid}`);
                        console.log(`Flyout - Approval payload:`, JSON.stringify(approvalPayload, null, 2));
                        const approvalResponse = await arenaPut(`qualityprocesses/${createdEvent.guid}/steps/${currentEventStepGuid}/decisions/${approverDecision.guid}`, approvalPayload);
                        console.log(`Flyout - Successfully approved step ${templateStep.name} by approver ${i + 1}:`, approvalResponse);
                        
                        // Small delay between approvals
                        await new Promise(resolve => setTimeout(resolve, 200));
                      }
                      
                      // After all approvals, wait a moment then check the step status
                      console.log(`Flyout - Waiting 2 seconds for Arena to process approval...`);
                      await new Promise(resolve => setTimeout(resolve, 2000));
                      
                      console.log(`Flyout - Checking step decisions status after approval`);
                      const decisionsCheckResponse = await arenaGet(`qualityprocesses/${createdEvent.guid}/steps/${currentEventStepGuid}/decisions`);
                      console.log(`Flyout - Decisions status after approval:`, decisionsCheckResponse);
                      
                      console.log(`Flyout - Getting updated quality process state after approval processing`);
                      const updatedProcessResponse = await arenaGet(`qualityprocesses/${createdEvent.guid}`);
                      console.log(`Flyout - Updated process state after approval:`, updatedProcessResponse);
                      
                      // Check if the step advanced automatically after processing time
                      if (updatedProcessResponse?.currentStep?.guid !== currentEventStepGuid) {
                        // Step advanced automatically
                        currentEventStepGuid = updatedProcessResponse.currentStep.guid;
                        currentEventStepName = updatedProcessResponse.currentStep.name;
                        console.log(`Flyout - Step automatically advanced to: ${currentEventStepName} (${currentEventStepGuid})`);
                      } else {
                        console.log(`Flyout - Step still did not advance after approval and wait time.`);
                        console.log(`Flyout - TEMP FIX: Try complete then open for first step after approval`);
                        
                        // First, get the actual event step GUIDs from the created event
                        console.log(`Flyout - Getting actual step GUIDs from created event`);
                        const eventStepsResponse = await arenaGet(`qualityprocesses/${createdEvent.guid}/steps`);
                        console.log(`Flyout - Event steps response:`, eventStepsResponse);
                        
                        if (eventStepsResponse && eventStepsResponse.results) {
                          // Get only the FIRST step after approval (Root Cause Analysis)
                          const nextTemplateStep = allSteps[stepIndex + 1];
                          
                          if (nextTemplateStep) {
                            console.log(`Flyout - Next template step after approval: ${nextTemplateStep.name}`);
                            
                            // Find the actual event step that matches this template step by name
                            const eventStep = eventStepsResponse.results.find((s: any) => s.name === nextTemplateStep.name);
                            
                            if (eventStep) {
                              try {
                                console.log(`Flyout - Step 1: COMPLETE ${nextTemplateStep.name} with event GUID: ${eventStep.guid}`);
                                
                                // Step 1: Complete the step
                                const completePayload = {
                                  qualityProcess: {
                                    guid: createdEvent.guid,
                                    step: {
                                      guid: eventStep.guid
                                    }
                                  },
                                  complete: true,
                                  comment: `Step ${nextTemplateStep.name} completed to advance workflow.`
                                };
                                
                                const completeResponse = await arenaPost('qualityprocesses/statuschanges', completePayload);
                                console.log(`Flyout - Complete result for ${nextTemplateStep.name}:`, completeResponse);
                                
                                // Small delay
                                await new Promise(resolve => setTimeout(resolve, 500));
                                
                                console.log(`Flyout - Step 2: OPEN ${nextTemplateStep.name} with same event GUID: ${eventStep.guid}`);
                                
                                // Step 2: Open the same step
                                const openPayload = {
                                  qualityProcess: {
                                    guid: createdEvent.guid,
                                    step: {
                                      guid: eventStep.guid
                                    }
                                  },
                                  complete: false,
                                  comment: `Step ${nextTemplateStep.name} reopened to make it current step.`
                                };
                                
                                const openResponse = await arenaPost('qualityprocesses/statuschanges', openPayload);
                                console.log(`Flyout - Open result for ${nextTemplateStep.name}:`, openResponse);
                                
                                // Check if this made it the current step
                                const checkProcessResponse = await arenaGet(`qualityprocesses/${createdEvent.guid}`);
                                console.log(`Flyout - Process state after complete+open:`, checkProcessResponse);
                                
                              } catch (completeOpenError) {
                                console.log(`Flyout - Complete+Open failed for ${nextTemplateStep.name}:`, completeOpenError);
                              }
                            } else {
                              console.log(`Flyout - Could not find event step for template step: ${nextTemplateStep.name}`);
                            }
                          } else {
                            console.log(`Flyout - No next step found after approval`);
                          }
                        } else {
                          console.log(`Flyout - Could not get event steps for complete+open`);
                        }
                        
                        console.log(`Flyout - Finished attempting to force complete all remaining steps`);
                        break; // Exit the main step processing loop since we tried to complete everything
                      }
                      
                    } else {
                      console.log(`Flyout - No approvers found for step ${templateStep.name}, skipping approval`);
                      break; // Stop processing if no approvers available
                    }
                    
                  } catch (approvalError) {
                    console.log(`Flyout - Failed to approve step ${templateStep.name} for event ${event.name}:`, approvalError);
                    break; // Stop advancing if approval also fails
                  }
                } else {
                  break; // Stop advancing for other types of errors
                }
              }
            }
            
            // Small delay between step operations
            await new Promise(resolve => setTimeout(resolve, 200));
          }
          
          console.log(`Flyout - Completed processing all steps for event ${event.name}`);
        }
        
        // Small delay between requests
        await new Promise(resolve => setTimeout(resolve, 300));
      }
      
      // Set the selected template as active to populate the calendar
      setSelectedGUID(bulkCreationConfig.selectedTemplate);
      
      // Refresh calendar after all events are created with the new template
      queryClient.invalidateQueries({ 
        queryKey: ['/api/arena/qualityprocesses', bulkCreationConfig.selectedTemplate] 
      });
      
      // Close flyout and show success message
      setIsBulkCreationPanelOpen(false);
      alert(`Successfully created ${events.length} events! Calendar updated to show events for selected template.`);
      
    } catch (error) {
      console.error('Failed to create events:', error);
      alert('Failed to create some events. Check console for details.');
    }
  };

  // Bulk create events function (for testing/demo purposes)
  const createBulkEvents = async () => {
    if (!templateGuid || !templateData) {
      return;
    }
    
    // Generate dates spread throughout the current month
    const currentMonth = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    const monthKey = format(currentDate, 'yyyy-MM');
    
    // Allow multiple sample data creation in the same month
    
    // Generate random number of events between 6 and 13
    const numEvents = Math.floor(Math.random() * 8) + 6; // Random between 6 and 13
    
    // Generate random weekday dates throughout the month
    const daysInMonth = monthEnd.getDate();
    const eventDates: string[] = [];
    const usedDays = new Set<number>();
    
    while (eventDates.length < numEvents) {
      // Generate random day between 1 and last day of month
      const randomDay = Math.floor(Math.random() * daysInMonth) + 1;
      
      // Skip if we already used this day
      if (usedDays.has(randomDay)) continue;
      
      const eventDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), randomDay);
      const dayOfWeek = eventDate.getDay(); // 0 = Sunday, 6 = Saturday
      
      // Only use weekdays (Monday=1 to Friday=5)
      if (dayOfWeek >= 1 && dayOfWeek <= 5) {
        usedDays.add(randomDay);
        eventDates.push(format(eventDate, 'yyyy-MM-dd'));
      }
    }
    
    // Generate contextual events based on template name and type
    const templateName = templateData.name?.toLowerCase() || '';
    let eventTemplates = [];
    
    // Generate random asset numbers for realistic naming
    const generateAssetId = () => Math.floor(Math.random() * 9000) + 1000; // 4-digit asset ID
    const generateIncidentDate = (baseDate: string) => {
      const date = new Date(baseDate);
      // Incident happened 1-3 days before the quality process date
      date.setDate(date.getDate() - Math.floor(Math.random() * 3) - 1);
      return format(date, 'MM/dd/yyyy');
    };
    
    if (templateName.includes('cyclotron') || templateName.includes('failure')) {
      eventTemplates = [
        { 
          name: `Asset ${generateAssetId()} Cyclotron Failure`, 
          description: "Critical cyclotron equipment failure detected during routine operation. Unit experienced unexpected shutdown with magnetic field instability. Immediate investigation required to determine root cause and prevent recurrence. Safety protocols activated and area secured."
        },
        { 
          name: `Asset ${generateAssetId()} Power System Malfunction`, 
          description: "Power distribution system anomaly in cyclotron facility. Voltage fluctuations detected in main power lines causing equipment instability. Emergency power backup activated successfully. Technical team investigating electrical component failures and power grid issues."
        },
        { 
          name: `Asset ${generateAssetId()} Vacuum System Breach`, 
          description: "Vacuum containment system integrity compromised in cyclotron chamber. Pressure sensors detected unexpected vacuum loss during particle acceleration cycle. Emergency shutdown procedures initiated. Investigation into seal failures and chamber contamination required."
        },
        { 
          name: `Asset ${generateAssetId()} Cooling System Overheat`, 
          description: "Cooling system temperature exceeded operational limits during high-energy particle beam operation. Thermal monitoring systems triggered automatic shutdown to prevent equipment damage. Coolant flow analysis and heat exchanger inspection required immediately."
        }
      ];
    } else if (templateName.includes('document') || templateName.includes('review')) {
      eventTemplates = [
        { 
          name: `Document ${Math.floor(Math.random() * 9000) + 1000} Critical Review`, 
          description: "Critical documentation review required for regulatory compliance. Technical specifications need validation against current industry standards. Quality team identified discrepancies in procedure documentation that require immediate attention and correction."
        },
        { 
          name: `Procedure ${Math.floor(Math.random() * 9000) + 1000} Update Required`, 
          description: "Standard operating procedure update needed due to regulatory changes. Current documentation does not reflect latest safety requirements and operational guidelines. Multi-department review necessary to ensure compliance and operational effectiveness."
        },
        { 
          name: `Manual ${Math.floor(Math.random() * 9000) + 1000} Revision Needed`, 
          description: "Technical manual revision required due to equipment modifications and process improvements. Current documentation outdated and contains inaccurate operational parameters. Engineering review and technical writing team coordination necessary for completion."
        },
        { 
          name: `Specification ${Math.floor(Math.random() * 9000) + 1000} Compliance Issue`, 
          description: "Product specification document found non-compliant with current regulatory standards. Customer requirements analysis reveals gaps in technical documentation. Immediate revision and stakeholder approval required to maintain certification status."
        }
      ];
    } else if (templateName.includes('audit') || templateName.includes('assessment')) {
      eventTemplates = [
        { 
          name: `Facility ${generateAssetId()} Compliance Audit`, 
          description: "Scheduled compliance audit for manufacturing facility. Review of quality management systems, regulatory adherence, and operational procedures. External auditor assessment of ISO certification requirements and documentation completeness."
        },
        { 
          name: `Process ${generateAssetId()} Quality Assessment`, 
          description: "Comprehensive quality assessment of critical manufacturing process. Evaluation of process controls, measurement systems, and quality metrics. Assessment includes statistical process control review and capability analysis of production systems."
        },
        { 
          name: `Laboratory ${generateAssetId()} Accreditation Review`, 
          description: "Laboratory accreditation renewal review scheduled for testing facility. Evaluation of calibration programs, measurement uncertainty analysis, and technical competence. Assessor review of proficiency testing results and quality assurance protocols."
        },
        { 
          name: `Supplier ${generateAssetId()} Qualification Audit`, 
          description: "Critical supplier qualification audit for key component manufacturer. Assessment of supplier quality systems, manufacturing capabilities, and delivery performance. Evaluation includes risk assessment and corrective action plan development."
        }
      ];
    } else if (templateName.includes('sample') || templateName.includes('testing')) {
      eventTemplates = [
        { 
          name: `Batch ${generateAssetId()} Testing Failure`, 
          description: "Production batch failed quality testing protocols. Laboratory analysis revealed contamination in sample specimens. Investigation into manufacturing process controls and raw material quality required. Product hold initiated pending resolution."
        },
        { 
          name: `Material ${generateAssetId()} Specification Deviation`, 
          description: "Raw material testing identified specification deviations beyond acceptable limits. Chemical composition analysis shows variance from approved material standards. Supplier investigation and corrective action plan development required immediately."
        },
        { 
          name: `Product ${generateAssetId()} Performance Test Failure`, 
          description: "Finished product failed performance validation testing during final quality control. Test results indicate functional parameters outside acceptable tolerance ranges. Root cause analysis and manufacturing process review required before product release."
        },
        { 
          name: `Component ${generateAssetId()} Dimensional Inspection Fail`, 
          description: "Incoming component inspection revealed dimensional non-conformances exceeding specification limits. Statistical sampling indicates potential supplier process control issues. Supplier notification and corrective action request initiated immediately."
        }
      ];
    } else {
      // Generate based on actual template name for unknown types
      eventTemplates = [
        { 
          name: `Asset ${generateAssetId()} ${templateName.toUpperCase()} Issue`, 
          description: `Critical ${templateName} event requiring immediate quality process investigation. Asset experienced operational deviation that impacts production quality and safety standards. Comprehensive root cause analysis and corrective action plan development necessary.`
        },
        { 
          name: `System ${generateAssetId()} ${templateName.toUpperCase()} Incident`, 
          description: `${templateName} system incident detected requiring quality process intervention. Technical investigation needed to assess impact on operations and implement preventive measures. Cross-functional team coordination required for effective resolution.`
        },
        { 
          name: `Equipment ${generateAssetId()} ${templateName.toUpperCase()} Malfunction`, 
          description: `Equipment malfunction related to ${templateName} operations identified during routine monitoring. Performance parameters indicate degradation requiring immediate attention. Maintenance team and quality assurance coordination necessary for resolution.`
        },
        { 
          name: `Process ${generateAssetId()} ${templateName.toUpperCase()} Deviation`, 
          description: `Process deviation detected in ${templateName} workflow requiring quality intervention. Control parameters exceeded normal operating ranges indicating potential process instability. Statistical analysis and process optimization required.`
        }
      ];
    }
    
    // Combine templates with dates - cycle through templates if we have more dates than templates
    const events = eventDates.map((date, index) => ({
      ...eventTemplates[index % eventTemplates.length], // Cycle through templates using modulo
      date: date
    }));

    try {
      for (const event of events) {
        // Randomly select an owner from available users, required field
        console.log('Available owners:', availableOwners);
        if (availableOwners.length === 0) {
          throw new Error('No users available - owner is required for quality processes');
        }
        const randomOwnerGuid = availableOwners[Math.floor(Math.random() * availableOwners.length)];
        console.log('Selected random owner GUID:', randomOwnerGuid);
          
        // Randomly select an item first so we can reference it in the description
        const randomItem = availableItems.length > 0 
          ? availableItems[Math.floor(Math.random() * availableItems.length)]
          : null;

        // Get sourcing information for more context
        let supplierName = null;
        if (randomItem) {
          try {
            const sourcingData = await arenaGet(`items/${randomItem.guid}/sourcing`);
            if (sourcingData?.results && sourcingData.results.length > 0) {
              supplierName = sourcingData.results[0]?.supplier?.name || 
                            sourcingData.results[0]?.mfrItem?.supplier?.name ||
                            sourcingData.results[0]?.vendorItem?.supplier?.name;
            }
          } catch (error) {
            // Continue without supplier info if sourcing fails
          }
        }

        // Create item-specific description
        const itemDescription = randomItem && supplierName 
          ? `${event.description} Item ${randomItem.number} (${randomItem.name}) from supplier ${supplierName} requires immediate quality process intervention and corrective action plan development.`
          : randomItem 
          ? `${event.description} Item ${randomItem.number} (${randomItem.name}) requires immediate quality process intervention and corrective action plan development.`
          : event.description;

        const newEvent = {
          description: itemDescription,
          name: event.name,
          owner: {
            guid: randomOwnerGuid
          },
          template: {
            guid: templateGuid,
            numberFormat: templateData?.numberFormats?.[0] ? {
              prefix: {
                guid: templateData.numberFormats[0].prefixes?.[0]?.guid
              }
            } : undefined
          },
          type: "Critical",
          targetCompletionDateTime: event.date
        };
        
        console.log('About to create event with payload:', JSON.stringify(newEvent, null, 2));

        // Create the event and get the response
        const createdEvent = await arenaPost('qualityprocesses', newEvent);
        console.log(`Created event: ${event.name}`);
        
        // Add affected items if event was created successfully and we have the selected item
        if (createdEvent?.guid && randomItem) {
          try {
            // Get sourcing information for the selected item (may have been fetched already)
            const sourcingData = await arenaGet(`items/${randomItem.guid}/sourcing`);
            
            // Use the correct endpoint with step GUID: /qualityprocesses/<GUID>/steps/<GUID>/affected
            const stepGuid = createdEvent.currentStep?.guid;
            if (stepGuid) {
              // Try different payload structures for items
              const itemPayloads = [
                // Try 1: Just the GUID
                { guid: randomItem.guid },
                // Try 2: With type specification
                { guid: randomItem.guid, type: "ITEM" },
                // Try 3: Different attribute name
                { affected: { guid: randomItem.guid } },
                // Try 4: Direct item reference
                { itemGuid: randomItem.guid }
              ];
              
              let itemAdded = false;
              for (let i = 0; i < itemPayloads.length && !itemAdded; i++) {
                try {
                  console.log(`Trying item payload ${i + 1}:`, JSON.stringify(itemPayloads[i]));
                  await arenaPost(`qualityprocesses/${createdEvent.guid}/steps/${stepGuid}/affected`, itemPayloads[i]);
                  console.log(`Added item ${randomItem.number} to step ${stepGuid} with payload ${i + 1}`);
                  itemAdded = true;
                } catch (itemError) {
                  console.log(`Item payload ${i + 1} failed:`, itemError);
                }
              }
              
              if (!itemAdded) {
                console.log(`All item payload attempts failed for ${randomItem.number}`);
              }
            } else {
              console.log('No step GUID found for adding affected items');
            }
            
            // Add supplier as affected item if sourcing data is available
            if (sourcingData?.results && sourcingData.results.length > 0 && stepGuid) {
              const supplierGuid = sourcingData.results[0]?.supplier?.guid || 
                                  sourcingData.results[0]?.mfrItem?.supplier?.guid ||
                                  sourcingData.results[0]?.vendorItem?.supplier?.guid;
              
              if (supplierGuid) {
                // Try different payload structures for suppliers
                const supplierPayloads = [
                  // Try 1: Just the GUID
                  { guid: supplierGuid },
                  // Try 2: With type specification
                  { guid: supplierGuid, type: "SUPPLIER" },
                  // Try 3: Different attribute name
                  { affected: { guid: supplierGuid } },
                  // Try 4: Direct supplier reference
                  { supplierGuid: supplierGuid }
                ];
                
                let supplierAdded = false;
                for (let i = 0; i < supplierPayloads.length && !supplierAdded; i++) {
                  try {
                    console.log(`Trying supplier payload ${i + 1}:`, JSON.stringify(supplierPayloads[i]));
                    await arenaPost(`qualityprocesses/${createdEvent.guid}/steps/${stepGuid}/affected`, supplierPayloads[i]);
                    console.log(`Added supplier to step ${stepGuid} with payload ${i + 1}`);
                    supplierAdded = true;
                  } catch (supplierError) {
                    console.log(`Supplier payload ${i + 1} failed:`, supplierError);
                  }
                }
                
                if (!supplierAdded) {
                  console.log(`All supplier payload attempts failed`);
                }
              }
            }
          } catch (error) {
            console.log(`Could not add affected items for ${event.name}:`, error);
          }
        }
        
        // Update all step attributes if any are configured
        console.log(`Checking all step attributes for event ${event.name}:`);
        console.log(`Created event GUID:`, createdEvent?.guid);
        console.log(`Template steps (length: ${allSteps.length}):`, allSteps);
        console.log(`Bulk config step attribute values:`, bulkCreationConfig.stepAttributeValues);
        console.log(`All step attributes (length: ${allStepAttributes.length}):`, allStepAttributes);
        
        if (createdEvent?.guid && allSteps.length > 0) {
          // Group attributes by step and update each step separately
          for (const step of allSteps) {
            if (!step.guid || !step.attributes || step.attributes.length === 0) continue;
            
            // Find attributes for this specific step
            const stepSpecificAttributesToUpdate = Object.entries(bulkCreationConfig.stepAttributeValues)
              .filter(([attrGuid, config]) => {
                const attribute = allStepAttributes.find((attr: any) => attr.guid === attrGuid);
                return attribute && attribute.stepGuid === step.guid && ((config.value && config.value.trim() !== '') || (config.random ?? true));
              })
              .reduce((acc, [attrGuid, config]) => {
                const attribute = allStepAttributes.find((attr: any) => attr.guid === attrGuid);
                if (!attribute) return acc;
                
                // Use random value if checkbox is checked (default), otherwise use the entered value
                const value = (config.random ?? true) ? 
                  generateRandomStepValue(attribute) : 
                  config.value;
                
                acc[attribute.apiName] = value;
                return acc;
              }, {} as Record<string, string>);
            
            if (Object.keys(stepSpecificAttributesToUpdate).length > 0) {
              try {
                console.log(`Updating step ${step.name} attributes for event ${event.name}:`, stepSpecificAttributesToUpdate);
                await arenaPut(`qualityprocesses/${createdEvent.guid}/steps/${step.guid}`, stepSpecificAttributesToUpdate);
                console.log(`Successfully updated step ${step.name} attributes for event ${event.name}`);
              } catch (error) {
                console.log(`Failed to update step ${step.name} attributes for event ${event.name}:`, error);
              }
            }
          }
        }
        
        // Small delay between requests to avoid overwhelming the API
        await new Promise(resolve => setTimeout(resolve, 500));
      }
      
      // Sample events created successfully
      
      // Refresh calendar after all events are created
      queryClient.invalidateQueries({ 
        queryKey: ['/api/arena/qualityprocesses', templateGuid] 
      });
      
      alert(`Successfully created ${events.length} demo events for ${format(currentDate, 'MMMM yyyy')}!`);
      
    } catch (error) {
      console.error('Failed to create bulk events:', error);
      alert('Failed to create some events. Check console for details.');
    }
  };

  // Manual bulk event creation (removed auto-creation)

  // Create new event function
  const handleCreateEvent = async () => {
    if (!templateGuid || !selectedDate || !createFormData.name.trim()) {
      return;
    }

    try {
      // Randomly select an owner from available users, required field
      console.log('Single event - Available owners:', availableOwners);
      if (availableOwners.length === 0) {
        alert('No users available - owner is required for quality processes. Please ensure users are loaded.');
        return;
      }
      const randomOwnerGuid = availableOwners[Math.floor(Math.random() * availableOwners.length)];
      console.log('Single event - Selected random owner GUID:', randomOwnerGuid);
        
      const newEvent = {
        description: createFormData.description || "New Quality Process",
        name: createFormData.name,
        owner: {
          guid: randomOwnerGuid // Randomly assigned user from workspace
        },
        template: {
          guid: templateGuid,
          numberFormat: templateData?.numberFormats?.[0] ? {
            prefix: {
              guid: templateData.numberFormats[0].prefixes?.[0]?.guid
            }
          } : undefined
        },
        type: "Critical",
        targetCompletionDateTime: selectedDate.toISOString().split('T')[0]
      };

      console.log('Creating new event:', newEvent);
      
      // Create the event via Arena API (using POST for creation)
      const createdEvent = await arenaPost('qualityprocesses', newEvent);
      console.log('Event created successfully:', createdEvent);
      
      // Add affected supplier if event was created successfully and supplier is selected
      if (createdEvent?.guid && createFormData.selectedSupplier) {
        const stepGuid = createdEvent.currentStep?.guid;
        if (stepGuid) {
          try {
            // Add supplier as affected item using the correct payload structure
            await arenaPost(`qualityprocesses/${createdEvent.guid}/steps/${stepGuid}/affected`, {
              affected: { guid: createFormData.selectedSupplier }
            });
            console.log(`Added supplier to step ${stepGuid}`);
          } catch (supplierError) {
            console.log(`Could not add supplier:`, supplierError);
          }
        } else {
          console.log('No step GUID found for adding affected supplier');
        }
      }
      
      // Reset form and close panel
      setCreateFormData({ name: '', description: '', selectedSupplier: '' });
      setIsCreatePanelOpen(false);
      setSelectedDate(null);
      
      // Refresh the calendar data by invalidating the query
      queryClient.invalidateQueries({ 
        queryKey: ['/api/arena/qualityprocesses', templateGuid] 
      });
      
    } catch (error) {
      console.error('Failed to create event:', error);
      // Show the actual error to user
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      alert(`Failed to create event: ${errorMessage}`);
      // Reset form and close panel even on error for now
      setCreateFormData({ name: '', description: '', selectedSupplier: '' });
      setIsCreatePanelOpen(false);
      setSelectedDate(null);
    }
  };

  const getStatusColor = (status: string, currentStep?: string, dueDate?: Date, processStatus?: string) => {
    // Check for overdue OPEN events (more than 10 days past due date)
    if (dueDate && processStatus === 'OPEN') {
      const daysPastDue = Math.floor((new Date().getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
      if (daysPastDue > 10) {
        return 'bg-red-700 text-white shadow-lg border-2 border-red-500'; // Dark red with shadow for overdue
      }
    }
    
    // Gray for initiate events
    if (currentStep === 'Initiate') return 'bg-gray-400 text-white';
    
    switch (status) {
      case 'overdue': return 'bg-red-500 text-white';
      case 'in-progress': return 'bg-orange-500 text-white';
      case 'completed': return 'bg-green-500 text-white';
      default: return 'bg-blue-500 text-white';
    }
  };

  const getStatusDotColor = (status: string, currentStep?: string, dueDate?: Date, processStatus?: string) => {
    // Check for overdue OPEN events (more than 10 days past due date)
    if (dueDate && processStatus === 'OPEN') {
      const daysPastDue = Math.floor((new Date().getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
      if (daysPastDue > 10) {
        return 'bg-red-700 border-2 border-red-500'; // Dark red for overdue
      }
    }
    
    // Gray for initiate events  
    if (currentStep === 'Initiate') return 'bg-gray-400';
    
    switch (status) {
      case 'overdue': return 'bg-red-500';
      case 'in-progress': return 'bg-orange-500';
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
      case 'cards':
        // No navigation for card view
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
      case 'cards':
        // No navigation for card view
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
      case 'cards':
        return 'All Events - Card View';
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
      <div className="w-full grid grid-cols-7 gap-1 h-full">
        {/* Day headers */}
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
          <div key={day} className="p-2 text-center font-semibold text-blue-800 dark:text-blue-300 bg-blue-50 dark:bg-gray-800 border-b border-blue-200 dark:border-gray-600">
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
              className={`p-2 h-[80px] lg:h-[100px] xl:h-[120px] border border-gray-200 overflow-hidden ${
                isCurrentMonth ? 'bg-white dark:bg-gray-900' : 'bg-gray-50 dark:bg-gray-800'
              } ${isDayToday ? 'ring-2 ring-blue-500' : ''} ${
                dropZoneDate && isSameDay(dropZoneDate, day) ? 'bg-blue-100 ring-2 ring-blue-400' : ''
              } hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors cursor-pointer`}
              onDragOver={(e) => handleDragOver(day, e)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(day, e)}
              onClick={(e) => handleDayClick(day, dayAudits, e)}
              onContextMenu={(e) => {
                e.preventDefault();
                if (templateGuid && isCurrentMonth) {
                  setSelectedDate(day);
                  setIsCreatePanelOpen(true);
                }
              }}
            >
              <div className={`text-sm font-medium mb-1 ${
                isCurrentMonth ? 'text-gray-900' : 'text-gray-400'
              } ${isDayToday ? 'text-blue-600 dark:text-blue-400 font-bold' : 'text-gray-900 dark:text-gray-100'}`}>
                {format(day, 'd')}
              </div>
              
              {/* Audit indicators */}
              <div className="space-y-1 overflow-y-auto h-full max-h-[60px]">
                {dayAudits.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-1">
                    {dayAudits.map(audit => (
                      <div key={audit.id} className={`w-2 h-2 rounded-full ${getStatusDotColor(audit.status, audit.currentStep, audit.dueDate, getQualityProcessByAuditId(audit.id)?.status)}`}></div>
                    ))}
                  </div>
                )}
                {dayAudits.map(audit => {
                  // Combine audit number and name for the description (no timestamp)
                  let description = `${audit.id} ${audit.name}`;
                  if (audit.currentStep) {
                    description = `${audit.id} ${audit.currentStep} | ${audit.name}`;
                  }
                  
                  return (
                    <div 
                      key={audit.id} 
                      draggable
                      className={`text-xs px-1 py-0.5 rounded-sm cursor-grab hover:cursor-grabbing hover:opacity-80 transition-opacity flex items-center gap-1 min-h-[16px] whitespace-nowrap ${getStatusColor(audit.status, audit.currentStep, audit.dueDate, getQualityProcessByAuditId(audit.id)?.status)} ${
                        selectedAudit?.id === audit.id ? 'ring-2 ring-white ring-opacity-50' : ''
                      } ${
                        draggedAudit?.id === audit.id ? 'opacity-50' : ''
                      }`}
                      data-event-card="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        console.log('Calendar item clicked:', audit.id, audit);
                        setSelectedAudit(audit);
                      }}
                      onDragStart={(e) => handleDragStart(audit, e)}
                      onDragEnd={handleDragEnd}
                      onMouseEnter={(e) => handleMouseEnter(audit, e)}
                      onMouseLeave={handleMouseLeave}
                      onContextMenu={(e) => handleContextMenu(e, audit)}
                    >
                      {/* Status icon */}
                      <div className="flex-shrink-0">
                        {getStatusIcon(audit.status)}
                      </div>
                      
                      {/* Description - just audit number and name, truncated to fit */}
                      <span className="text-white font-medium truncate flex-1 min-w-0">
                        {description}
                      </span>
                    </div>
                  );
                })}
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
            <CardTitle className="text-sm font-bold text-blue-800 dark:text-blue-300">
              {format(monthDate, 'MMM')}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="text-xs text-blue-600 dark:text-blue-400 mb-2">
              {monthAudits.length} audit{monthAudits.length !== 1 ? 's' : ''}
            </div>
            <div className="space-y-1">
              {monthAudits.slice(0, 3).map((audit: CalendarAudit) => (
                <div 
                  key={audit.id} 
                  className={`text-xs px-1 py-0.5 rounded-sm cursor-pointer hover:opacity-80 transition-opacity ${getStatusColor(audit.status, audit.currentStep, audit.dueDate, getQualityProcessByAuditId(audit.id)?.status)}`}
                  onClick={() => setSelectedAudit(audit)}
                  onMouseEnter={(e) => handleMouseEnter(audit, e)}
                  onMouseLeave={handleMouseLeave}
                  onContextMenu={(e) => handleContextMenu(e, audit)}
                >
                  <div className="min-w-0">
                    <span className="font-medium block">{audit.id}</span>
                    {audit.currentStep && (
                      <div className="text-xs text-white font-medium flex items-center gap-1">
                        {audit.currentStep}
                        {(() => {
                          const qualityProcess = getQualityProcessByAuditId(audit.id);
                          const processStatus = qualityProcess?.status;
                          const stepStatus = qualityProcess?.currentStep?.status;
                          const statuses = [];
                          if (stepStatus) statuses.push(stepStatus);
                          if (processStatus) statuses.push(processStatus);
                          return statuses.length > 0 ? (
                            <span className="text-xs font-medium text-white">
                              {statuses.join(' | ')}
                            </span>
                          ) : null;
                        })()}
                      </div>
                    )}
                    <div className="text-xs opacity-90 break-words">{audit.name}</div>
                  </div>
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
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4 h-full overflow-auto p-4">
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
              <div className="p-2 h-[400px] lg:h-[500px] xl:h-[600px] space-y-1 overflow-y-auto">
                {dayAudits.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-2">
                    {dayAudits.map(audit => (
                      <div key={audit.id} className={`w-3 h-3 rounded-full ${getStatusDotColor(audit.status, audit.currentStep, audit.dueDate, getQualityProcessByAuditId(audit.id)?.status)}`}></div>
                    ))}
                  </div>
                )}
                {dayAudits.map(audit => (
                  <div 
                    key={audit.id} 
                    draggable
                    className={`text-xs px-2 py-1 rounded cursor-grab hover:cursor-grabbing hover:opacity-80 transition-opacity ${getStatusColor(audit.status, audit.currentStep, audit.dueDate, getQualityProcessByAuditId(audit.id)?.status)} ${
                      selectedAudit?.id === audit.id ? 'ring-2 ring-white ring-opacity-50' : ''
                    } ${
                      draggedAudit?.id === audit.id ? 'opacity-50' : ''
                    }`}
                    onClick={() => setSelectedAudit(audit)}
                    onDragStart={(e) => handleDragStart(audit, e)}
                    onDragEnd={handleDragEnd}
                    onMouseEnter={(e) => handleMouseEnter(audit, e)}
                    onMouseLeave={handleMouseLeave}
                    onContextMenu={(e) => handleContextMenu(e, audit)}
                  >
                    <div className="flex items-center gap-1">
                      {getStatusIcon(audit.status)}
                      <span className="font-medium">{audit.id}</span>
                    </div>
                    {audit.currentStep && (
                      <div className="text-xs text-white font-medium mt-1 truncate flex items-center gap-1">
                        {audit.currentStep}
                        {(() => {
                          const qualityProcess = getQualityProcessByAuditId(audit.id);
                          const processStatus = qualityProcess?.status;
                          const stepStatus = qualityProcess?.currentStep?.status;
                          const statuses = [];
                          if (stepStatus) statuses.push(stepStatus);
                          if (processStatus) statuses.push(processStatus);
                          return statuses.length > 0 ? (
                            <span className="text-xs font-medium text-white">
                              {statuses.join(' | ')}
                            </span>
                          ) : null;
                        })()}
                      </div>
                    )}
                    <div className="text-xs opacity-90 mt-1 truncate font-medium">{audit.name}</div>
                    <div className="text-xs opacity-75 mt-0.5 truncate">{audit.title}</div>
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
        <div className="w-full max-w-none">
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
                  onMouseEnter={(e) => handleMouseEnter(audit, e)}
                  onMouseLeave={handleMouseLeave}
                >
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg font-bold text-blue-800">
                        {audit.id}
                      </CardTitle>
                      <Badge className={getStatusColor(audit.status, audit.currentStep, audit.dueDate, getQualityProcessByAuditId(audit.id)?.status)}>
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

  const renderCardView = () => {
    return (
      <div className="flex-1 overflow-auto p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {audits.map((audit: CalendarAudit) => (
            <Card
              key={audit.id}
              className="cursor-pointer hover:shadow-lg transition-all duration-200 border-l-4 border-l-blue-500 bg-white dark:bg-gray-800"
              onClick={() => {
                setSelectedAudit(audit);
                setIsDetailPanelOpen(true);
              }}
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg font-bold text-blue-800 dark:text-blue-300 truncate">
                    {audit.id}
                  </CardTitle>
                  <Badge className={`${getStatusColor(audit.status, audit.currentStep, audit.dueDate, getQualityProcessByAuditId(audit.id)?.status)} text-xs px-2 py-1`}>
                    {audit.status.replace('-', ' ').toUpperCase()}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100 mb-2 line-clamp-2">
                  {audit.title}
                </h3>
                <div className="space-y-2 text-xs text-gray-600 dark:text-gray-400">
                  <div className="flex items-center gap-2">
                    <CalendarIcon className="h-3 w-3" />
                    <span>Due: {format(audit.dueDate, 'MMM d, yyyy')}</span>
                  </div>
                  {audit.currentStep && (
                    <div className="flex items-center gap-2">
                      <Clock className="h-3 w-3" />
                      <span>Step: {audit.currentStep}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <User className="h-3 w-3" />
                    <span className="truncate">{audit.assignedTo}</span>
                  </div>
                </div>
                {audit.description && (
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 line-clamp-2">
                    {audit.description}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
        
        {audits.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12">
            <CalendarIcon className="h-16 w-16 text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">
              No Events Found
            </h3>
            <p className="text-gray-600 dark:text-gray-400 text-center">
              There are no events to display. Create a new event to get started.
            </p>
          </div>
        )}
      </div>
    );
  };

  const renderCalendarContent = () => {
    // Always show the calendar view, even when loading
    switch (viewMode) {
      case 'year': return renderYearView();
      case 'month': return renderMonthView();
      case 'week': return renderWeekView();
      case 'day': return renderDayView();
      case 'cards': return renderCardView();
      default: return renderMonthView();
    }
  };

  return (
    <div className={`h-full w-full min-w-full flex flex-col bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-gray-900 dark:to-gray-800 ${className}`}>
      {/* Header with navigation and view controls */}
      <div className="bg-white dark:bg-gray-900 border-b border-blue-200 dark:border-gray-600 p-4 shadow-sm">
        {/* Navigation - Mobile: Stack vertically, Desktop: Side by side */}
        <div className="flex flex-col space-y-4 md:flex-row md:items-center md:justify-between md:space-y-0 mb-4">
          {/* Date Navigation */}
          <div className="flex items-center justify-center space-x-4">
            <Button
              variant="outline"
              size="sm"
              onClick={navigatePrevious}
              className={`border-blue-300 text-blue-700 hover:bg-blue-50 ${viewMode === 'cards' ? 'opacity-50 cursor-not-allowed' : ''}`}
              disabled={viewMode === 'cards'}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            
            <h1 className="text-lg md:text-xl font-bold text-blue-800 min-w-[160px] md:min-w-[200px] text-center">
              {getDateRangeText()}
            </h1>
            
            <Button
              variant="outline"
              size="sm"
              onClick={navigateNext}
              className={`border-blue-300 text-blue-700 hover:bg-blue-50 ${viewMode === 'cards' ? 'opacity-50 cursor-not-allowed' : ''}`}
              disabled={viewMode === 'cards'}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          {/* View Toggle and Actions - Mobile: Wrap in multiple rows */}
          <div className="flex flex-wrap items-center justify-center gap-2 md:space-x-2">
            {/* View Mode Buttons */}
            <div className="flex flex-wrap gap-1">
              {(['year', 'month', 'week', 'day', 'cards'] as ViewMode[]).map(mode => (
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
            
            {/* Action Buttons */}
            <div className="flex gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsBulkCreationPanelOpen(true)}
                className="border-blue-300 text-blue-700 hover:bg-blue-50"
                data-testid="button-bulk-creation"
              >
                <Settings className="h-4 w-4 md:mr-1" />
                <span className="hidden md:inline">Bulk Creation</span>
              </Button>
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsBulkEditPanelOpen(true)}
                className="border-orange-300 text-orange-700 hover:bg-orange-50"
                data-testid="button-bulk-edit"
              >
                <Settings className="h-4 w-4 md:mr-1" />
                <span className="hidden md:inline">Bulk Edit</span>
              </Button>
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentDate(new Date())}
                className="border-blue-300 text-blue-700 hover:bg-blue-50"
              >
                Today
              </Button>
            </div>
          </div>
        </div>
        
        {/* Legend row */}
        <div className="flex items-center justify-between mb-4 space-x-6">
          <div></div>
          
          {/* Legend */}
          <div className="flex items-center space-x-6 py-2 bg-blue-25 rounded-lg px-4">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 rounded-full bg-red-500"></div>
              <span className="text-sm font-medium text-blue-700">Overdue</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 rounded-full bg-orange-500"></div>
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
      </div>

      {/* Main Content Area - Full Width Calendar */}
      <div className="flex-1 w-full min-w-full overflow-hidden">
        <div className="w-full min-w-full h-full">
          {renderCalendarContent()}
        </div>
      </div>
      
      {/* Context Menu */}
      {showContextMenu && contextMenuEvent && (
        <div 
          className="fixed bg-white border border-gray-300 rounded-lg shadow-lg py-1 z-50"
          style={{ 
            left: `${contextMenuPosition.x}px`, 
            top: `${contextMenuPosition.y}px` 
          }}
        >
          <button
            onClick={() => closeQualityProcess(contextMenuEvent)}
            className="w-full px-4 py-2 text-left text-green-600 hover:bg-green-50 flex items-center gap-2"
            data-testid="button-close-event"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            Close Event
          </button>
          <button
            onClick={() => closeCurrentStage(contextMenuEvent)}
            className="w-full px-4 py-2 text-left text-blue-600 hover:bg-blue-50 flex items-center gap-2"
            data-testid="button-close-stage"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4" />
            </svg>
            Close Stage
          </button>
          <button
            onClick={() => deleteQualityProcess(contextMenuEvent)}
            className="w-full px-4 py-2 text-left text-red-600 hover:bg-red-50 flex items-center gap-2"
            data-testid="button-delete-event"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            Delete Event
          </button>
        </div>
      )}

      {/* Day Events Popup */}
      {showDayPopup && selectedDayDate && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowDayPopup(false);
            }
          }}
        >
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[80vh] overflow-hidden">
            <div className="p-4 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                  Events for {format(selectedDayDate, 'MMMM d, yyyy')}
                </h3>
                <button
                  onClick={() => setShowDayPopup(false)}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                  data-testid="button-close-day-popup"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                {selectedDayEvents.length} event{selectedDayEvents.length !== 1 ? 's' : ''}
              </p>
            </div>
            <div className="p-4 max-h-96 overflow-y-auto">
              {selectedDayEvents.length === 0 ? (
                <p className="text-gray-500 dark:text-gray-400 text-center py-8">No events on this day</p>
              ) : (
                <div className="space-y-3">
                  {selectedDayEvents.map((audit) => (
                    <div
                      key={audit.id}
                      className="p-3 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer"
                      onClick={() => {
                        setSelectedAudit(audit);
                        setShowDayPopup(false);
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        handleContextMenu(e, audit);
                        setShowDayPopup(false);
                      }}
                      data-testid={`day-popup-event-${audit.id}`}
                    >
                      <div className="flex items-start gap-2">
                        {getStatusIcon(audit.status)}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-gray-900 dark:text-gray-100">{audit.id}</span>
                            <Badge className={`text-xs ${
                              audit.status === 'overdue' ? 'bg-red-100 text-red-700' :
                              audit.status === 'due-soon' ? 'bg-yellow-100 text-yellow-700' :
                              audit.status === 'completed' ? 'bg-green-100 text-green-700' :
                              'bg-blue-100 text-blue-700'
                            }`}>
                              {audit.status.replace('-', ' ')}
                            </Badge>
                          </div>
                          {audit.currentStep && (
                            <div className="text-sm text-white font-medium mt-1">
                              {audit.currentStep}
                              {(() => {
                                const qualityProcess = getQualityProcessByAuditId(audit.id);
                                const stepStatus = qualityProcess?.currentStep?.status;
                                return stepStatus ? (
                                  <Badge variant="secondary" className="ml-2 text-xs px-2 py-0.5">
                                    {stepStatus}
                                  </Badge>
                                ) : null;
                              })()}
                            </div>
                          )}
                          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{audit.title}</p>
                          <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-500 mt-2">
                            <span>Due: {format(audit.dueDate, 'MMM d, yyyy')}</span>
                            <span>Assigned: {audit.assignedTo}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Hover Tooltip */}
      {hoveredAudit && hoverPosition && showTooltip && (
        <div 
          className="fixed bg-gray-800 text-white text-sm rounded-md px-3 py-2 z-50 max-w-xs pointer-events-none shadow-lg"
          style={{ 
            left: hoverPosition.x,
            top: hoverPosition.y,
            transform: 'translateX(-50%) translateY(-100%)'
          }}
        >
          <div className="text-center">
            <div className="font-semibold">{hoveredAudit.name}</div>
            <div className="text-xs opacity-90 mt-1">{hoveredAudit.title}</div>
            <div className="text-xs opacity-75 mt-1">Due: {format(hoveredAudit.dueDate, 'MMM d, yyyy')}</div>
          </div>
        </div>
      )}

      {/* Fly-out Detail Panel */}
      {isDetailPanelOpen && selectedAudit && (
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 transition-opacity duration-300"
            onClick={() => {
              setSelectedAudit(null);
              setIsDetailPanelOpen(false);
            }}
          />
          
          {/* Fly-out Panel */}
          <div className={`fixed top-0 right-0 h-full w-full sm:w-[28rem] lg:w-[36rem] xl:w-[40rem] bg-white dark:bg-gray-900 shadow-2xl z-50 transform transition-transform duration-300 ease-out ${
            isDetailPanelOpen ? 'translate-x-0' : 'translate-x-full'
          }`}>
            {/* Header with Close Button */}
            <div className="sticky top-0 bg-white dark:bg-gray-900 border-b border-blue-100 dark:border-gray-600 px-10 py-10 flex items-start justify-between z-10">
              <div className="flex-1 pr-4">
                <h2 className="text-2xl font-bold text-blue-800 dark:text-blue-300 leading-tight">{selectedAudit.id}</h2>
              </div>
              <button
                onClick={() => {
                  setSelectedAudit(null);
                  setIsDetailPanelOpen(false);
                }}
                className="p-2 hover:bg-blue-50 dark:hover:bg-gray-700 rounded-lg transition-colors flex-shrink-0"
                title="Close detail panel"
              >
                <svg className="h-6 w-6 text-gray-500 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            {/* Content */}
            <div className="overflow-y-auto h-full pb-32">
              <div className="px-10 py-10">
                {(() => {
                  const qualityProcess = getSelectedQualityProcess();
                  return (
                    <div className="space-y-10">
                      <div>
                        <label className="text-sm font-medium text-blue-600 dark:text-blue-400 uppercase tracking-wide">Title</label>
                        <p className="text-lg text-gray-900 dark:text-gray-100 mt-2 font-medium leading-relaxed break-words">{selectedAudit.title}</p>
                      </div>
                      
                      <div>
                        <label className="text-sm font-medium text-blue-600 dark:text-blue-400 uppercase tracking-wide">Status</label>
                        <div className="mt-2">
                          <Badge className={`${getStatusColor(selectedAudit.status, selectedAudit.currentStep, selectedAudit.dueDate, getQualityProcessByAuditId(selectedAudit.id)?.status)} text-sm px-3 py-1`}>
                            {qualityProcess?.status || selectedAudit.status.replace('-', ' ').toUpperCase()}
                          </Badge>
                        </div>
                      </div>
                      
                      <div>
                        <label className="text-sm font-medium text-blue-600 dark:text-blue-400 uppercase tracking-wide">Due Date</label>
                        <p className="text-lg text-gray-900 dark:text-gray-100 mt-2 break-words">{format(selectedAudit.dueDate, 'EEEE, MMMM d, yyyy')}</p>
                      </div>
                      
                      {selectedAudit.completedDate && (
                        <div>
                          <label className="text-sm font-medium text-blue-600 dark:text-blue-400 uppercase tracking-wide">Completed Date</label>
                          <p className="text-lg text-gray-900 dark:text-gray-100 mt-2 break-words">{format(selectedAudit.completedDate, 'EEEE, MMMM d, yyyy')}</p>
                        </div>
                      )}
                      
                      {selectedAudit.currentStep && (
                        <div>
                          <label className="text-sm font-medium text-blue-600 dark:text-blue-400 uppercase tracking-wide">Current Step</label>
                          <p className="text-lg text-gray-900 dark:text-gray-100 mt-2 break-words">{selectedAudit.currentStep}</p>
                        </div>
                      )}
                      
                      <div className="border-t border-blue-100 dark:border-gray-600 pt-6">
                        <label className="text-sm font-medium text-blue-600 dark:text-blue-400 uppercase tracking-wide">Description</label>
                        <div className="text-gray-700 dark:text-gray-300 mt-3 leading-relaxed break-words whitespace-pre-wrap">
                          {selectedAudit.description}
                        </div>
                      </div>
                      
                      <div>
                        <label className="text-sm font-medium text-blue-600 dark:text-blue-400 uppercase tracking-wide">Owner</label>
                        <p className="text-lg text-gray-900 dark:text-gray-100 mt-2 break-words">{selectedAudit.assignedTo}</p>
                        {qualityProcess?.owner?.email && (
                          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 break-words">{qualityProcess.owner.email}</p>
                        )}
                      </div>
                      
                      <div>
                        <label className="text-sm font-medium text-blue-600 dark:text-blue-400 uppercase tracking-wide">Creator</label>
                        <p className="text-lg text-gray-900 dark:text-gray-100 mt-2 break-words">{selectedAudit.creator}</p>
                        {qualityProcess?.creator?.email && (
                          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 break-words">{qualityProcess.creator.email}</p>
                        )}
                      </div>
                      
                      {selectedQualityProcess?.guid && (
                        <div className="border-t border-blue-100 dark:border-gray-600 pt-6">
                          <label className="text-sm font-medium text-blue-600 dark:text-blue-400 uppercase tracking-wide">Steps</label>
                          <div className="mt-3">
                            {stepsLoading && (
                              <div className="flex items-center justify-center p-4 bg-blue-50 dark:bg-gray-800 rounded-md">
                                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                                <span className="ml-2 text-sm text-blue-600 dark:text-blue-400">Loading steps...</span>
                              </div>
                            )}
                            
                            {stepsError && (
                              <div className="p-3 bg-red-50 dark:bg-red-900 rounded-md border border-red-200 dark:border-red-700">
                                <p className="text-sm text-red-700 dark:text-red-300">
                                  Unable to load steps data. This might be due to permissions or the endpoint format.
                                </p>
                              </div>
                            )}
                            
                            {stepsData?.results && stepsData.results.length > 0 && (
                              <div className="space-y-3">
                                {stepsData.results.map((step: any, index: number) => (
                                  <div 
                                    key={step.guid || index} 
                                    className="flex flex-col p-3 bg-blue-50 dark:bg-gray-800 rounded-md border border-blue-100 dark:border-gray-700"
                                  >
                                    <div className="flex items-center justify-between mb-2">
                                      <span className="text-sm font-medium text-blue-800 dark:text-blue-300">
                                        Step {index + 1}
                                      </span>
                                      {step.name && (
                                        <div className="flex items-center space-x-2">
                                          <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                                            {step.name}
                                          </span>
                                          {step.status && (
                                            <Badge variant="secondary" className="text-xs px-2 py-0.5">
                                              {step.status}
                                            </Badge>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                    {step.description && (
                                      <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                                        {step.description}
                                      </p>
                                    )}
                                    {step.attributes && step.attributes.length > 0 && (
                                      <div className="mt-2 pt-2 border-t border-blue-200 dark:border-gray-600">
                                        <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                                          {step.attributes.length} attribute{step.attributes.length !== 1 ? 's' : ''}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                            
                            {!stepsLoading && !stepsError && (!stepsData?.results || stepsData.results.length === 0) && (
                              <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-md border border-gray-200 dark:border-gray-700">
                                <p className="text-sm text-gray-600 dark:text-gray-400">
                                  No steps data available for this process.
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {qualityProcess?.guid && (
                        <div className="border-t border-blue-100 dark:border-gray-600 pt-6">
                          <label className="text-sm font-medium text-blue-600 dark:text-blue-400 uppercase tracking-wide">GUID</label>
                          <p className="text-xs text-gray-600 dark:text-gray-400 font-mono mt-1 break-all">{qualityProcess.guid}</p>
                        </div>
                      )}
                      
                      {qualityProcess && Object.keys(qualityProcess).length > 0 && (
                        <div className="border-t border-blue-100 dark:border-gray-600 pt-6">
                          <label className="text-sm font-medium text-blue-600 dark:text-blue-400 uppercase tracking-wide">Raw Data</label>
                          <details className="mt-2">
                            <summary className="text-sm text-blue-600 dark:text-blue-400 cursor-pointer hover:text-blue-800 dark:hover:text-blue-300">
                              View Full Object Details
                            </summary>
                            <pre className="text-xs bg-gray-50 dark:bg-gray-800 p-3 rounded-md mt-2 overflow-auto max-h-60 text-gray-700 dark:text-gray-300">
                              {JSON.stringify(qualityProcess, null, 2)}
                            </pre>
                          </details>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Create Event Panel */}
      {isCreatePanelOpen && (
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 transition-opacity duration-300"
            onClick={() => {
              setIsCreatePanelOpen(false);
              setSelectedDate(null);
              setCreateFormData({ name: '', description: '', selectedSupplier: '' });
            }}
          />
          
          {/* Create Panel */}
          <div className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-white dark:bg-gray-900 shadow-2xl z-50 rounded-lg border border-blue-200 dark:border-gray-600">
            {/* Header */}
            <div className="px-6 py-4 border-b border-blue-100 dark:border-gray-600">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-blue-800 dark:text-blue-300">Create New Event</h3>
                <button
                  onClick={() => {
                    setIsCreatePanelOpen(false);
                    setSelectedDate(null);
                    setCreateFormData({ name: '', description: '', selectedSupplier: '' });
                  }}
                  className="p-1 hover:bg-blue-50 dark:hover:bg-gray-700 rounded transition-colors"
                >
                  <svg className="h-5 w-5 text-gray-500 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              {selectedDate && (
                <p className="text-sm text-blue-600 dark:text-blue-400 mt-1">
                  {format(selectedDate, 'EEEE, MMMM d, yyyy')}
                </p>
              )}
            </div>
            
            {/* Form */}
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Event Name *
                </label>
                <input
                  type="text"
                  value={createFormData.name}
                  onChange={(e) => setCreateFormData(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                  placeholder="Enter event name"
                  autoFocus
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Description
                </label>
                <textarea
                  value={createFormData.description}
                  onChange={(e) => setCreateFormData(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                  placeholder="Enter event description (optional)"
                  rows={3}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Affected Supplier
                </label>
                <Select 
                  value={createFormData.selectedSupplier} 
                  onValueChange={(value) => setCreateFormData(prev => ({ ...prev, selectedSupplier: value }))}
                >
                  <SelectTrigger className="w-full border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800">
                    <SelectValue placeholder="Select a supplier (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    {suppliers.map((supplier) => (
                      <SelectItem key={supplier.guid} value={supplier.guid}>
                        {supplier.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="flex items-center justify-end space-x-3 pt-4">
                <button
                  onClick={() => {
                    setIsCreatePanelOpen(false);
                    setSelectedDate(null);
                    setCreateFormData({ name: '', description: '', selectedSupplier: '' });
                  }}
                  className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateEvent}
                  disabled={!createFormData.name.trim()}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed rounded-md transition-colors"
                >
                  Create Event
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Bulk Edit Flyout Panel */}
      {isBulkEditPanelOpen && (
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 transition-opacity duration-300"
            onClick={() => setIsBulkEditPanelOpen(false)}
          />
          
          {/* Flyout Panel - Matching bulk creation exactly */}
          <div className="fixed top-0 right-0 h-full w-96 bg-white dark:bg-gray-900 shadow-2xl z-50 border-l border-orange-200 dark:border-gray-600 overflow-y-auto">
            {/* Header */}
            <div className="px-6 py-4 border-b border-orange-100 dark:border-gray-600 bg-orange-50 dark:bg-gray-800">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-orange-800 dark:text-orange-300">Bulk Edit Events</h3>
                <button
                  onClick={() => setIsBulkEditPanelOpen(false)}
                  className="p-1 hover:bg-orange-100 dark:hover:bg-gray-700 rounded transition-colors"
                >
                  <X className="h-5 w-5 text-gray-500 dark:text-gray-400" />
                </button>
              </div>
              <p className="text-sm text-orange-600 dark:text-orange-400 mt-1">
                Select events by date range and choose steps to close
              </p>
            </div>
            
            {/* Form Content - Using selected template from navigation */}
            <div className="p-6 space-y-6">
              {/* Template Info Display */}
              <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-md border border-blue-200 dark:border-blue-700">
                <div className="text-sm font-medium text-blue-700 dark:text-blue-300">
                  Editing events for template: {templateData?.name || 'Selected Template'}
                </div>
                <div className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                  {qualityData?.count || 0} events available for bulk editing
                </div>
              </div>

              {/* Affected Items Section */}
              <div className="space-y-3">
                <div className="flex items-center space-x-2">
                  <Checkbox 
                    id="editItemEvents"
                    checked={bulkEditConfig.editItemEvents || false}
                    onCheckedChange={(checked) => 
                      setBulkEditConfig(prev => ({ ...prev, editItemEvents: !!checked }))
                    }
                  />
                  <label htmlFor="editItemEvents" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Edit Item-Related Events
                  </label>
                </div>
                
                <div>
                  <label className="block text-sm text-gray-600 dark:text-gray-400 mb-2">
                    Select Item Category
                  </label>
                  <div className="space-y-2">
                    <Select 
                      value={bulkEditConfig.selectedItemCategory || ''} 
                      onValueChange={(value) => setBulkEditConfig(prev => ({ ...prev, selectedItemCategory: value }))}
                      disabled={!bulkEditConfig.editItemEvents}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select a category" />
                      </SelectTrigger>
                      <SelectContent>
                        {availableCategories.map((category: any) => (
                          <SelectItem key={category.guid} value={category.guid}>
                            {category.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {bulkEditConfig.selectedItemCategory && (
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        {availableItems.length} items available in this category
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Affected Suppliers Section */}
              <div className="space-y-3">
                <div className="flex items-center space-x-2">
                  <Checkbox 
                    id="editSupplierEvents"
                    checked={bulkEditConfig.editSupplierEvents || false}
                    onCheckedChange={(checked) => 
                      setBulkEditConfig(prev => ({ ...prev, editSupplierEvents: !!checked }))
                    }
                  />
                  <label htmlFor="editSupplierEvents" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Edit Supplier-Related Events
                  </label>
                </div>
                
                <div>
                  <label className="block text-sm text-gray-600 dark:text-gray-400 mb-2">
                    Select Supplier
                  </label>
                  <div className="space-y-2">
                    <Input
                      placeholder="Type to search suppliers..."
                      value={bulkEditConfig.supplierSearchTerm || ''}
                      onChange={(e) => setBulkEditConfig(prev => ({ ...prev, supplierSearchTerm: e.target.value }))}
                      disabled={!bulkEditConfig.editSupplierEvents}
                      className="text-sm"
                    />
                    <Select 
                      value={bulkEditConfig.selectedSupplier || ''} 
                      onValueChange={(value) => setBulkEditConfig(prev => ({ ...prev, selectedSupplier: value }))}
                      disabled={!bulkEditConfig.editSupplierEvents}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select a supplier" />
                      </SelectTrigger>
                      <SelectContent>
                        {suppliers
                          .filter(supplier => 
                            (bulkEditConfig.supplierSearchTerm || '') === '' || 
                            supplier.name.toLowerCase().includes((bulkEditConfig.supplierSearchTerm || '').toLowerCase())
                          )
                          .map((supplier) => (
                            <SelectItem key={supplier.guid} value={supplier.guid}>
                              {supplier.name}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Year and Month Selection */}
              <div className="grid grid-cols-2 gap-4">
                {/* Year Selection */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Year
                  </label>
                  <div className="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto">
                    {(() => {
                      const currentYear = new Date().getFullYear();
                      const years = [];
                      for (let i = currentYear - 2; i <= currentYear + 3; i++) {
                        years.push(i);
                      }
                      return years.map((year) => (
                        <div key={year} className="flex items-center space-x-2">
                          <Checkbox 
                            id={`edit-year-${year}`}
                            checked={(bulkEditConfig.selectedYears || []).includes(year)}
                            onCheckedChange={(checked) => 
                              setBulkEditConfig(prev => ({ 
                                ...prev, 
                                selectedYears: checked 
                                  ? [...(prev.selectedYears || []), year]
                                  : (prev.selectedYears || []).filter(y => y !== year)
                              }))
                            }
                          />
                          <label htmlFor={`edit-year-${year}`} className="text-sm text-gray-700 dark:text-gray-300">
                            {year}
                          </label>
                        </div>
                      ));
                    })()}
                  </div>
                </div>

                {/* Month Selection - Multi-select Dropdown */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Month
                  </label>
                  <Select 
                    value={bulkEditConfig.selectedMonths.length > 0 ? bulkEditConfig.selectedMonths.join(',') : ''} 
                    onValueChange={(value) => {
                      const months = value ? value.split(',').map(Number) : [];
                      setBulkEditConfig(prev => ({ ...prev, selectedMonths: months }));
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select months">
                        {bulkEditConfig.selectedMonths.length > 0 
                          ? `${bulkEditConfig.selectedMonths.length} months selected`
                          : 'Select months'
                        }
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <div className="p-2">
                        <div className="grid grid-cols-2 gap-2">
                          {[
                            { num: 1, name: 'Jan' }, { num: 2, name: 'Feb' }, { num: 3, name: 'Mar' },
                            { num: 4, name: 'Apr' }, { num: 5, name: 'May' }, { num: 6, name: 'Jun' },
                            { num: 7, name: 'Jul' }, { num: 8, name: 'Aug' }, { num: 9, name: 'Sep' },
                            { num: 10, name: 'Oct' }, { num: 11, name: 'Nov' }, { num: 12, name: 'Dec' }
                          ].map((month) => (
                            <div key={month.num} className="flex items-center space-x-2">
                              <Checkbox 
                                id={`edit-month-select-${month.num}`}
                                checked={(bulkEditConfig.selectedMonths || []).includes(month.num)}
                                onCheckedChange={(checked) => 
                                  setBulkEditConfig(prev => ({ 
                                    ...prev, 
                                    selectedMonths: checked 
                                      ? [...(prev.selectedMonths || []), month.num]
                                      : (prev.selectedMonths || []).filter(m => m !== month.num)
                                  }))
                                }
                              />
                              <label htmlFor={`edit-month-select-${month.num}`} className="text-xs text-gray-700 dark:text-gray-300">
                                {month.name}
                              </label>
                            </div>
                          ))}
                        </div>
                      </div>
                    </SelectContent>
                  </Select>
                </div>

                {/* Day Selection - Multi-select Dropdown */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Days of Month
                  </label>
                  <Select 
                    value={bulkEditConfig.selectedDays.length > 0 ? bulkEditConfig.selectedDays.join(',') : ''} 
                    onValueChange={(value) => {
                      const days = value ? value.split(',').map(Number) : [];
                      setBulkEditConfig(prev => ({ ...prev, selectedDays: days }));
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select days">
                        {bulkEditConfig.selectedDays.length > 0 
                          ? `${bulkEditConfig.selectedDays.length} days selected`
                          : 'Select days'
                        }
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <div className="p-2">
                        <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto">
                          {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                            <div key={day} className="flex items-center space-x-2">
                              <Checkbox 
                                id={`edit-day-select-${day}`}
                                checked={(bulkEditConfig.selectedDays || []).includes(day)}
                                onCheckedChange={(checked) => 
                                  setBulkEditConfig(prev => ({ 
                                    ...prev, 
                                    selectedDays: checked 
                                      ? [...(prev.selectedDays || []), day]
                                      : (prev.selectedDays || []).filter(d => d !== day)
                                  }))
                                }
                              />
                              <label htmlFor={`edit-day-select-${day}`} className="text-xs text-gray-700 dark:text-gray-300">
                                {day}
                              </label>
                            </div>
                          ))}
                        </div>
                      </div>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Days Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Days of Month
                </label>
                <Select 
                  value={bulkEditConfig.selectedDays.length > 0 ? bulkEditConfig.selectedDays.join(',') : ''} 
                  onValueChange={(value) => {
                    const days = value ? value.split(',').map(Number) : [];
                    setBulkEditConfig(prev => ({ ...prev, selectedDays: days }));
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select days">
                      {bulkEditConfig.selectedDays.length > 0 
                        ? `${bulkEditConfig.selectedDays.length} days selected`
                        : 'Select days'
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <div className="p-2">
                      <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto">
                        {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                          <div key={day} className="flex items-center space-x-2">
                            <Checkbox 
                              id={`edit-day-select-${day}`}
                              checked={(bulkEditConfig.selectedDays || []).includes(day)}
                              onCheckedChange={(checked) => 
                                setBulkEditConfig(prev => ({ 
                                  ...prev, 
                                  selectedDays: checked 
                                    ? [...(prev.selectedDays || []), day]
                                    : (prev.selectedDays || []).filter(d => d !== day)
                                }))
                              }
                            />
                            <label htmlFor={`edit-day-select-${day}`} className="text-xs text-gray-700 dark:text-gray-300">
                              {day}
                            </label>
                          </div>
                        ))}
                      </div>
                    </div>
                  </SelectContent>
                </Select>
              </div>

              {/* Steps to Close Section */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Steps to Close
                </label>
                <div className="text-xs text-gray-500 dark:text-gray-400 mb-3">
                  Select which steps to complete for matching events
                </div>
                <div className="space-y-3">
                  {(templateData?.steps || []).map((step: any) => (
                    <div key={step.name} className="flex items-center space-x-2">
                      <Checkbox
                        id={`edit-step-${step.name}`}
                        checked={(bulkEditConfig.selectedSteps || []).includes(step.name)}
                        onCheckedChange={(checked) => {
                          setBulkEditConfig(prev => ({
                            ...prev,
                            selectedSteps: checked
                              ? [...(prev.selectedSteps || []), step.name]
                              : (prev.selectedSteps || []).filter(s => s !== step.name)
                          }));
                        }}
                      />
                      <label htmlFor={`edit-step-${step.name}`} className="text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                        {step.name}
                      </label>
                    </div>
                  ))}
                </div>
                
                {/* Close Event Option */}
                <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-600">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="close-event"
                      checked={bulkEditConfig.closeEvent}
                      onCheckedChange={(checked) => {
                        setBulkEditConfig(prev => ({
                          ...prev,
                          closeEvent: !!checked
                        }));
                      }}
                    />
                    <label htmlFor="close-event" className="text-sm font-medium text-red-700 dark:text-red-400 cursor-pointer">
                      Close Event (Complete entire process)
                    </label>
                  </div>
                  <div className="text-xs text-red-600 dark:text-red-400 mt-1 ml-6">
                    This will fully close and complete the entire event
                  </div>
                </div>
              </div>
            </div>
            
            {/* Footer Actions - Matching bulk creation exactly */}
            <div className="px-6 py-4 bg-gray-50 dark:bg-gray-800 border-t border-gray-200 dark:border-gray-600">
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={() => setIsBulkEditPanelOpen(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleBulkEdit}
                  disabled={bulkEditConfig.selectedSteps.length === 0 && !bulkEditConfig.closeEvent}
                  className="flex-1 bg-orange-600 hover:bg-orange-700"
                >
                  Apply Changes
                </Button>
              </div>
            </div>
          </div>
        </>
      )}
      
      {/* Bulk Event Creation Flyout Panel */}
      {isBulkCreationPanelOpen && (
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 transition-opacity duration-300"
            onClick={() => setIsBulkCreationPanelOpen(false)}
          />
          
          {/* Flyout Panel */}
          <div className="fixed top-0 right-0 h-full w-96 bg-white dark:bg-gray-900 shadow-2xl z-50 border-l border-blue-200 dark:border-gray-600 overflow-y-auto">
            {/* Header */}
            <div className="px-6 py-4 border-b border-blue-100 dark:border-gray-600 bg-blue-50 dark:bg-gray-800">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-blue-800 dark:text-blue-300">Bulk Event Creation</h3>
                <button
                  onClick={() => setIsBulkCreationPanelOpen(false)}
                  className="p-1 hover:bg-blue-100 dark:hover:bg-gray-700 rounded transition-colors"
                >
                  <X className="h-5 w-5 text-gray-500 dark:text-gray-400" />
                </button>
              </div>
              <p className="text-sm text-blue-600 dark:text-blue-400 mt-1">
                Configure bulk event creation settings
              </p>
            </div>
            
            {/* Form Content */}
            <div className="p-6 space-y-6">
              {/* Template Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Quality Process Template *
                </label>
                <Select 
                  value={bulkCreationConfig.selectedTemplate} 
                  onValueChange={(value) => setBulkCreationConfig(prev => ({ ...prev, selectedTemplate: value }))}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select a template" />
                  </SelectTrigger>
                  <SelectContent>
                    {allTemplatesData?.results?.map((template: QualityTemplate) => (
                      <SelectItem key={template.guid} value={template.guid}>
                        {template.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Product/Company Type Input */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Product/Company Type
                </label>
                <Input
                  value={bulkCreationConfig.productCompanyType}
                  onChange={(e) => setBulkCreationConfig(prev => ({ ...prev, productCompanyType: e.target.value }))}
                  placeholder="e.g., Electronics, Medical Device, Automotive, Aerospace..."
                  className="w-full"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  This helps generate relevant sample data for your industry context
                </p>
              </div>

              {/* Affected Items Section */}
              <div className="space-y-3">
                <div className="flex items-center space-x-2">
                  <Checkbox 
                    id="createItemEvents"
                    checked={bulkCreationConfig.createItemEvents}
                    onCheckedChange={(checked) => 
                      setBulkCreationConfig(prev => ({ ...prev, createItemEvents: !!checked }))
                    }
                  />
                  <label htmlFor="createItemEvents" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Create Item-Related Events
                  </label>
                </div>
                
                <div>
                  <label className="block text-sm text-gray-600 dark:text-gray-400 mb-2">
                    Select Item Category
                  </label>
                  <div className="space-y-2">
                    <Select 
                      value={bulkCreationConfig.selectedItemCategory} 
                      onValueChange={(value) => setBulkCreationConfig(prev => ({ ...prev, selectedItemCategory: value }))}
                      disabled={!bulkCreationConfig.createItemEvents}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select a category" />
                      </SelectTrigger>
                      <SelectContent>
                        {availableCategories.map((category: any) => (
                          <SelectItem key={category.guid} value={category.guid}>
                            {category.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {bulkCreationConfig.selectedItemCategory && (
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        {availableItems.length} items available in this category
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Affected Suppliers Section */}
              <div className="space-y-3">
                <div className="flex items-center space-x-2">
                  <Checkbox 
                    id="createSupplierEvents"
                    checked={bulkCreationConfig.createSupplierEvents}
                    onCheckedChange={(checked) => 
                      setBulkCreationConfig(prev => ({ ...prev, createSupplierEvents: !!checked }))
                    }
                  />
                  <label htmlFor="createSupplierEvents" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Create Supplier-Related Events
                  </label>
                </div>
                
                <div>
                  <label className="block text-sm text-gray-600 dark:text-gray-400 mb-2">
                    Select Supplier
                  </label>
                  <div className="space-y-2">
                    <Input
                      placeholder="Type to search suppliers..."
                      value={bulkCreationConfig.supplierSearchTerm}
                      onChange={(e) => setBulkCreationConfig(prev => ({ ...prev, supplierSearchTerm: e.target.value }))}
                      disabled={!bulkCreationConfig.createSupplierEvents}
                      className="text-sm"
                    />
                    <Select 
                      value={bulkCreationConfig.selectedSupplier} 
                      onValueChange={(value) => setBulkCreationConfig(prev => ({ ...prev, selectedSupplier: value }))}
                      disabled={!bulkCreationConfig.createSupplierEvents}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select a supplier" />
                      </SelectTrigger>
                      <SelectContent>
                        {suppliers
                          .filter(supplier => 
                            bulkCreationConfig.supplierSearchTerm === '' || 
                            supplier.name.toLowerCase().includes(bulkCreationConfig.supplierSearchTerm.toLowerCase())
                          )
                          .map((supplier) => (
                            <SelectItem key={supplier.guid} value={supplier.guid}>
                              {supplier.name}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Calendar Settings Section - Collapsible */}
              <Collapsible open={calendarSectionOpen} onOpenChange={setCalendarSectionOpen}>
                <CollapsibleTrigger className="flex items-center justify-between w-full p-3 bg-gray-50 dark:bg-gray-800 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Calendar Settings</span>
                  {calendarSectionOpen ? (
                    <ChevronUp className="h-4 w-4 text-gray-500" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-gray-500" />
                  )}
                </CollapsibleTrigger>
                <CollapsibleContent className="space-y-4 pt-4">
                  {/* Year and Day Selection */}
                  <div className="grid grid-cols-2 gap-4">
                    {/* Year Selection */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Year
                      </label>
                      <div className="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto">
                        {(() => {
                          const currentYear = new Date().getFullYear();
                          const years = [];
                          for (let i = currentYear - 2; i <= currentYear + 3; i++) {
                            years.push(i);
                          }
                          return years.map((year) => (
                            <div key={year} className="flex items-center space-x-2">
                              <Checkbox 
                                id={`year-${year}`}
                                checked={bulkCreationConfig.selectedYears.includes(year)}
                                onCheckedChange={(checked) => 
                                  setBulkCreationConfig(prev => ({ 
                                    ...prev, 
                                    selectedYears: checked 
                                      ? [...prev.selectedYears, year]
                                      : prev.selectedYears.filter(y => y !== year)
                                  }))
                                }
                              />
                              <label htmlFor={`year-${year}`} className="text-sm text-gray-700 dark:text-gray-300">
                                {year}
                              </label>
                            </div>
                          ));
                        })()}
                      </div>
                    </div>

                    {/* Day Selection - Multi-select Dropdown */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Days of Month
                      </label>
                      <Select 
                        value={bulkCreationConfig.selectedDays.length > 0 ? bulkCreationConfig.selectedDays.join(',') : ''} 
                        onValueChange={(value) => {
                          const days = value ? value.split(',').map(Number) : [];
                          setBulkCreationConfig(prev => ({ ...prev, selectedDays: days }));
                        }}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select days">
                            {bulkCreationConfig.selectedDays.length > 0 
                              ? `${bulkCreationConfig.selectedDays.length} days selected`
                              : 'Select days'
                            }
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <div className="p-2">
                            <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto">
                              {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                                <div key={day} className="flex items-center space-x-2">
                                  <Checkbox 
                                    id={`create-day-select-${day}`}
                                    checked={bulkCreationConfig.selectedDays.includes(day)}
                                    onCheckedChange={(checked) => 
                                      setBulkCreationConfig(prev => ({ 
                                        ...prev, 
                                        selectedDays: checked 
                                          ? [...prev.selectedDays, day]
                                          : prev.selectedDays.filter(d => d !== day)
                                      }))
                                    }
                                  />
                                  <label htmlFor={`create-day-select-${day}`} className="text-xs text-gray-700 dark:text-gray-300">
                                    {day}
                                  </label>
                                </div>
                              ))}
                            </div>
                          </div>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Month Selection */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                      Select Months for Event Creation
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      {Object.entries({
                        january: 'January',
                        february: 'February', 
                        march: 'March',
                        april: 'April',
                        may: 'May',
                        june: 'June',
                        july: 'July',
                        august: 'August',
                        september: 'September',
                        october: 'October',
                        november: 'November',
                        december: 'December'
                      }).map(([key, label]) => (
                        <div key={key} className="flex items-center space-x-2">
                          <Checkbox 
                            id={key}
                            checked={bulkCreationConfig.selectedMonths[key as keyof typeof bulkCreationConfig.selectedMonths]}
                            onCheckedChange={(checked) => 
                              setBulkCreationConfig(prev => ({ 
                                ...prev, 
                                selectedMonths: { 
                                  ...prev.selectedMonths, 
                                  [key]: !!checked 
                                } 
                              }))
                            }
                          />
                          <label htmlFor={key} className="text-sm text-gray-700 dark:text-gray-300">
                            {label}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                </CollapsibleContent>
              </Collapsible>

              {/* Step Attributes Section - All Steps, Collapsible and at the bottom */}
              {allSteps.length > 0 && (
                <Collapsible open={stepAttributesSectionOpen} onOpenChange={setStepAttributesSectionOpen}>
                  <CollapsibleTrigger className="flex items-center justify-between w-full p-3 bg-gray-50 dark:bg-gray-800 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      All Step Attributes ({allStepAttributes.length} total)
                    </span>
                    {stepAttributesSectionOpen ? (
                      <ChevronUp className="h-4 w-4 text-gray-500" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-gray-500" />
                    )}
                  </CollapsibleTrigger>
                  <CollapsibleContent className="space-y-6 pt-4">
                    {allSteps.map((step: any, stepIndex: number) => (
                      step.attributes && step.attributes.length > 0 && (
                        <div key={step.guid} className="border border-gray-200 dark:border-gray-600 rounded-lg p-4">
                          <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 flex items-center gap-2">
                            <span className="bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-2 py-1 rounded text-xs">
                              Step {stepIndex + 1}
                            </span>
                            {step.name}
                          </h4>
                          <div className="space-y-4">
                            {step.attributes.map((attr: any) => (
                              <div key={attr.guid}>
                                <div className="flex items-center justify-between mb-2">
                                  <Label className="text-xs font-medium text-gray-600 dark:text-gray-400">{attr.name}</Label>
                                  {attr.fieldType !== 'BOOLEAN' && (
                                    <div className="flex items-center space-x-2">
                                      <Checkbox
                                        id={`random-${attr.guid}`}
                                        checked={bulkCreationConfig.stepAttributeValues[attr.guid]?.random ?? true}
                                        onCheckedChange={(checked) => 
                                          setBulkCreationConfig(prev => ({
                                            ...prev,
                                            stepAttributeValues: {
                                              ...prev.stepAttributeValues,
                                              [attr.guid]: {
                                                ...prev.stepAttributeValues[attr.guid],
                                                random: !!checked
                                              }
                                            }
                                          }))
                                        }
                                      />
                                      <Label htmlFor={`random-${attr.guid}`} className="text-xs text-gray-500">Random</Label>
                                    </div>
                                  )}
                                </div>
                                
                                {attr.fieldType === 'DROP_DOWN' || attr.fieldType === 'FIXED_DROP_DOWN' ? (
                                  <Select 
                                    value={bulkCreationConfig.stepAttributeValues[attr.guid]?.value || ''} 
                                    onValueChange={(value) => setBulkCreationConfig(prev => ({ 
                                      ...prev, 
                                      stepAttributeValues: { 
                                        ...prev.stepAttributeValues, 
                                        [attr.guid]: { 
                                          ...prev.stepAttributeValues[attr.guid],
                                          value, 
                                          random: false 
                                        } 
                                      } 
                                    }))}
                                  >
                                    <SelectTrigger className="w-full">
                                      <SelectValue placeholder={`Select ${attr.name.toLowerCase()}`} />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {attr.possibleValues?.map((option: string) => (
                                        <SelectItem key={option} value={option}>
                                          {option}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                ) : (
                                  <Input
                                    placeholder={`Enter ${attr.name.toLowerCase()}`}
                                    value={bulkCreationConfig.stepAttributeValues[attr.guid]?.value || ''}
                                    onChange={(e) => setBulkCreationConfig(prev => ({ 
                                      ...prev, 
                                      stepAttributeValues: { 
                                        ...prev.stepAttributeValues, 
                                        [attr.guid]: { 
                                          ...prev.stepAttributeValues[attr.guid],
                                          value: e.target.value, 
                                          random: false 
                                        } 
                                      } 
                                    }))}
                                    className="text-sm"
                                  />
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )
                    ))}
                  </CollapsibleContent>
                </Collapsible>
              )}

              {/* Action Buttons */}
              <div className="flex items-center justify-end space-x-3 pt-6 border-t border-gray-200 dark:border-gray-600">
                <Button
                  variant="outline"
                  onClick={() => setIsBulkCreationPanelOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  onClick={createEventsFromFlyout}
                  disabled={
                    !bulkCreationConfig.selectedTemplate || 
                    Object.values(bulkCreationConfig.selectedMonths).every(month => !month) ||
                    bulkCreationConfig.selectedYears.length === 0 ||
                    bulkCreationConfig.selectedDays.length === 0
                  }
                >
                  Create Events
                </Button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}