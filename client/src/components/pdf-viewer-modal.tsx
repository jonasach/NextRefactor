import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Download, Printer, X, FileText } from "lucide-react";

interface PDFViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  pdfUrl: string | null;
}

export default function PDFViewerModal({ isOpen, onClose, pdfUrl }: PDFViewerModalProps) {
  const handleDownload = () => {
    if (pdfUrl) {
      const link = document.createElement('a');
      link.href = pdfUrl;
      link.download = pdfUrl.split('/').pop() || 'document.pdf';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handlePrint = () => {
    if (pdfUrl) {
      const iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      iframe.src = pdfUrl;
      document.body.appendChild(iframe);
      iframe.onload = () => {
        iframe.contentWindow?.print();
        document.body.removeChild(iframe);
      };
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl h-[90vh] flex flex-col p-0" data-testid="pdf-modal-content">
        <DialogHeader className="flex flex-row items-center justify-between p-4 border-b border-ms-border">
          <div className="flex items-center space-x-3">
            <FileText className="h-5 w-5 text-red-600" />
            <DialogTitle className="text-lg font-semibold text-ms-text">
              {pdfUrl ? pdfUrl.split('/').pop() || 'Document' : 'PDF Viewer'}
            </DialogTitle>
          </div>
          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDownload}
              className="p-2 hover:bg-gray-100"
              title="Download"
              data-testid="button-download-pdf"
            >
              <Download className="h-4 w-4 text-gray-600" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handlePrint}
              className="p-2 hover:bg-gray-100"
              title="Printer"
              data-testid="button-print-pdf"
            >
              <Printer className="h-4 w-4 text-gray-600" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="p-2 hover:bg-gray-100"
              data-testid="button-close-pdf"
            >
              <X className="h-4 w-4 text-gray-400" />
            </Button>
          </div>
        </DialogHeader>
        
        <div className="flex-1 bg-gray-100 flex items-center justify-center">
          {pdfUrl ? (
            <iframe
              src={pdfUrl}
              className="w-full h-full border-none"
              title="PDF Viewer"
              data-testid="pdf-iframe"
            />
          ) : (
            <div className="text-center">
              <FileText className="h-16 w-16 text-gray-400 mx-auto mb-4" />
              <p className="text-lg text-gray-600 mb-2">PDF Viewer</p>
              <p className="text-sm text-gray-500">No PDF selected for viewing</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
