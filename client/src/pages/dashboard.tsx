import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import Header from "../components/layout/header";
import Sidebar from "../components/layout/sidebar";
import ObjectList from "../components/object-list";
import ObjectDetail from "../components/object-detail";
import PDFViewerModal from "../components/pdf-viewer-modal";
import ActionModal from "../components/action-modal";
import type { PlmObject, User } from "@shared/schema";

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const [user, setUser] = useState<User | null>(null);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [actionModalOpen, setActionModalOpen] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [currentPdfUrl, setCurrentPdfUrl] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState({
    active: true,
    draft: false,
    archived: false,
  });

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (!storedUser) {
      setLocation("/arena-login");
      return;
    }
    setUser(JSON.parse(storedUser));
  }, [setLocation]);

  const { data: objects = [], isLoading, error } = useQuery<PlmObject[]>({
    queryKey: ["/api/objects"],
    enabled: !!user,
  });

  const selectedObject = selectedObjectId ? objects.find(obj => obj.id === selectedObjectId) || null : null;

  // Set first object as selected by default
  useEffect(() => {
    if (objects.length > 0 && !selectedObjectId) {
      setSelectedObjectId(objects[0].id);
    }
  }, [objects, selectedObjectId]);

  const filteredObjects = objects.filter(obj => {
    // Apply search filter
    if (searchQuery && !obj.name.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }
    
    // Apply status filters
    if (filters.active && obj.status === "Active") return true;
    if (filters.draft && obj.status === "Draft") return true;
    if (filters.archived && obj.status === "Archived") return true;
    
    // If no filters are active, show all
    if (!filters.active && !filters.draft && !filters.archived) return true;
    
    return false;
  });

  const handleLogout = () => {
    localStorage.removeItem("user");
    setLocation("/arena-login");
  };

  const handleOpenPDF = (url: string) => {
    setCurrentPdfUrl(url);
    setPdfModalOpen(true);
  };

  if (!user) {
    return <div className="min-h-screen bg-ms-bg" />;
  }

  if (error) {
    return (
      <div className="min-h-screen bg-ms-bg flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-ms-text mb-2">Error loading data</h2>
          <p className="text-gray-600">Please try refreshing the page</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-ms-bg overflow-hidden">
      <Header
        user={user}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSidebarToggle={() => setSidebarOpen(!sidebarOpen)}
        onLogout={handleLogout}
        data-testid="header-main"
      />
      
      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          isOpen={sidebarOpen}
          filters={filters}
          onFiltersChange={setFilters}
          objectCounts={{
            active: objects.filter(obj => obj.status === "Active").length,
            draft: objects.filter(obj => obj.status === "Draft").length,
            archived: objects.filter(obj => obj.status === "Archived").length,
          }}
          data-testid="sidebar-main"
        />
        
        <div className="flex-1 flex overflow-hidden">
          <ObjectList
            objects={filteredObjects}
            selectedObjectId={selectedObjectId}
            onSelectObject={setSelectedObjectId}
            isLoading={isLoading}
            data-testid="object-list"
          />
          
          <ObjectDetail
            object={selectedObject}
            onOpenActionModal={() => setActionModalOpen(true)}
            onOpenPDF={handleOpenPDF}
            data-testid="object-detail"
          />
        </div>
      </div>

      <ActionModal
        isOpen={actionModalOpen}
        onClose={() => setActionModalOpen(false)}
        object={selectedObject}
        data-testid="action-modal"
      />

      <PDFViewerModal
        isOpen={pdfModalOpen}
        onClose={() => setPdfModalOpen(false)}
        pdfUrl={currentPdfUrl}
        data-testid="pdf-modal"
      />
    </div>
  );
}
