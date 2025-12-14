import React, { useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { 
  Shield, 
  AlertTriangle, 
  CheckCircle, 
  XCircle, 
  Globe, 
  MapPin, 
  Link, 
  Paperclip, 
  FileText,
  ExternalLink,
  Download,
  Eye,
  AlertCircle
} from 'lucide-react';
import type { EnhancedEmailAnalysis } from '@/utils/enhancedEmailAnalyzer';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import PhishingRiskChart from './PhishingRiskChart';

interface EnhancedAnalysisResultsProps {
  analysis: EnhancedEmailAnalysis;
}

export const EnhancedAnalysisResults: React.FC<EnhancedAnalysisResultsProps> = ({ analysis }) => {
  const aiReportRef = useRef<HTMLDivElement>(null);

  const getSecurityStatusColor = (result: string) => {
    return result === 'pass' ? 'bg-green-500' : 'bg-red-500';
  };

  const getSecurityStatusIcon = (result: string) => {
    return result === 'pass' ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />;
  };

  // Format AI report text with bold topics and remove asterisks
  const formatAIReport = (report: string) => {
    console.log('Formatting AI report:', report); // Debug log
    const result = report
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') // Convert **text** to <strong>text</strong>
      .replace(/\*/g, '') // Remove remaining asterisks
      // Replace "Email Analysis" with "Security Report: [Sender Domain]"
      .replace(/Email Analysis/g, `Security Report: ${analysis.sender_domain}`)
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
    
    console.log('Formatted AI report result:', result); // Debug log
    return result;
  };

  // Download AI report as PDF (render text, not screenshot)
  const downloadAIReportPDF = async () => {
    if (!analysis.aiReport?.report) return;

    try {
      const pdf = new jsPDF('p', 'mm', 'a4');

      // Layout
      const margin = 15;
      const pageWidth = 210;
      const pageHeight = 297;
      const contentWidth = pageWidth - margin * 2;
      const headerTop = 20;

      // Background
      pdf.setFillColor(26, 29, 45);
      pdf.rect(0, 0, pageWidth, pageHeight, 'F');

      // Logo
      try {
        const res = await fetch('/s.png');
        if (res.ok) {
          const blob = await res.blob();
          const dataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.readAsDataURL(blob);
          });
          pdf.addImage(dataUrl, 'PNG', 170, 10, 30, 15);
        }
      } catch {}

      // Company header
      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(14);
      pdf.text('Yespanchi - Email Scan Guardian', margin, headerTop - 6);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.text('Website: https://www.yespanchi.tech', margin, headerTop);
      pdf.text('Contact: 9360784554', margin, headerTop + 5);
      pdf.text('Address: TM Maistry Street Extn Thiruvanmiyur Chennai', margin, headerTop + 10);

      // Title
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(16);
      pdf.text('Email Security Analysis Report', pageWidth / 2, headerTop + 20, { align: 'center' as any });

      // Meta
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10);
      pdf.text(`File: ${analysis.filename}`, margin, headerTop + 30);
      pdf.text(`Generated: ${new Date().toLocaleString()}`, margin, headerTop + 35);

      // Summary
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(12);
      pdf.text('Analysis Summary', margin, headerTop + 45);

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10);
      pdf.text('Authentication:', margin, headerTop + 55);
      pdf.text(`SPF: ${analysis.spf_result}`, margin + 10, headerTop + 60);
      pdf.text(`DKIM: ${analysis.dkim_result}`, margin + 10, headerTop + 65);
      pdf.text(`DMARC: ${analysis.dmarc_result}`, margin + 10, headerTop + 70);
      pdf.text(`Security Issues: ${analysis.anomalies.length} Issues`, margin, headerTop + 80);
      pdf.text(
        analysis.phishingAnalysis
          ? `Phishing Risk: ${analysis.phishingAnalysis.risk_level} (${analysis.phishingAnalysis.confidence}%)`
          : 'Phishing Risk: Not Analyzed',
        margin,
        headerTop + 90
      );
      
      // Add phishing risk visualization using screenshot
      if (analysis.phishingAnalysis) {
        const phishingY = headerTop + 100;
        
        try {
          // Find the PhishingRiskChart component in the DOM
          const chartElement = document.querySelector('[data-testid="phishing-risk-chart"]') as HTMLElement || 
                              document.querySelector('.phishing-risk-chart') as HTMLElement ||
                              document.querySelector('canvas') as HTMLElement ||
                              (document.querySelector('svg') as unknown as HTMLElement);
          
          console.log('Chart element found:', chartElement);
          console.log('Chart element type:', chartElement?.tagName);
          
          if (chartElement) {
            // Wait a bit for the chart to fully render
            await new Promise(resolve => setTimeout(resolve, 1000));
            
            // Import html2canvas dynamically
            const html2canvas = (await import('html2canvas')).default;
            
            // Capture the chart as an image
            const canvas = await html2canvas(chartElement, {
              backgroundColor: '#1a1d2d', // Match PDF background
              scale: 2, // Higher resolution
              useCORS: true,
              allowTaint: true,
              logging: true, // Enable logging for debugging
              width: chartElement.offsetWidth,
              height: chartElement.offsetHeight
            });
            
            // Convert to data URL
            const imgData = canvas.toDataURL('image/png');
            
            // Add the image to PDF
            const imgWidth = 80;
            const imgHeight = 60;
            pdf.addImage(imgData, 'PNG', margin, phishingY, imgWidth, imgHeight);
            
            console.log('Phishing chart screenshot added to PDF successfully');
          } else {
            console.log('Phishing chart element not found, using fallback visual');
            
            // Fallback: Create a simple visual representation
            const cardWidth = 45;
            const cardHeight = 25;
            const cardSpacing = 5;
            const startX = margin;
            
            // Card 1: Risk Level
            pdf.setFillColor(40, 44, 60);
            pdf.rect(startX, phishingY, cardWidth, cardHeight, 'F');
            pdf.setDrawColor(100, 100, 100);
            pdf.rect(startX, phishingY, cardWidth, cardHeight, 'S');
            
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(12);
            const riskLevelColor = analysis.phishingAnalysis.risk_level === 'High' ? [239, 68, 68] :
                                  analysis.phishingAnalysis.risk_level === 'Medium' ? [245, 158, 11] :
                                  analysis.phishingAnalysis.risk_level === 'Low' ? [16, 185, 129] : [107, 114, 128];
            pdf.setTextColor(riskLevelColor[0], riskLevelColor[1], riskLevelColor[2]);
            const riskLevelText = analysis.phishingAnalysis.risk_level;
            const riskLevelWidth = pdf.getTextWidth(riskLevelText);
            pdf.text(riskLevelText, startX + cardWidth/2 - riskLevelWidth/2, phishingY + 12);
            
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(8);
            pdf.setTextColor(200, 200, 200);
            const riskLevelLabel = 'Risk Level';
            const riskLevelLabelWidth = pdf.getTextWidth(riskLevelLabel);
            pdf.text(riskLevelLabel, startX + cardWidth/2 - riskLevelLabelWidth/2, phishingY + 18);
            
            // Card 2: Risk Score
            const card2X = startX + cardWidth + cardSpacing;
            pdf.setFillColor(40, 44, 60);
            pdf.rect(card2X, phishingY, cardWidth, cardHeight, 'F');
            pdf.setDrawColor(100, 100, 100);
            pdf.rect(card2X, phishingY, cardWidth, cardHeight, 'S');
            
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(12);
            pdf.setTextColor(0, 255, 255);
            const riskScoreText = analysis.phishingAnalysis.risk_score.toString();
            const riskScoreWidth = pdf.getTextWidth(riskScoreText);
            pdf.text(riskScoreText, card2X + cardWidth/2 - riskScoreWidth/2, phishingY + 12);
            
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(8);
            pdf.setTextColor(200, 200, 200);
            const riskScoreLabel = 'Risk Score';
            const riskScoreLabelWidth = pdf.getTextWidth(riskScoreLabel);
            pdf.text(riskScoreLabel, card2X + cardWidth/2 - riskScoreLabelWidth/2, phishingY + 18);
            
            // Card 3: Confidence
            const card3X = card2X + cardWidth + cardSpacing;
            pdf.setFillColor(40, 44, 60);
            pdf.rect(card3X, phishingY, cardWidth, cardHeight, 'F');
            pdf.setDrawColor(100, 100, 100);
            pdf.rect(card3X, phishingY, cardWidth, cardHeight, 'S');
            
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(12);
            pdf.setTextColor(0, 255, 255);
            const confidenceText = `${analysis.phishingAnalysis.confidence.toFixed(0)}%`;
            const confidenceWidth = pdf.getTextWidth(confidenceText);
            pdf.text(confidenceText, card3X + cardWidth/2 - confidenceWidth/2, phishingY + 12);
            
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(8);
            pdf.setTextColor(200, 200, 200);
            const confidenceLabel = 'Confidence';
            const confidenceLabelWidth = pdf.getTextWidth(confidenceLabel);
            pdf.text(confidenceLabel, card3X + cardWidth/2 - confidenceLabelWidth/2, phishingY + 18);
            
            // Add a centered, larger donut chart below the cards
            const chartY = phishingY + cardHeight + 10;
            const cardsTotalWidth = cardWidth * 3 + cardSpacing * 2;
            const chartCenterX = margin + cardsTotalWidth / 2; // centered under the three cards
            const chartCenterY = chartY + 28;
            const outerRadius = 25;
            const innerRadius = 14;
            
            // Draw background circle (full circle in light gray)
            pdf.setFillColor(229, 231, 235); // gray-200
            pdf.circle(chartCenterX, chartCenterY, outerRadius, 'F');
            
            // Draw risk score portion as a colored arc
            const riskColor = analysis.phishingAnalysis.risk_level === 'High' ? [239, 68, 68] :
                             analysis.phishingAnalysis.risk_level === 'Medium' ? [0, 255, 255] :
                             analysis.phishingAnalysis.risk_level === 'Low' ? [16, 185, 129] : [107, 114, 128];
            
            // Draw the wedge strictly between inner and outer radii using thin triangles
            const riskAngle = (analysis.phishingAnalysis.risk_score / 100) * 360;
            const startAngle = 90; // Start from top (12 o'clock)
            const steps = Math.max(18, Math.floor(riskAngle / 4));
            pdf.setFillColor(riskColor[0], riskColor[1], riskColor[2]);
            for (let i = 0; i < steps; i++) {
              const a1 = (startAngle + (i * riskAngle) / steps) * Math.PI / 180;
              const a2 = (startAngle + ((i + 1) * riskAngle) / steps) * Math.PI / 180;
              const ox1 = chartCenterX + outerRadius * Math.cos(a1 - Math.PI / 2);
              const oy1 = chartCenterY + outerRadius * Math.sin(a1 - Math.PI / 2);
              const ox2 = chartCenterX + outerRadius * Math.cos(a2 - Math.PI / 2);
              const oy2 = chartCenterY + outerRadius * Math.sin(a2 - Math.PI / 2);
              const ix1 = chartCenterX + innerRadius * Math.cos(a1 - Math.PI / 2);
              const iy1 = chartCenterY + innerRadius * Math.sin(a1 - Math.PI / 2);
              const ix2 = chartCenterX + innerRadius * Math.cos(a2 - Math.PI / 2);
              const iy2 = chartCenterY + innerRadius * Math.sin(a2 - Math.PI / 2);
              // Two triangles forming a thin quad between radii
              pdf.triangle(ox1, oy1, ox2, oy2, ix1, iy1, 'F');
              pdf.triangle(ix1, iy1, ox2, oy2, ix2, iy2, 'F');
            }
            
            // Draw inner circle (donut hole)
            pdf.setFillColor(26, 29, 45); // PDF background color
            pdf.circle(chartCenterX, chartCenterY, innerRadius, 'F');
            
            // Add risk score text in center
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(10);
            pdf.setTextColor(255, 255, 255);
            const scoreText = `${analysis.phishingAnalysis.risk_score}%`;
            const textWidth = pdf.getTextWidth(scoreText);
            pdf.text(scoreText, chartCenterX - textWidth/2, chartCenterY + 2);
            
            // Add "Risk Score" label below
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(6);
            const labelText = 'Risk Score';
            const labelWidth = pdf.getTextWidth(labelText);
            pdf.text(labelText, chartCenterX - labelWidth/2, chartCenterY + 6);
          }
        } catch (error) {
          console.error('Error capturing phishing chart:', error);
          
          // Fallback: Create visual cards
          const cardWidth = 45;
          const cardHeight = 25;
          const cardSpacing = 5;
          const startX = margin;
          
          // Card 1: Risk Level
          pdf.setFillColor(40, 44, 60);
          pdf.rect(startX, phishingY, cardWidth, cardHeight, 'F');
          pdf.setDrawColor(100, 100, 100);
          pdf.rect(startX, phishingY, cardWidth, cardHeight, 'S');
          
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(12);
          const riskLevelColor = analysis.phishingAnalysis.risk_level === 'High' ? [239, 68, 68] :
                                analysis.phishingAnalysis.risk_level === 'Medium' ? [245, 158, 11] :
                                analysis.phishingAnalysis.risk_level === 'Low' ? [16, 185, 129] : [107, 114, 128];
          pdf.setTextColor(riskLevelColor[0], riskLevelColor[1], riskLevelColor[2]);
          const riskLevelText = analysis.phishingAnalysis.risk_level;
          const riskLevelWidth = pdf.getTextWidth(riskLevelText);
          pdf.text(riskLevelText, startX + cardWidth/2 - riskLevelWidth/2, phishingY + 12);
          
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(8);
          pdf.setTextColor(200, 200, 200);
          const riskLevelLabel = 'Risk Level';
          const riskLevelLabelWidth = pdf.getTextWidth(riskLevelLabel);
          pdf.text(riskLevelLabel, startX + cardWidth/2 - riskLevelLabelWidth/2, phishingY + 18);
          
          // Card 2: Risk Score
          const card2X = startX + cardWidth + cardSpacing;
          pdf.setFillColor(40, 44, 60);
          pdf.rect(card2X, phishingY, cardWidth, cardHeight, 'F');
          pdf.setDrawColor(100, 100, 100);
          pdf.rect(card2X, phishingY, cardWidth, cardHeight, 'S');
          
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(12);
          pdf.setTextColor(0, 255, 255);
          const riskScoreText = analysis.phishingAnalysis.risk_score.toString();
          const riskScoreWidth = pdf.getTextWidth(riskScoreText);
          pdf.text(riskScoreText, card2X + cardWidth/2 - riskScoreWidth/2, phishingY + 12);
          
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(8);
          pdf.setTextColor(200, 200, 200);
          const riskScoreLabel = 'Risk Score';
          const riskScoreLabelWidth = pdf.getTextWidth(riskScoreLabel);
          pdf.text(riskScoreLabel, card2X + cardWidth/2 - riskScoreLabelWidth/2, phishingY + 18);
          
          // Card 3: Confidence
          const card3X = card2X + cardWidth + cardSpacing;
          pdf.setFillColor(40, 44, 60);
          pdf.rect(card3X, phishingY, cardWidth, cardHeight, 'F');
          pdf.setDrawColor(100, 100, 100);
          pdf.rect(card3X, phishingY, cardWidth, cardHeight, 'S');
          
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(12);
          pdf.setTextColor(0, 255, 255);
          const confidenceText = `${analysis.phishingAnalysis.confidence.toFixed(0)}%`;
          const confidenceWidth = pdf.getTextWidth(confidenceText);
          pdf.text(confidenceText, card3X + cardWidth/2 - confidenceWidth/2, phishingY + 12);
          
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(8);
          pdf.setTextColor(200, 200, 200);
          const confidenceLabel = 'Confidence';
          const confidenceLabelWidth = pdf.getTextWidth(confidenceLabel);
          pdf.text(confidenceLabel, card3X + cardWidth/2 - confidenceLabelWidth/2, phishingY + 18);
          
          // Add a centered, larger donut chart below the cards
          const chartY = phishingY + cardHeight + 10;
          const cardsTotalWidth = cardWidth * 3 + cardSpacing * 2;
          const chartCenterX = margin + cardsTotalWidth / 2; // centered under the three cards
          const chartCenterY = chartY + 28;
          const outerRadius = 25;
          const innerRadius = 14;
          
          // Draw background circle (full circle in light gray)
          pdf.setFillColor(229, 231, 235); // gray-200
          pdf.circle(chartCenterX, chartCenterY, outerRadius, 'F');
          
          // Draw risk score portion as a colored arc
          const riskColor = analysis.phishingAnalysis.risk_level === 'High' ? [239, 68, 68] :
                           analysis.phishingAnalysis.risk_level === 'Medium' ? [0, 255, 255] :
                           analysis.phishingAnalysis.risk_level === 'Low' ? [16, 185, 129] : [107, 114, 128];
          
          // Draw the wedge strictly between inner and outer radii using thin triangles
          const riskAngle = (analysis.phishingAnalysis.risk_score / 100) * 360;
          const startAngle = 90; // Start from top (12 o'clock)
          const steps = Math.max(18, Math.floor(riskAngle / 4));
          pdf.setFillColor(riskColor[0], riskColor[1], riskColor[2]);
          for (let i = 0; i < steps; i++) {
            const a1 = (startAngle + (i * riskAngle) / steps) * Math.PI / 180;
            const a2 = (startAngle + ((i + 1) * riskAngle) / steps) * Math.PI / 180;
            const ox1 = chartCenterX + outerRadius * Math.cos(a1 - Math.PI / 2);
            const oy1 = chartCenterY + outerRadius * Math.sin(a1 - Math.PI / 2);
            const ox2 = chartCenterX + outerRadius * Math.cos(a2 - Math.PI / 2);
            const oy2 = chartCenterY + outerRadius * Math.sin(a2 - Math.PI / 2);
            const ix1 = chartCenterX + innerRadius * Math.cos(a1 - Math.PI / 2);
            const iy1 = chartCenterY + innerRadius * Math.sin(a1 - Math.PI / 2);
            const ix2 = chartCenterX + innerRadius * Math.cos(a2 - Math.PI / 2);
            const iy2 = chartCenterY + innerRadius * Math.sin(a2 - Math.PI / 2);
            // Two triangles forming a thin quad between radii
            pdf.triangle(ox1, oy1, ox2, oy2, ix1, iy1, 'F');
            pdf.triangle(ix1, iy1, ox2, oy2, ix2, iy2, 'F');
          }
          
          // Draw inner circle (donut hole)
          pdf.setFillColor(26, 29, 45); // PDF background color
          pdf.circle(chartCenterX, chartCenterY, innerRadius, 'F');
          
          // Add risk score text in center
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(10);
          pdf.setTextColor(255, 255, 255);
          const scoreText = `${analysis.phishingAnalysis.risk_score}%`;
          const textWidth = pdf.getTextWidth(scoreText);
          pdf.text(scoreText, chartCenterX - textWidth/2, chartCenterY + 2);
          
          // Add "Risk Score" label below
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(6);
          const labelText = 'Risk Score';
          const labelWidth = pdf.getTextWidth(labelText);
          pdf.text(labelText, chartCenterX - labelWidth/2, chartCenterY + 6);
        }
      }
      
      // System Verdict after the visual design
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(12);
      pdf.setTextColor(255, 255, 255); // Ensure white text for visibility
      pdf.text(`System Verdict: ${analysis.aiReport.deterministicVerdict || 'Unknown'}`, margin, headerTop + 220);

      // Separator - positioned after the visual design
      const separatorY = headerTop + 230; // separator after visual design
      const subsequentSeparatorY = 30; // compact separator for subsequent pages
      const subsequentBodyStartY = subsequentSeparatorY + 10;
      pdf.setDrawColor(255, 255, 255);
      pdf.line(margin, separatorY, pageWidth - margin, separatorY);

      // Add a new page for the AI report content
      pdf.addPage();
      pdf.setFillColor(26, 29, 45);
      pdf.rect(0, 0, pageWidth, pageHeight, 'F');
      
      // Add logo to second page
      try {
        const res2 = await fetch('/s.png');
        if (res2.ok) {
          const blob2 = await res2.blob();
          const dataUrl2 = await new Promise<string>((resolve) => {
            const r = new FileReader();
            r.onload = () => resolve(r.result as string);
            r.readAsDataURL(blob2);
          });
          pdf.addImage(dataUrl2, 'PNG', 170, 10, 30, 15);
        }
      } catch {}

      // Add footer to second page
      const addFooter = () => {
        pdf.setFontSize(8);
        pdf.text('Yespanchi • https://www.yespanchi.tech • 9360784554', margin, pageHeight - 12);
      };
      addFooter();

      // Start AI report content on second page
      const bodyStartY = 30;
      let cursorY = bodyStartY;

      // Add AI Report title
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(14);
      pdf.setTextColor(255, 255, 255);
      pdf.text('AI Security Analysis Report', margin, cursorY);
      cursorY += 10;

      // Add sender domain subtitle
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10);
      pdf.setTextColor(200, 200, 200);
      pdf.text(`Analysis for: ${analysis.sender_domain || 'Unknown Sender'}`, margin, cursorY);
      cursorY += 15;

      // Get AI report content or use fallback
      const aiReportContent = analysis.aiReport.report || 'No AI report available';
      
      // Debug: Log the AI report content
      console.log('AI Report Content:', aiReportContent);
      console.log('AI Report Content Length:', aiReportContent.length);
      
      const plain = aiReportContent
        .replace(/\r/g, '')
        .replace(/\t/g, ' ')
        .replace(/\*\*/g, '')
        .split('\n');

      console.log('Processed lines:', plain);
      console.log('Number of lines:', plain.length);

      // Add some spacing before AI report content
      cursorY += 5;

      // Always add some content to ensure something is displayed
      if (!aiReportContent || aiReportContent.trim() === '' || aiReportContent === 'No AI report available') {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(10);
        pdf.setTextColor(255, 255, 255);
        pdf.text('No detailed AI analysis report available for this email.', margin, cursorY);
        cursorY += 10;
        pdf.text('The email has been analyzed for basic security threats and authentication.', margin, cursorY);
        cursorY += 10;
        pdf.text('Please refer to the summary above for the security assessment results.', margin, cursorY);
        cursorY += 15;
        
        // Add a sample report structure for demonstration
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(12);
        pdf.text('1. Executive Summary', margin, cursorY);
        cursorY += 8;
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(10);
        pdf.text('• Email authentication analysis completed', margin + 6, cursorY);
        cursorY += 6;
        pdf.text('• Security threats identified and assessed', margin + 6, cursorY);
        cursorY += 6;
        pdf.text('• Phishing risk evaluation performed', margin + 6, cursorY);
        cursorY += 10;
        
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(12);
        pdf.text('2. Risk Assessment', margin, cursorY);
        cursorY += 8;
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(10);
        pdf.text('• SPF: ' + (analysis.spf_result || 'Unknown'), margin + 6, cursorY);
        cursorY += 6;
        pdf.text('• DKIM: ' + (analysis.dkim_result || 'Unknown'), margin + 6, cursorY);
        cursorY += 6;
        pdf.text('• DMARC: ' + (analysis.dmarc_result || 'Unknown'), margin + 6, cursorY);
        cursorY += 10;
        
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(12);
        pdf.text('3. Key Security Findings', margin, cursorY);
        cursorY += 8;
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(10);
        pdf.text('• Phishing Risk Level: ' + (analysis.phishingAnalysis?.risk_level || 'Unknown'), margin + 6, cursorY);
        cursorY += 6;
        pdf.text('• Risk Score: ' + (analysis.phishingAnalysis?.risk_score || '0') + '%', margin + 6, cursorY);
        cursorY += 6;
        pdf.text('• Confidence: ' + ((analysis.phishingAnalysis?.confidence || 0) * 100).toFixed(1) + '%', margin + 6, cursorY);
        cursorY += 6;
        pdf.text('• System Verdict: ' + (analysis.aiReport?.deterministicVerdict || 'Unknown'), margin + 6, cursorY);
      }
      
      // Render with simple styling: numbered headings larger/bold; bullets indented
      let contentRendered = false;
      for (const rawLine of plain) {
        const line = rawLine || ' ';
        const isHeading = /^\s*\d+\.\s/.test(line);
        const isBullet = /^\s*\*/.test(line);

        // Skip empty lines
        if (line.trim() === '') {
          cursorY += 3;
          continue;
        }

        // Ensure text color is white for visibility
        pdf.setTextColor(255, 255, 255);
        
        if (isHeading) {
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(12);
        } else {
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(10);
        }

        contentRendered = true;

        const indentX = isBullet ? margin + 6 : margin;
        const availableWidth = pageWidth - indentX - margin;
        const wrapped = pdf.splitTextToSize(line.replace(/^\s*\*\s*/, '• '), availableWidth);
        const lineHeight = isHeading ? 6 : 5; // reduced spacing
        const neededHeight = wrapped.length * lineHeight + (isHeading ? 1 : 0);
        if (cursorY + neededHeight > pageHeight - 18) {
          pdf.addPage();
          pdf.setFillColor(26, 29, 45);
          pdf.rect(0, 0, pageWidth, pageHeight, 'F');
          try {
            const res3 = await fetch('/s.png');
            if (res3.ok) {
              const blob3 = await res3.blob();
              const dataUrl3 = await new Promise<string>((resolve) => {
                const r = new FileReader();
                r.onload = () => resolve(r.result as string);
                r.readAsDataURL(blob3);
              });
              pdf.addImage(dataUrl3, 'PNG', 170, 10, 30, 15);
            }
          } catch {}
          pdf.setTextColor(255, 255, 255);
          // Redraw compact separator and footer for consistency
          pdf.setDrawColor(255, 255, 255);
          pdf.line(margin, subsequentSeparatorY, pageWidth - margin, subsequentSeparatorY);
          addFooter();
          // Restore body font after footer changed size
          pdf.setTextColor(255, 255, 255);
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(10);
          cursorY = subsequentBodyStartY; // start higher on subsequent pages
        }
        pdf.text(wrapped, indentX, cursorY);
        cursorY += wrapped.length * lineHeight + 1;
        if (isHeading) {
          // slight extra spacing after headings
          cursorY += 1;
        }
      }

      // Final fallback - if no content was rendered, add a basic report
      if (!contentRendered && plain.length === 0) {
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(12);
        pdf.setTextColor(255, 255, 255);
        pdf.text('1. Executive Summary', margin, cursorY);
        cursorY += 8;
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(10);
        pdf.text('• Email analysis completed successfully', margin + 6, cursorY);
        cursorY += 6;
        pdf.text('• Security assessment performed', margin + 6, cursorY);
        cursorY += 6;
        pdf.text('• Phishing risk evaluation completed', margin + 6, cursorY);
        cursorY += 10;
        
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(12);
        pdf.text('2. Security Assessment', margin, cursorY);
        cursorY += 8;
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(10);
        pdf.text('• Authentication results available in summary above', margin + 6, cursorY);
        cursorY += 6;
        pdf.text('• Risk level determined: ' + (analysis.phishingAnalysis?.risk_level || 'Unknown'), margin + 6, cursorY);
        cursorY += 6;
        pdf.text('• System verdict: ' + (analysis.aiReport?.deterministicVerdict || 'Unknown'), margin + 6, cursorY);
      }

      pdf.save(`${analysis.filename.replace('.eml', '')}_ai_report.pdf`);
    } catch (e) {
      console.error('Error generating text PDF:', e);
    }
  };

  const downloadReport = (format: 'json' | 'markdown') => {
    let content = '';
    let filename = '';
    let mimeType = '';

    if (format === 'json') {
      content = JSON.stringify(analysis, null, 2);
      filename = `${analysis.filename.replace('.eml', '')}_analysis.json`;
      mimeType = 'application/json';
    } else {
      // Generate markdown report
      content = `# Email Security Analysis Report\n\n`;
      content += `**File:** ${analysis.filename}\n`;
      content += `**Generated:** ${new Date().toLocaleString()}\n\n`;
      
      content += `## Security Status\n`;
      content += `- **SPF:** ${analysis.spf_result}\n`;
      content += `- **DKIM:** ${analysis.dkim_result}\n`;
      content += `- **DMARC:** ${analysis.dmarc_result}\n\n`;
      
      if (analysis.anomalies.length > 0) {
        content += `## Security Issues\n`;
        analysis.anomalies.forEach(anomaly => {
          content += `- ${anomaly}\n`;
        });
        content += `\n`;
      }
      
      content += `## Links\n`;
      analysis.links.forEach((link, index) => {
        content += `${index + 1}. ${link}\n`;
      });
      
      content += `\n## Attachments\n`;
      analysis.attachments.forEach(attachment => {
        content += `- ${attachment.filename}\n`;
      });
      
      filename = `${analysis.filename.replace('.eml', '')}_analysis.md`;
      mimeType = 'text/markdown';
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">

      {/* Security Overview Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary" />
            Security Overview
          </CardTitle>
          <CardDescription>
            Email authentication and security status analysis
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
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

          {/* Anomalies */}
          {analysis.anomalies.length > 0 ? (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                <strong>Security Issues Detected:</strong>
                <ul className="mt-2 list-disc list-inside">
                  {analysis.anomalies.map((anomaly, index) => (
                    <li key={index}>{anomaly}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          ) : (
            <Alert>
              <CheckCircle className="h-4 w-4" />
              <AlertDescription>
                No security issues detected. This email appears to be safe.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Main Analysis Tabs */}
      <Tabs defaultValue="headers" className="w-full">
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="headers">Headers</TabsTrigger>
          <TabsTrigger value="route">Route</TabsTrigger>
          <TabsTrigger value="links">Links</TabsTrigger>
          <TabsTrigger value="attachments">Attachments</TabsTrigger>
          <TabsTrigger value="phishing">Phishing</TabsTrigger>
          <TabsTrigger value="ai-report">AI Report</TabsTrigger>
        </TabsList>

        {/* Headers Tab */}
        <TabsContent value="headers" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Email Headers
              </CardTitle>
              <CardDescription>
                Detailed analysis of email headers and metadata
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {/* Basic Info */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Sender Domain</p>
                    <p className="font-mono">{analysis.sender_domain}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Origin IP</p>
                    <p className="font-mono">{analysis.origin_ip}</p>
                  </div>
                </div>

                <Separator />

                {/* Headers Table */}
                <div>
                  <h4 className="font-medium mb-3">All Headers</h4>
                  <div className="max-h-96 overflow-y-auto border rounded-lg">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="text-left p-2 font-medium">Header</th>
                          <th className="text-left p-2 font-medium">Value</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Object.entries(analysis.headers).map(([key, value]) => (
                          <tr key={key} className="border-t">
                            <td className="p-2 font-mono text-xs bg-muted/30">{key}</td>
                            <td className="p-2 font-mono text-xs break-all">{value}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Investigation Results */}
                {Object.keys(analysis.headerAnalysis.investigation).length > 0 && (
                  <>
                    <Separator />
                    <div>
                      <h4 className="font-medium mb-3">Investigation Results</h4>
                      <Accordion type="single" collapsible>
                        {Object.entries(analysis.headerAnalysis.investigation).map(([key, value]) => (
                          <AccordionItem key={key} value={key}>
                            <AccordionTrigger className="text-sm">{key}</AccordionTrigger>
                            <AccordionContent>
                              <div className="space-y-2">
                                {Object.entries(value).map(([k, v]) => (
                                  <div key={k} className="flex justify-between">
                                    <span className="font-medium">{k}:</span>
                                    {typeof v === 'string' && v.startsWith('http') ? (
                                      <a 
                                        href={v} 
                                        target="_blank" 
                                        rel="noopener noreferrer"
                                        className="text-primary hover:underline flex items-center gap-1"
                                      >
                                        {k} <ExternalLink className="w-3 h-3" />
                                      </a>
                                    ) : (
                                      <span>{String(v)}</span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </AccordionContent>
                          </AccordionItem>
                        ))}
                      </Accordion>
                    </div>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Route Tab */}
        <TabsContent value="route" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="w-5 h-5" />
                Email Route Analysis
              </CardTitle>
              <CardDescription>
                Email routing path and IP geolocation information
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {analysis.route.length > 0 ? (
                  analysis.route.map((hop, index) => (
                    <div key={hop.hop} className="border rounded-lg p-4">
                      <div className="flex items-center gap-3 mb-3">
                        <Badge variant="outline">Hop {hop.hop}</Badge>
                        <div className="font-mono text-sm">{hop.ip}</div>
                      </div>
                      
                      <div className="text-sm text-muted-foreground mb-2">
                        {hop.header}
                      </div>

                      {hop.geolocation.error ? (
                        <div className="flex items-center gap-2 text-amber-600">
                          <AlertCircle className="w-4 h-4" />
                          <span className="text-sm">{hop.geolocation.error}</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-green-600">
                          <MapPin className="w-4 h-4" />
                          <span className="text-sm">
                            {hop.geolocation.city}, {hop.geolocation.country}
                            {hop.geolocation.latitude && hop.geolocation.longitude && (
                              <span className="ml-2 text-muted-foreground">
                                ({hop.geolocation.latitude.toFixed(4)}, {hop.geolocation.longitude.toFixed(4)})
                              </span>
                            )}
                          </span>
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="text-center text-muted-foreground py-8">
                    No route information available
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Links Tab */}
        <TabsContent value="links" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Link className="w-5 h-5" />
                Links Analysis
              </CardTitle>
              <CardDescription>
                URLs found in the email with security analysis
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {analysis.links.length > 0 ? (
                  analysis.links.map((link, index) => {
                    const linkAnalysis = analysis.linkAnalysis[index];
                    return (
                      <div key={index} className="border rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-3">
                          <Badge variant="outline">Link {index + 1}</Badge>
                          <a 
                            href={link} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-primary hover:underline font-mono text-sm break-all"
                          >
                            {link} <ExternalLink className="w-3 h-3 inline" />
                          </a>
                        </div>

                        {linkAnalysis && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* VirusTotal Report */}
                            <div className="space-y-2">
                              <h5 className="font-medium text-sm">VirusTotal</h5>
                              {linkAnalysis.virustotal?.status === 'success' ? (
                                <div className="space-y-1 text-sm">
                                  <div className="flex justify-between">
                                    <span>Malicious:</span>
                                    <Badge variant={linkAnalysis.virustotal.malicious! > 0 ? "destructive" : "default"}>
                                      {linkAnalysis.virustotal.malicious}
                                    </Badge>
                                  </div>
                                  <div className="flex justify-between">
                                    <span>Clean:</span>
                                    <Badge variant="default">{linkAnalysis.virustotal.clean}</Badge>
                                  </div>
                                  <div className="flex justify-between">
                                    <span>Total Scans:</span>
                                    <span>{linkAnalysis.virustotal.total_scans}</span>
                                  </div>
                                  {linkAnalysis.virustotal.permalink && (
                                    <Button 
                                      variant="outline" 
                                      size="sm" 
                                      asChild
                                      className="w-full"
                                    >
                                      <a href={linkAnalysis.virustotal.permalink} target="_blank" rel="noopener noreferrer">
                                        View Report <ExternalLink className="w-3 h-3 ml-1" />
                                      </a>
                                    </Button>
                                  )}
                                </div>
                              ) : (
                                <div className="text-sm text-muted-foreground">
                                  {linkAnalysis.virustotal?.error || 'No report available'}
                                </div>
                              )}
                            </div>

                            {/* URLScan Report */}
                            <div className="space-y-2">
                              <h5 className="font-medium text-sm">URLScan.io</h5>
                              {linkAnalysis.urlscan?.status === 'success' || linkAnalysis.urlscan?.status === 'scanning' ? (
                                <div className="space-y-1 text-sm">
                                  <div className="flex justify-between">
                                    <span>Verdict:</span>
                                    <Badge variant={linkAnalysis.urlscan.malicious ? "destructive" : "default"}>
                                      {linkAnalysis.urlscan.malicious ? 'Malicious' : 'Safe'}
                                    </Badge>
                                  </div>
                                  {linkAnalysis.urlscan.verdict_score !== undefined && (
                                    <div className="flex justify-between">
                                      <span>Score:</span>
                                      <span>{linkAnalysis.urlscan.verdict_score}</span>
                                    </div>
                                  )}
                                  {linkAnalysis.urlscan.permalink && (
                                    <Button 
                                      variant="outline" 
                                      size="sm" 
                                      asChild
                                      className="w-full"
                                    >
                                      <a href={linkAnalysis.urlscan.permalink} target="_blank" rel="noopener noreferrer">
                                        View Report <ExternalLink className="w-3 h-3 ml-1" />
                                      </a>
                                    </Button>
                                  )}
                                  {linkAnalysis.urlscan.screenshot_url && (
                                    <Button 
                                      variant="outline" 
                                      size="sm" 
                                      asChild
                                      className="w-full"
                                    >
                                      <a href={linkAnalysis.urlscan.screenshot_url} target="_blank" rel="noopener noreferrer">
                                        View Screenshot <Eye className="w-3 h-3 ml-1" />
                                      </a>
                                    </Button>
                                  )}
                                </div>
                              ) : (
                                <div className="text-sm text-muted-foreground">
                                  {linkAnalysis.urlscan?.error || 'No report available'}
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Investigation Links */}
                        {linkAnalysis?.investigation && (
                          <div className="mt-3 pt-3 border-t">
                            <h6 className="font-medium text-sm mb-2">Investigation Tools</h6>
                            <div className="flex gap-2">
                              <Button variant="outline" size="sm" asChild>
                                <a href={linkAnalysis.investigation.virustotal} target="_blank" rel="noopener noreferrer">
                                  VirusTotal Search <ExternalLink className="w-3 h-3 ml-1" />
                                </a>
                              </Button>
                              <Button variant="outline" size="sm" asChild>
                                <a href={linkAnalysis.investigation.urlscan} target="_blank" rel="noopener noreferrer">
                                  URLScan Search <ExternalLink className="w-3 h-3 ml-1" />
                                </a>
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="text-center text-muted-foreground py-8">
                    No links found in this email
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Attachments Tab */}
        <TabsContent value="attachments" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Paperclip className="w-5 h-5" />
                Attachments Analysis
              </CardTitle>
              <CardDescription>
                Files attached to the email with hash information
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {analysis.attachments.length > 0 ? (
                  analysis.attachments.map((attachment, index) => (
                    <div key={index} className="border rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <Badge variant="outline">Attachment {index + 1}</Badge>
                        <span className="font-medium">{attachment.filename}</span>
                        {attachment.size && (
                          <Badge variant="secondary">
                            {(attachment.size / 1024).toFixed(1)} KB
                          </Badge>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                        <div>
                          <p className="font-medium text-muted-foreground">MD5</p>
                          <p className="font-mono text-xs break-all">{attachment.md5}</p>
                        </div>
                        <div>
                          <p className="font-medium text-muted-foreground">SHA1</p>
                          <p className="font-mono text-xs break-all">{attachment.sha1}</p>
                        </div>
                        <div>
                          <p className="font-medium text-muted-foreground">SHA256</p>
                          <p className="font-mono text-xs break-all">{attachment.sha256}</p>
                        </div>
                      </div>

                      {/* Investigation Links */}
                      <div className="mt-3 pt-3 border-t">
                        <h6 className="font-medium text-sm mb-2">Investigation Tools</h6>
                        <div className="flex flex-wrap gap-2">
                          <Button variant="outline" size="sm" asChild>
                            <a 
                              href={`https://www.virustotal.com/gui/search/${attachment.filename}`} 
                              target="_blank" 
                              rel="noopener noreferrer"
                            >
                              Search by Name <ExternalLink className="w-3 h-3 ml-1" />
                            </a>
                          </Button>
                          {attachment.md5 !== 'N/A' && (
                            <Button variant="outline" size="sm" asChild>
                              <a 
                                href={`https://www.virustotal.com/gui/search/${attachment.md5}`} 
                                target="_blank" 
                                rel="noopener noreferrer"
                              >
                                Search by MD5 <ExternalLink className="w-3 h-3 ml-1" />
                              </a>
                            </Button>
                          )}
                          {attachment.sha1 !== 'N/A' && (
                            <Button variant="outline" size="sm" asChild>
                              <a 
                                href={`https://www.virustotal.com/gui/search/${attachment.sha1}`} 
                                target="_blank" 
                                rel="noopener noreferrer"
                              >
                                Search by SHA1 <ExternalLink className="w-3 h-3 ml-1" />
                              </a>
                            </Button>
                          )}
                          {attachment.sha256 !== 'N/A' && (
                            <Button variant="outline" size="sm" asChild>
                              <a 
                                href={`https://www.virustotal.com/gui/search/${attachment.sha256}`} 
                                target="_blank" 
                                rel="noopener noreferrer"
                              >
                                Search by SHA256 <ExternalLink className="w-3 h-3 ml-1" />
                              </a>
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center text-muted-foreground py-8">
                    No attachments found in this email
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Phishing Analysis Tab */}
        <TabsContent value="phishing" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                Phishing Detection Analysis
              </CardTitle>
              <CardDescription>
                Comprehensive phishing threat analysis based on keyword detection
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {analysis.phishingAnalysis ? (
                  <>
                    {/* Risk Level Summary */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                      <div className="text-center p-4 rounded-lg border">
                        <div className={`text-2xl font-bold mb-2 ${
                          analysis.phishingAnalysis.risk_level === 'High' ? 'text-red-600' :
                          analysis.phishingAnalysis.risk_level === 'Medium' ? 'text-orange-600' :
                          analysis.phishingAnalysis.risk_level === 'Low' ? 'text-yellow-600' :
                          'text-green-600'
                        }`}>
                          {analysis.phishingAnalysis.risk_level}
                        </div>
                        <p className="text-sm text-muted-foreground">Risk Level</p>
                      </div>
                      <div className="text-center p-4 rounded-lg border">
                        <div className="text-2xl font-bold mb-2 text-primary">
                          {analysis.phishingAnalysis.risk_score}
                        </div>
                        <p className="text-sm text-muted-foreground">Risk Score</p>
                      </div>
                      <div className="text-center p-4 rounded-lg border">
                        <div className="text-2xl font-bold mb-2 text-primary">
                          {analysis.phishingAnalysis.confidence}%
                        </div>
                        <p className="text-sm text-muted-foreground">Confidence</p>
                      </div>
                    </div>

                    {/* Phishing Risk Donut Chart */}
                    <div className="flex justify-center mb-6">
                      <PhishingRiskChart
                        riskLevel={analysis.phishingAnalysis.risk_level}
                        riskScore={analysis.phishingAnalysis.risk_score}
                        confidence={analysis.phishingAnalysis.confidence / 100}
                      />
                    </div>

                    {/* Risk Level Alert */}
                    {analysis.phishingAnalysis.risk_level === 'High' && (
                      <Alert variant="destructive">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription>
                          <strong>🚨 HIGH RISK PHISHING DETECTED</strong>
                          <ul className="mt-2 list-disc list-inside text-sm">
                            <li>Do NOT click any links or download attachments</li>
                            <li>Do NOT provide any personal or financial information</li>
                            <li>Delete this email immediately</li>
                            <li>Report to your IT security team</li>
                            <li>Check your accounts for unauthorized activity</li>
                          </ul>
                        </AlertDescription>
                      </Alert>
                    )}

                    {analysis.phishingAnalysis.risk_level === 'Medium' && (
                      <Alert className="border-orange-500 bg-orange-500/10 dark:bg-orange-500/20">
                        <AlertTriangle className="h-4 w-4 text-orange-500" />
                        <AlertDescription className="text-foreground">
                          <strong className="text-orange-600 dark:text-orange-400">⚠️ MEDIUM RISK PHISHING DETECTED</strong>
                          <ul className="mt-2 list-disc list-inside text-sm text-foreground">
                            <li>Exercise extreme caution</li>
                            <li>Verify sender through official channels before responding</li>
                            <li>Do NOT click suspicious links</li>
                            <li>Contact the organization directly if legitimate</li>
                            <li>Monitor your accounts for unusual activity</li>
                          </ul>
                        </AlertDescription>
                      </Alert>
                    )}

                    {analysis.phishingAnalysis.risk_level === 'Low' && (
                      <Alert className="border-yellow-500 bg-yellow-500/10 dark:bg-yellow-500/20">
                        <AlertTriangle className="h-4 w-4 text-yellow-500" />
                        <AlertDescription className="text-foreground">
                          <strong className="text-yellow-600 dark:text-yellow-400">⚡ LOW RISK PHISHING INDICATORS</strong>
                          <ul className="mt-2 list-disc list-inside text-sm text-foreground">
                            <li>Be cautious but may be legitimate</li>
                            <li>Verify sender authenticity</li>
                            <li>Check for spelling/grammar errors</li>
                            <li>Look for suspicious URLs or attachments</li>
                            <li>When in doubt, contact the sender directly</li>
                          </ul>
                        </AlertDescription>
                      </Alert>
                    )}

                    {analysis.phishingAnalysis.risk_level === 'Very Low' && (
                      <Alert className="border-green-500 bg-green-500/10 dark:bg-green-500/20">
                        <CheckCircle className="h-4 w-4 text-green-500" />
                        <AlertDescription className="text-foreground">
                          <strong className="text-green-600 dark:text-green-400">✅ VERY LOW RISK</strong>
                          <ul className="mt-2 list-disc list-inside text-sm text-foreground">
                            <li>Email appears safe</li>
                            <li>Standard email security practices apply</li>
                            <li>Verify sender if unexpected</li>
                            <li>Report any suspicious activity</li>
                          </ul>
                        </AlertDescription>
                      </Alert>
                    )}

                    {/* Keyword Analysis */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* High Risk Keywords */}
                      <div className="space-y-3">
                        <h4 className="font-semibold text-red-600 dark:text-red-400 flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4" />
                          High-Risk Keywords ({analysis.phishingAnalysis.high_risk_keywords.length})
                        </h4>
                        {analysis.phishingAnalysis.high_risk_keywords.length > 0 ? (
                          <div className="space-y-2">
                            {analysis.phishingAnalysis.high_risk_keywords.map((keyword, index) => (
                              <Badge key={index} variant="destructive" className="text-xs">
                                {keyword}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground">None detected</p>
                        )}
                      </div>

                      {/* Medium Risk Keywords */}
                      <div className="space-y-3">
                        <h4 className="font-semibold text-orange-600 dark:text-orange-400 flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4" />
                          Medium-Risk Keywords ({analysis.phishingAnalysis.medium_risk_keywords.length})
                        </h4>
                        {analysis.phishingAnalysis.medium_risk_keywords.length > 0 ? (
                          <div className="space-y-2">
                            {analysis.phishingAnalysis.medium_risk_keywords.map((keyword, index) => (
                              <Badge key={index} variant="secondary" className="text-xs bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200">
                                {keyword}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground">None detected</p>
                        )}
                      </div>

                      {/* Low Risk Keywords */}
                      <div className="space-y-3">
                        <h4 className="font-semibold text-yellow-600 dark:text-yellow-400 flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4" />
                          Low-Risk Keywords ({analysis.phishingAnalysis.low_risk_keywords.length})
                        </h4>
                        {analysis.phishingAnalysis.low_risk_keywords.length > 0 ? (
                          <div className="space-y-2">
                            {analysis.phishingAnalysis.low_risk_keywords.map((keyword, index) => (
                              <Badge key={index} variant="outline" className="text-xs">
                                {keyword}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground">None detected</p>
                        )}
                      </div>
                    </div>

                    {/* Analysis Details */}
                    <div className="mt-6 p-4 bg-muted/30 rounded-lg">
                      <h4 className="font-semibold mb-3">Analysis Details</h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="font-medium">Detection Method:</span>
                          <p className="text-muted-foreground">Comprehensive keyword analysis with weighted scoring</p>
                        </div>
                        <div>
                          <span className="font-medium">Scoring System:</span>
                          <p className="text-muted-foreground">High-risk (10pts), Medium-risk (5pts), Low-risk (2pts)</p>
                        </div>
                        <div>
                          <span className="font-medium">Total Keywords Found:</span>
                          <p className="text-muted-foreground">
                            {analysis.phishingAnalysis.high_risk_keywords.length + 
                             analysis.phishingAnalysis.medium_risk_keywords.length + 
                             analysis.phishingAnalysis.low_risk_keywords.length} keywords
                          </p>
                        </div>
                        <div>
                          <span className="font-medium">Analysis Confidence:</span>
                          <p className="text-muted-foreground">{analysis.phishingAnalysis.confidence}% confidence</p>
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-center text-muted-foreground py-8">
                    <div className="space-y-2">
                      <AlertTriangle className="w-12 h-12 mx-auto text-muted-foreground/50" />
                      <p>Phishing analysis not available</p>
                      <p className="text-xs">Unable to analyze email content for phishing indicators</p>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* AI Report Tab */}
        <TabsContent value="ai-report" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5" />
                AI-Generated Security Report
              </CardTitle>
              <CardDescription>
                Comprehensive security analysis generated by Ollama AI model
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {analysis.aiReport ? (
                  <>
                    {analysis.aiReport.status === 'success' ? (
                      <div className="space-y-4">
                        {/* Summary Section */}
                        <div className="bg-muted/30 rounded-lg p-4 space-y-3">
                          <h4 className="font-semibold text-sm">Analysis Summary</h4>
                          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
                            <div>
                              <span className="text-muted-foreground">Authentication:</span>
                              <div className="flex items-center gap-1 mt-1">
                                <Badge variant={analysis.spf_result === 'pass' ? 'default' : 'destructive'} className="text-xs">
                                  SPF: {analysis.spf_result}
                                </Badge>
                                <Badge variant={analysis.dkim_result === 'pass' ? 'default' : 'destructive'} className="text-xs">
                                  DKIM: {analysis.dkim_result}
                                </Badge>
                                <Badge variant={analysis.dmarc_result === 'pass' ? 'default' : 'destructive'} className="text-xs">
                                  DMARC: {analysis.dmarc_result}
                                </Badge>
                              </div>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Security Issues:</span>
                              <div className="mt-1">
                                <Badge variant={analysis.anomalies.length > 0 ? 'destructive' : 'default'} className="text-xs">
                                  {analysis.anomalies.length} Issues
                                </Badge>
                              </div>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Phishing Risk:</span>
                              <div className="mt-1">
                                {analysis.phishingAnalysis ? (
                                  <Badge 
                                    variant={
                                      analysis.phishingAnalysis.risk_level === 'High' ? 'destructive' :
                                      analysis.phishingAnalysis.risk_level === 'Medium' ? 'secondary' :
                                      analysis.phishingAnalysis.risk_level === 'Low' ? 'outline' : 'default'
                                    } 
                                    className={`text-xs font-medium ${
                                      analysis.phishingAnalysis.risk_level === 'High' ? 'bg-red-500 text-white' :
                                      analysis.phishingAnalysis.risk_level === 'Medium' ? 'bg-orange-500 text-white' :
                                      analysis.phishingAnalysis.risk_level === 'Low' ? 'bg-yellow-500 text-black' :
                                      'bg-green-500 text-white'
                                    }`}
                                  >
                                    {analysis.phishingAnalysis.risk_level} ({analysis.phishingAnalysis.confidence}%)
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="text-xs">
                                    Not Analyzed
                                  </Badge>
                                )}
                              </div>
                            </div>
                            <div>
                              <span className="text-muted-foreground">System Verdict:</span>
                              <div className="mt-1">
                                <Badge 
                                  variant={
                                    analysis.aiReport.deterministicVerdict === 'Safe' ? 'default' : 
                                    analysis.aiReport.deterministicVerdict === 'Suspicious' ? 'secondary' : 'destructive'
                                  } 
                                  className="text-xs font-medium"
                                >
                                  {analysis.aiReport.deterministicVerdict || 'Unknown'}
                                </Badge>
                              </div>
                            </div>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        
                          {analysis.aiReport.timestamp && (
                            <>
                              <span>•</span>
                              <span>{new Date(analysis.aiReport.timestamp).toLocaleString()}</span>
                            </>
                          )}
                        </div>
                        
                        <div className="prose prose-sm max-w-none">
                          <div 
                            ref={aiReportRef}
                            className="text-sm leading-relaxed p-4 bg-card border border-border rounded-lg relative text-foreground"
                          >
                            {/* IP Address Display - Top Right Corner */}
                            <div className="absolute top-2 right-2 bg-cyber-blue text-primary-foreground px-2 py-1 rounded text-xs font-medium z-10">
                              IP: {analysis.origin_ip}
                            </div>
                            
                            {/* AI Report Content */}
                            {analysis.aiReport.report && analysis.aiReport.report.trim() !== '' ? (
                              <div 
                                className="pr-16 text-foreground"
                                dangerouslySetInnerHTML={{ 
                                  __html: formatAIReport(analysis.aiReport.report) 
                                }}
                              />
                            ) : (
                              <div className="pr-16 text-sm text-muted-foreground">
                                <p>AI report content is not available. Please try analyzing the email again.</p>
                              </div>
                            )}
                            
                            {/* Debug: Show raw report if formatted is empty */}
                            {(!analysis.aiReport.report || analysis.aiReport.report.trim() === '') && (
                              <div className="mt-4 p-4 bg-destructive/10 border border-destructive/20 rounded text-sm text-destructive">
                                <strong>Debug Info:</strong> AI report content is empty or unavailable.
                                <br />
                                Report status: {analysis.aiReport.status}
                                <br />
                                Report length: {analysis.aiReport.report?.length || 0}
                              </div>
                            )}
                            
                            {/* Final Recommendation Section */}
                            <div className="mt-6 p-4 bg-warning/10 border-l-4 border-warning rounded">
                              <h4 className="font-bold text-warning-foreground mb-2">Final Recommendation</h4>
                              <p className="text-sm text-warning-foreground">
                                {analysis.aiReport.deterministicVerdict === 'Safe' 
                                  ? 'This email appears to be safe based on all security checks. You can proceed with confidence.'
                                  : analysis.aiReport.deterministicVerdict === 'Suspicious'
                                  ? 'This email shows suspicious indicators. Exercise caution and verify the sender before taking any action.'
                                  : 'This email has multiple security concerns. Do not interact with links or attachments and report to your IT security team.'
                                }
                              </p>
                            </div>
                          </div>
                        </div>
                        
                        {/* Show deterministic verdict if available and different from AI */}
                        {analysis.aiReport.deterministicVerdict && (
                          <Alert className="border-cyber-blue bg-cyber-blue/10">
                            <Shield className="h-4 w-4 text-cyber-blue" />
                            <AlertDescription>
                              <div className="space-y-2">
                                <div className="font-medium text-foreground">
                                  System Analysis Verdict: <span className="font-bold">{analysis.aiReport.deterministicVerdict}</span>
                                </div>
                                <div className="text-sm text-muted-foreground">
                                  This verdict is based on automated security analysis of authentication results and anomaly detection, providing a consistent assessment independent of AI interpretation.
                                </div>
                              </div>
                            </AlertDescription>
                          </Alert>
                        )}
                        
                        <div className="flex gap-2">
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => {
                              const blob = new Blob([analysis.aiReport!.report!], { type: 'text/plain' });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = `${analysis.filename.replace('.eml', '')}_ai_report.txt`;
                              document.body.appendChild(a);
                              a.click();
                              document.body.removeChild(a);
                              URL.revokeObjectURL(url);
                            }}
                          >
                            <Download className="w-4 h-4 mr-2" />
                            Download TXT
                          </Button>
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={downloadAIReportPDF}
                          >
                            <Download className="w-4 h-4 mr-2" />
                            Download PDF
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Alert variant="destructive">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription>
                          <strong>AI Report Generation Failed:</strong> {analysis.aiReport.error}
                          <div className="mt-2 text-sm">
                            Make sure Ollama is running locally on port 11434 with the {analysis.aiReport.model} model installed.
                          </div>
                        </AlertDescription>
                      </Alert>
                    )}
                  </>
                ) : (
                  <div className="text-center text-muted-foreground py-8">
                    <div className="space-y-2">
                      <Shield className="w-12 h-12 mx-auto text-muted-foreground/50" />
                      <p>AI report not available</p>
                      <p className="text-xs">Make sure Ollama is running and the {import.meta.env.VITE_OLLAMA_MODEL || 'llama2'} model is installed</p>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Download Reports */}
      <Card>
        <CardHeader>
          <CardTitle>Download Reports</CardTitle>
          <CardDescription>
            Export analysis results in different formats
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-3">
            <Button onClick={() => downloadReport('json')} variant="outline">
              <Download className="w-4 h-4 mr-2" />
              Download JSON
            </Button>
            <Button onClick={() => downloadReport('markdown')} variant="outline">
              <Download className="w-4 h-4 mr-2" />
              Download Markdown
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};