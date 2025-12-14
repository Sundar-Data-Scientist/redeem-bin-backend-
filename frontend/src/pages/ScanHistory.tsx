import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, History, FileText, Download, Eye, Calendar, AlertTriangle, Shield } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/components/ui/use-toast";

interface ScanHistoryItem {
  id: number;
  title: string;
  scan_date: string;
  critical: number;
  high: number;
  medium: number;
  low: number;
  informational: number;
  report: string;
  user_email?: string;
  is_owned_by_user?: boolean;
}

const ScanHistory = () => {
  const [scanHistory, setScanHistory] = useState<ScanHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState<string>("");
  const [selectedTitle, setSelectedTitle] = useState<string>("");
  const { toast } = useToast();

  const API_BASE_URL = (import.meta as any)?.env?.VITE_API_BASE_URL || (typeof window !== 'undefined' ? `${window.location.protocol}//${window.location.hostname}:8000` : 'http://localhost:8000');

  useEffect(() => {
    fetchScanHistory();
  }, []);

  const fetchScanHistory = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/scan/history`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      setScanHistory(data);
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to load scan history: ${error}`,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const downloadPDF = async (scanId: number, title: string) => {
    try {
      const response = await fetch(`${API_BASE_URL}/scan/pdf/${scanId}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `Vulnerability_Report_${scanId}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "Success",
        description: "PDF report downloaded successfully",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to download PDF: ${error}`,
        variant: "destructive",
      });
    }
  };

  const getSeverityColor = (severity: string, count: number) => {
    if (count === 0) return 'bg-gray-500/20 text-gray-400';
    switch (severity.toLowerCase()) {
      case 'critical': return 'bg-red-500/20 text-red-400';
      case 'high': return 'bg-orange-500/20 text-orange-400';
      case 'medium': return 'bg-yellow-500/20 text-yellow-400';
      case 'low': return 'bg-blue-500/20 text-blue-400';
      case 'informational': return 'bg-green-500/20 text-green-400';
      default: return 'bg-gray-500/20 text-gray-400';
    }
  };

  const getTotalVulnerabilities = (item: ScanHistoryItem) => {
    return item.critical + item.high + item.medium + item.low + item.informational;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card shadow-card">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" asChild>
              <Link to="/vulnerable-scanner">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Scanner
              </Link>
            </Button>
            <div className="flex items-center gap-3 ml-4">
              <History className="w-8 h-8 text-primary" />
              <div>
                <h1 className="text-2xl font-bold">Scan History</h1>
                <p className="text-sm text-muted-foreground">
                  View and manage your vulnerability scan reports
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-12">
        <div className="space-y-6">
            {loading ? (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
                <p className="text-muted-foreground">Loading scan history...</p>
              </div>
            ) : scanHistory.length === 0 ? (
              <div className="text-center py-12">
                <AlertTriangle className="w-16 h-16 mx-auto mb-4 text-muted-foreground opacity-50" />
                <h3 className="text-lg font-semibold mb-2">No Scan History</h3>
                <p className="text-muted-foreground mb-4">
                  You haven't performed any vulnerability scans yet.
                </p>
                <Button asChild>
                  <Link to="/vulnerable-scanner">
                    Start Your First Scan
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Historical scans notice */}
                {scanHistory.some(item => !item.is_owned_by_user) && (
                  <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="w-5 h-5 text-yellow-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <h3 className="font-medium text-yellow-800 dark:text-yellow-200 mb-1">
                          Historical Scans Available
                        </h3>
                        <p className="text-sm text-yellow-700 dark:text-yellow-300">
                          Some scans were performed before user authentication was implemented. 
                          These historical scans are marked with a "Historical" badge and are available for reference.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
                
                <div className="flex items-center justify-between">
                  <h2 className="text-3xl font-bold">Vulnerability Scan Reports</h2>
                  <Badge variant="outline" className="text-sm">
                    {scanHistory.length} Total Scans
                  </Badge>
                </div>

                <div className="grid gap-6">
                  {scanHistory.map((item) => (
                    <Card key={item.id} className="bg-gradient-card border-border shadow-card hover:shadow-glow transition-all duration-300">
                      <CardHeader>
                        <div className="flex items-start justify-between">
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <CardTitle className="text-xl">{item.title}</CardTitle>
                              {!item.is_owned_by_user && (
                                <Badge variant="secondary" className="text-xs bg-yellow-500/20 text-yellow-600 dark:text-yellow-400">
                                  Historical
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <Calendar className="w-4 h-4" />
                              {formatDate(item.scan_date)}
                            </div>
                          </div>
                          <Badge variant="outline" className="text-xs">
                            ID: {item.id}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        {/* Vulnerability Counts */}
                        <div>
                          <div className="text-sm font-medium mb-3">Vulnerability Distribution:</div>
                          <div className="grid grid-cols-5 gap-3">
                            <div className="text-center">
                              <div className={`w-12 h-12 rounded-full ${getSeverityColor('critical', item.critical)} mx-auto mb-2 flex items-center justify-center font-bold text-sm`}>
                                {item.critical}
                              </div>
                              <div className="text-xs text-muted-foreground">Critical</div>
                            </div>
                            <div className="text-center">
                              <div className={`w-12 h-12 rounded-full ${getSeverityColor('high', item.high)} mx-auto mb-2 flex items-center justify-center font-bold text-sm`}>
                                {item.high}
                              </div>
                              <div className="text-xs text-muted-foreground">High</div>
                            </div>
                            <div className="text-center">
                              <div className={`w-12 h-12 rounded-full ${getSeverityColor('medium', item.medium)} mx-auto mb-2 flex items-center justify-center font-bold text-sm`}>
                                {item.medium}
                              </div>
                              <div className="text-xs text-muted-foreground">Medium</div>
                            </div>
                            <div className="text-center">
                              <div className={`w-12 h-12 rounded-full ${getSeverityColor('low', item.low)} mx-auto mb-2 flex items-center justify-center font-bold text-sm`}>
                                {item.low}
                              </div>
                              <div className="text-xs text-muted-foreground">Low</div>
                            </div>
                            <div className="text-center">
                              <div className={`w-12 h-12 rounded-full ${getSeverityColor('informational', item.informational)} mx-auto mb-2 flex items-center justify-center font-bold text-sm`}>
                                {item.informational}
                              </div>
                              <div className="text-xs text-muted-foreground">Info</div>
                            </div>
                          </div>
                        </div>

                        {/* Summary */}
                        <div className="bg-secondary/20 rounded-lg p-3">
                          <div className="text-sm">
                            <strong>Total Vulnerabilities:</strong> {getTotalVulnerabilities(item)}
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex gap-3">
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button 
                                variant="outline" 
                                size="sm"
                                onClick={() => {
                                  setSelectedReport(item.report || "No report available");
                                  setSelectedTitle(item.title);
                                }}
                              >
                                <Eye className="w-4 h-4 mr-2" />
                                View AI Report
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-4xl max-h-[80vh]">
                              <DialogHeader>
                                <DialogTitle>AI Analysis Report - {selectedTitle}</DialogTitle>
                              </DialogHeader>
                              <ScrollArea className="h-[60vh] w-full rounded-md border p-4">
                                <div className="whitespace-pre-wrap text-sm">
                                  {selectedReport}
                                </div>
                              </ScrollArea>
                            </DialogContent>
                          </Dialog>

                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => downloadPDF(item.id, item.title)}
                          >
                            <Download className="w-4 h-4 mr-2" />
                            Download PDF
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}
        </div>
      </main>
    </div>
  );
};

export default ScanHistory;
