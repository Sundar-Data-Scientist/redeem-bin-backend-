import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { 
  Shield, 
  AlertTriangle, 
  CheckCircle, 
  XCircle, 
  FileText,
  Download,
  Eye,
  Clock,
  Globe,
  Link,
  Paperclip,
  Copy
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

interface EnhancedEmailAnalysisHistory {
  id: number;
  analysis_date: string;
  filename: string;
  sender_domain: string;
  origin_ip: string;
  spf_result: string;
  dkim_result: string;
  dmarc_result: string;
  system_verdict: string;
  ai_report: string;
  ai_report_status: string;
  ai_model: string;
  anomalies: string;
  links_count: number;
  attachments_count: number;
  route_hops: number;
  phishing_risk_level?: string;
  phishing_risk_score?: number;
  phishing_confidence?: number;
  phishing_high_risk_keywords?: string;
  phishing_medium_risk_keywords?: string;
  phishing_low_risk_keywords?: string;
  ai_short_summary?: string;
  short_summary?: string;
}

export const EmailAnalysisHistoryContent: React.FC = () => {
  const [enhancedHistory, setEnhancedHistory] = useState<EnhancedEmailAnalysisHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadEnhancedHistory();
  }, []);

  const loadEnhancedHistory = async () => {
    try {
      setLoading(true);
      const response = await fetch('http://localhost:8000/api/enhanced-email-analysis/history', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setEnhancedHistory(data);
      } else {
        setError('Failed to load enhanced email analysis history');
      }
    } catch (err) {
      setError('Error loading enhanced email analysis history');
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const getSecurityStatusColor = (result: string) => {
    return result === 'pass' ? 'bg-green-500' : 'bg-red-500';
  };

  const getSecurityStatusIcon = (result: string) => {
    return result === 'pass' ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />;
  };

  const getVerdictColor = (verdict: string) => {
    switch (verdict.toLowerCase()) {
      case 'safe':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'suspicious':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'malicious':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  // Format AI report text with bold topics and remove asterisks (same as EnhancedAnalysisResults)
  const formatAIReport = (report: string, senderDomain: string) => {
    const result = report
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') // Convert **text** to <strong>text</strong>
      .replace(/\*/g, '') // Remove remaining asterisks
      // Replace "Email Analysis" with "Security Report: [Sender Domain]"
      .replace(/Email Analysis/g, `Security Report: ${senderDomain}`)
      // Process each line to properly format section headers
      .split('\n')
      .map((line, index) => {
        const trimmedLine = line.trim();
        
        // Bold the main title
        if (trimmedLine.startsWith('Security Report:')) {
          return `<div class="font-bold text-lg mb-3">${trimmedLine}</div>`;
        }
        
        // Bold specific numbered sections
        if (trimmedLine.match(/^1\.\s*Executive Summary/)) {
          return `<div class="font-bold text-base mb-2 mt-4">${trimmedLine}</div>`;
        }
        if (trimmedLine.match(/^2\.\s*Risk Assessment/)) {
          return `<div class="font-bold text-base mb-2 mt-4">${trimmedLine}</div>`;
        }
        if (trimmedLine.match(/^3\.\s*Key Security Findings/)) {
          return `<div class="font-bold text-base mb-2 mt-4">${trimmedLine}</div>`;
        }
        if (trimmedLine.match(/^4\.\s*Recommendations for Further Investigation/)) {
          return `<div class="font-bold text-base mb-2 mt-4">${trimmedLine}</div>`;
        }
        if (trimmedLine.match(/^5\.\s*Overall Verdict/)) {
          return `<div class="font-bold text-base mb-2 mt-4">${trimmedLine}</div>`;
        }
        if (trimmedLine.match(/^6\.\s*Final Recommendation/)) {
          return `<div class="font-bold text-base mb-2 mt-4">${trimmedLine}</div>`;
        }
        
        // Handle other numbered sections
        if (trimmedLine.match(/^\d+\.\s*[A-Z]/)) {
          return `<div class="font-bold text-base mb-2 mt-4">${trimmedLine}</div>`;
        }
        
        // Handle lines starting with ** or #
        if (trimmedLine.startsWith('**') || trimmedLine.startsWith('#')) {
          return `<div class="font-bold text-lg mb-2">${trimmedLine.replace(/\*\*/g, '')}</div>`;
        }
        
        // Regular content lines
        return `<div class="mb-1">${line}</div>`;
      })
      .join('');
    
    return result;
  };

  // Download AI report as PDF (render text)
  const downloadAIReportPDF = async (analysis: EnhancedEmailAnalysisHistory) => {
    if (!analysis.ai_report) return;

    try {
      const pdf = new jsPDF('p', 'mm', 'a4');

      const margin = 15;
      const pageWidth = 210;
      const pageHeight = 297;
      const contentWidth = pageWidth - margin * 2;

      // Background
      pdf.setFillColor(26, 29, 45);
      pdf.rect(0, 0, pageWidth, pageHeight, 'F');

      // Logo
      try {
        const res = await fetch('/s.png');
        if (res.ok) {
          const blob = await res.blob();
          const dataUrl = await new Promise<string>((resolve) => {
            const r = new FileReader();
            r.onload = () => resolve(r.result as string);
            r.readAsDataURL(blob);
          });
          pdf.addImage(dataUrl, 'PNG', 170, 10, 30, 15);
        }
      } catch {}

      // Header
      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(14);
      pdf.text('Yespanchi - Email Scan Guardian', margin, 14);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.text('Website: https://www.yespanchi.tech', margin, 20);
      pdf.text('Contact: 9360784554', margin, 25);
      pdf.text('Address: TM Maistry Street Extn Thiruvanmiyur Chennai', margin, 30);

      // Title/meta
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(16);
      pdf.text('AI Forensic Email Report', pageWidth / 2, 45, { align: 'center' as any });
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10);
      pdf.text(`File: ${analysis.filename}`, margin, 51);
      pdf.text(`Generated: ${new Date(analysis.analysis_date).toLocaleString()}`, margin, 56);

      // Add phishing risk donut chart if phishing data exists
      if (analysis.phishing_risk_level && analysis.phishing_risk_score !== undefined) {
        const chartY = 65;
        const chartCenterX = pageWidth - 60; // Right side of page
        const chartCenterY = chartY + 15;
        const outerRadius = 20;
        const innerRadius = 12;
        
        // Get risk color
        const getRiskColor = (riskLevel: string) => {
          switch (riskLevel.toLowerCase()) {
            case 'high': return [239, 68, 68]; // red-500
            case 'medium': return [0, 255, 255]; // cyan (matching the chart color)
            case 'low': return [16, 185, 129]; // emerald-500
            case 'very low': return [107, 114, 128]; // gray-500
            default: return [107, 114, 128];
          }
        };
        
        const riskColor = getRiskColor(analysis.phishing_risk_level);
        const riskScore = analysis.phishing_risk_score;
        
        // Draw background circle (full circle in light gray)
        pdf.setFillColor(229, 231, 235); // gray-200
        pdf.circle(chartCenterX, chartCenterY, outerRadius, 'F');
        
        // Draw risk score portion as a sector using multiple small arcs
        pdf.setFillColor(riskColor[0], riskColor[1], riskColor[2]);
        const riskAngle = (riskScore / 100) * 360;
        const startAngle = 90; // Start from top
        const endAngle = startAngle + riskAngle;
        
        // Draw the risk score sector by drawing multiple small arcs
        for (let angle = startAngle; angle < endAngle; angle += 5) {
          const x1 = chartCenterX + outerRadius * Math.cos((angle - 90) * Math.PI / 180);
          const y1 = chartCenterY + outerRadius * Math.sin((angle - 90) * Math.PI / 180);
          const x2 = chartCenterX + outerRadius * Math.cos((angle + 5 - 90) * Math.PI / 180);
          const y2 = chartCenterY + outerRadius * Math.sin((angle + 5 - 90) * Math.PI / 180);
          
          pdf.setDrawColor(riskColor[0], riskColor[1], riskColor[2]);
          pdf.setLineWidth(2);
          pdf.line(x1, y1, x2, y2);
        }
        
        // Draw inner circle (donut hole) - this creates the donut effect
        pdf.setFillColor(26, 29, 45); // background color
        pdf.circle(chartCenterX, chartCenterY, innerRadius, 'F');
        
        // Add risk score text in center
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(10);
        pdf.setTextColor(255, 255, 255);
        const scoreText = `${riskScore}%`;
        const textWidth = pdf.getTextWidth(scoreText);
        pdf.text(scoreText, chartCenterX - textWidth/2, chartCenterY + 2);
        
        // Add "Risk Score" label below
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
        const labelText = 'Risk Score';
        const labelWidth = pdf.getTextWidth(labelText);
        pdf.text(labelText, chartCenterX - labelWidth/2, chartCenterY + 8);
        
        // Add risk level and confidence info
        pdf.setFontSize(8);
        pdf.text(`Level: ${analysis.phishing_risk_level}`, chartCenterX - 25, chartCenterY + 15);
        if (analysis.phishing_confidence) {
          pdf.text(`Confidence: ${(analysis.phishing_confidence * 100).toFixed(1)}%`, chartCenterX - 25, chartCenterY + 20);
        }
        
        // Add "Phishing Risk Assessment" title above the chart
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(10);
        pdf.setTextColor(255, 255, 255);
        const titleText = 'Phishing Risk Assessment';
        const titleWidth = pdf.getTextWidth(titleText);
        pdf.text(titleText, chartCenterX - titleWidth/2, chartY - 5);
      }

      // Body
      const addFooter = () => {
        pdf.setFontSize(8);
        pdf.text('Yespanchi • https://www.yespanchi.tech • 9360784554', margin, pageHeight - 12);
      };
      addFooter();

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(12);
      const headerTop = 20;
      const separatorY = headerTop + 105; // first-page separator
      const bodyStartY = headerTop + 115;
      const subsequentSeparatorY = 30;
      const subsequentBodyStartY = subsequentSeparatorY + 10;
      // Draw separator for first page to mirror live analyzer
      pdf.setDrawColor(255, 255, 255);
      pdf.line(margin, separatorY, pageWidth - margin, separatorY);
      let y = bodyStartY;
      const lines = analysis.ai_report
        .replace(/\r/g, '')
        .replace(/\t/g, ' ')
        .replace(/\*\*/g, '')
        .split('\n');

      for (const rawLine of lines) {
        const line = rawLine || ' ';
        const isHeading = /^\s*\d+\.\s/.test(line);
        const isBullet = /^\s*\*/.test(line);
        if (isHeading) {
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(12);
        } else {
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(10);
        }

        const indentX = isBullet ? margin + 6 : margin;
        const availableWidth = pageWidth - indentX - margin;
        const wrapped = pdf.splitTextToSize(line.replace(/^\s*\*\s*/, '• '), availableWidth);
        const lineHeight = isHeading ? 6 : 5; // reduced spacing
        const needed = wrapped.length * lineHeight + (isHeading ? 1 : 0);
        if (y + needed > pageHeight - 18) {
          pdf.addPage();
          pdf.setFillColor(26, 29, 45);
          pdf.rect(0, 0, pageWidth, pageHeight, 'F');
          try {
            const res2 = await fetch('/s.png');
            if (res2.ok) {
              const b2 = await res2.blob();
              const d2 = await new Promise<string>((resolve) => {
                const r2 = new FileReader();
                r2.onload = () => resolve(r2.result as string);
                r2.readAsDataURL(b2);
              });
              pdf.addImage(d2, 'PNG', 170, 10, 30, 15);
            }
          } catch {}
          pdf.setTextColor(255, 255, 255);
          // Redraw compact separator and footer for consistency
          pdf.setDrawColor(255, 255, 255);
          pdf.line(margin, subsequentSeparatorY, pageWidth - margin, subsequentSeparatorY);
          addFooter();
          // Restore body font after footer
          pdf.setTextColor(255, 255, 255);
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(10);
          y = subsequentBodyStartY;
        }
        pdf.text(wrapped, indentX, y);
        y += wrapped.length * lineHeight + 1;
        if (isHeading) {
          y += 1; // slight extra spacing after headings, no underline
        }
      }

      const filename = `${analysis.filename.replace('.eml', '')}_ai_report.pdf`;
      pdf.save(filename);
    } catch (e) {
      console.error('Error generating text PDF (history):', e);
    }
  };

  const downloadAIReport = (analysis: EnhancedEmailAnalysisHistory) => {
    if (!analysis.ai_report) return;
    
    const blob = new Blob([analysis.ai_report], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${analysis.filename.replace('.eml', '')}_ai_report.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p>Loading enhanced email analysis history...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  if (enhancedHistory.length === 0) {
    return (
      <div className="text-center p-8">
        <Shield className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
        <h3 className="text-lg font-semibold mb-2">No Enhanced Email Analysis History</h3>
        <p className="text-muted-foreground">
          Start analyzing emails to see your enhanced analysis history here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-6 h-6 text-primary" />
            Enhanced Email Analysis History
          </CardTitle>
          <CardDescription>
            View detailed analysis results with AI-generated forensic reports
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {enhancedHistory.map((analysis) => (
              <Card key={analysis.id} className="border-l-4 border-l-blue-500">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-muted-foreground" />
                        <span className="font-medium">{analysis.filename}</span>
                        <Badge variant="outline" className="text-xs">
                          {new Date(analysis.analysis_date).toLocaleDateString()}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Clock className="w-3 h-3" />
                        {new Date(analysis.analysis_date).toLocaleString()}
                      </div>
                    </div>
                    <Badge className={getVerdictColor(analysis.system_verdict)}>
                      {analysis.system_verdict}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <Tabs defaultValue="summary" className="w-full">
                    <TabsList className="grid w-full grid-cols-4">
                      <TabsTrigger value="summary">Summary</TabsTrigger>
                      <TabsTrigger value="security">Security</TabsTrigger>
                      <TabsTrigger value="ai-report">AI Report</TabsTrigger>
                      <TabsTrigger value="details">Details</TabsTrigger>
                    </TabsList>

                    <TabsContent value="summary" className="space-y-3">
                      {(() => {
                        const summaryText = (analysis.ai_short_summary || (analysis as any).short_summary || '').trim();
                        if (!summaryText) return null;
                        const copyToClipboard = async () => {
                          try {
                            await navigator.clipboard.writeText(summaryText);
                          } catch {}
                        };
                        return (
                          <div className="rounded-lg border bg-gradient-to-br from-muted/40 to-muted/10 p-4">
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <Shield className="w-4 h-4 text-primary" />
                                <div className="text-xs uppercase tracking-wide text-muted-foreground">AI Summary</div>
                              </div>
                              <Button variant="outline" size="icon" className="h-7 w-7" onClick={copyToClipboard}>
                                <Copy className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                            <div className="text-sm leading-relaxed bg-background/60 border rounded-md p-3">
                              <span className="opacity-70 mr-1">“</span>
                              {summaryText}
                              <span className="opacity-70 ml-1">”</span>
                            </div>
                          </div>
                        );
                      })()}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="text-center p-3 bg-muted/30 rounded-lg">
                          <Globe className="w-5 h-5 mx-auto mb-2 text-blue-600" />
                          <div className="text-sm font-medium">{analysis.sender_domain}</div>
                          <div className="text-xs text-muted-foreground">Sender Domain</div>
                        </div>
                        <div className="text-center p-3 bg-muted/30 rounded-lg">
                          <div className="text-sm font-medium">{analysis.origin_ip}</div>
                          <div className="text-xs text-muted-foreground">Origin IP</div>
                        </div>
                        <div className="text-center p-3 bg-muted/30 rounded-lg">
                          <Link className="w-5 h-5 mx-auto mb-2 text-green-600" />
                          <div className="text-sm font-medium">{analysis.links_count}</div>
                          <div className="text-xs text-muted-foreground">Links</div>
                        </div>
                        <div className="text-center p-3 bg-muted/30 rounded-lg">
                          <Paperclip className="w-5 h-5 mx-auto mb-2 text-orange-600" />
                          <div className="text-sm font-medium">{analysis.attachments_count}</div>
                          <div className="text-xs text-muted-foreground">Attachments</div>
                        </div>
                      </div>
                    </TabsContent>

                    <TabsContent value="security" className="space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="flex items-center gap-3 p-3 rounded-lg border">
                          <div className={`w-3 h-3 rounded-full ${getSecurityStatusColor(analysis.spf_result)}`}></div>
                          <div>
                            <p className="font-medium">SPF</p>
                            <p className="text-sm text-muted-foreground">{analysis.spf_result}</p>
                          </div>
                          {getSecurityStatusIcon(analysis.spf_result)}
                        </div>
                        
                        <div className="flex items-center gap-3 p-3 rounded-lg border">
                          <div className={`w-3 h-3 rounded-full ${getSecurityStatusColor(analysis.dkim_result)}`}></div>
                          <div>
                            <p className="font-medium">DKIM</p>
                            <p className="text-sm text-muted-foreground">{analysis.dkim_result}</p>
                          </div>
                          {getSecurityStatusIcon(analysis.dkim_result)}
                        </div>
                        
                        <div className="flex items-center gap-3 p-3 rounded-lg border">
                          <div className={`w-3 h-3 rounded-full ${getSecurityStatusColor(analysis.dmarc_result)}`}></div>
                          <div>
                            <p className="font-medium">DMARC</p>
                            <p className="text-sm text-muted-foreground">{analysis.dmarc_result}</p>
                          </div>
                          {getSecurityStatusIcon(analysis.dmarc_result)}
                        </div>
                      </div>

                      {analysis.anomalies && (
                        <div>
                          <h4 className="font-medium mb-2">Security Anomalies</h4>
                          <div className="space-y-1">
                            {analysis.anomalies.split(', ').map((anomaly, index) => (
                              <div key={index} className="flex items-center gap-2 text-sm">
                                <AlertTriangle className="w-3 h-3 text-amber-600" />
                                <span>{anomaly}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </TabsContent>

                    <TabsContent value="ai-report" className="space-y-3">
                      {analysis.ai_report ? (
                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2">
                              <Shield className="w-4 h-4 text-blue-600" />
                              <span className="font-medium">AI Forensic Report</span>
                              <Badge variant="outline" className="text-xs">
                                {analysis.ai_model}
                              </Badge>
                            </div>
                            <div className="flex gap-2">
                              <Button 
                                variant="outline" 
                                size="sm"
                                onClick={() => downloadAIReport(analysis)}
                              >
                                <Download className="w-4 h-4 mr-2" />
                                TXT
                              </Button>
                              <Button 
                                variant="outline" 
                                size="sm"
                                onClick={() => downloadAIReportPDF(analysis)}
                              >
                                <Download className="w-4 h-4 mr-2" />
                                PDF
                              </Button>
                            </div>
                          </div>
                          
                          
                          
                          <div className="bg-muted/30 rounded-lg p-4 max-h-96 overflow-y-auto">
                            <pre className="text-sm whitespace-pre-wrap font-mono">
                              {analysis.ai_report}
                            </pre>
                          </div>
                          
                          <div className="mt-3 text-xs text-muted-foreground">
                            Status: {analysis.ai_report_status} | Generated: {new Date(analysis.analysis_date).toLocaleString()}
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-8 text-muted-foreground">
                          <Shield className="w-12 h-12 mx-auto mb-2 opacity-50" />
                          <p>No AI report available for this analysis</p>
                        </div>
                      )}
                    </TabsContent>

                    <TabsContent value="details" className="space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <h4 className="font-medium mb-2">Analysis Details</h4>
                          <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Route Hops:</span>
                              <span>{analysis.route_hops}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">AI Model:</span>
                              <span>{analysis.ai_model}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Report Status:</span>
                              <Badge variant="outline" className="text-xs">
                                {analysis.ai_report_status}
                              </Badge>
                            </div>
                          </div>
                        </div>
                        
                        <div>
                          <h4 className="font-medium mb-2">File Information</h4>
                          <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Filename:</span>
                              <span className="font-mono text-xs">{analysis.filename}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Analysis ID:</span>
                              <span className="font-mono text-xs">#{analysis.id}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </TabsContent>
                  </Tabs>
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
