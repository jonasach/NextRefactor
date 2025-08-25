import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { 
  Copy, 
  Share, 
  History, 
  Archive, 
  X 
} from "lucide-react";
import type { PlmObject } from "@shared/schema";

interface ActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  object: PlmObject | null;
}

export default function ActionModal({ isOpen, onClose, object }: ActionModalProps) {
  const actions = [
    {
      id: "duplicate",
      icon: Copy,
      title: "Duplicate Object",
      description: "Create a copy of this object",
      color: "blue",
    },
    {
      id: "share",
      icon: Share,
      title: "Share Object",
      description: "Share with team members",
      color: "green",
    },
    {
      id: "history",
      icon: History,
      title: "Version History",
      description: "View all versions",
      color: "purple",
    },
    {
      id: "archive",
      icon: Archive,
      title: "Archive Object",
      description: "Move to archive",
      color: "red",
    },
  ];

  const getActionColorClasses = (color: string) => {
    switch (color) {
      case "blue":
        return "bg-blue-100 text-blue-600";
      case "green":
        return "bg-green-100 text-green-600";
      case "purple":
        return "bg-purple-100 text-purple-600";
      case "red":
        return "bg-red-100 text-red-600";
      default:
        return "bg-gray-100 text-gray-600";
    }
  };

  const handleActionClick = (actionId: string) => {
    // Handle action execution here
    console.log(`Executing action: ${actionId} for object:`, object?.id);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl" data-testid="action-modal-content">
        <DialogHeader className="flex flex-row items-center justify-between">
          <DialogTitle className="text-xl font-semibold text-ms-text">
            Object Actions
          </DialogTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="p-2 hover:bg-gray-100"
            data-testid="button-close-action-modal"
          >
            <X className="h-4 w-4 text-gray-400" />
          </Button>
        </DialogHeader>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <Button
                key={action.id}
                variant="ghost"
                onClick={() => handleActionClick(action.id)}
                className="flex items-center space-x-3 p-4 border border-ms-border rounded-lg hover:bg-gray-50 transition-colors text-left h-auto justify-start"
                data-testid={`action-${action.id}`}
              >
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${getActionColorClasses(action.color)}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-medium text-ms-text">{action.title}</p>
                  <p className="text-xs text-gray-500">{action.description}</p>
                </div>
              </Button>
            );
          })}
        </div>
        
        <div className="flex justify-end space-x-3 mt-6 pt-4 border-t border-ms-border">
          <Button
            variant="outline"
            onClick={onClose}
            data-testid="button-cancel-action"
          >
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
