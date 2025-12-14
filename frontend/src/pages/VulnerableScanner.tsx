import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Shield, ArrowLeft, AlertTriangle, Search, FileText, Globe, Database, Wifi, Lock, RefreshCw, History, ChevronDown, ChevronRight, Download } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useToast } from "@/components/ui/use-toast";

const VulnerableScanner = () => {
  const [scanTarget, setScanTarget] = useState("");
  const [scanTitle, setScanTitle] = useState("");
  const [scanResults, setScanResults] = useState<any[]>([]);
  const [vulnerabilityCounts, setVulnerabilityCounts] = useState<any>(null);
  const [dbVulnerabilities, setDbVulnerabilities] = useState<any[]>([]);
  const [currentScanTitle, setCurrentScanTitle] = useState<string>("");
  const [aiReport, setAiReport] = useState<string>("");
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [currentScanId, setCurrentScanId] = useState<string | null>(null);
  const [scanMessage, setScanMessage] = useState("");
  const [apiStatus, setApiStatus] = useState<any>(null);
  const [expandedRiskLevels, setExpandedRiskLevels] = useState<Set<string>>(new Set());
  const [scanHistory, setScanHistory] = useState<any[]>([]);
  const { toast } = useToast();
  const [chartType, setChartType] = useState<'line' | 'bar'>("line");
  const chartColor = "#ef4444"; // fixed red accent

  const API_BASE_URL = (import.meta as any)?.env?.VITE_API_BASE_URL || (typeof window !== 'undefined' ? `${window.location.protocol}//${window.location.hostname}:8000` : 'http://localhost:8000');

  const scanTypes = [
    {
      id: "network",
      title: "Network Vulnerability Scan",
      description: "Scan network infrastructure for security vulnerabilities",
      icon: Wifi,
      gradient: "from-red-500 to-orange-600",
      features: ["Port Scanning", "Service Detection", "OS Fingerprinting", "Vulnerability Assessment"]
    },
    {
      id: "web",
      title: "Web Application Scan",
      description: "Analyze web applications for security flaws and vulnerabilities",
      icon: Globe,
      gradient: "from-blue-500 to-cyan-600",
      features: ["SQL Injection", "XSS Detection", "CSRF Analysis", "Authentication Bypass"]
    },
    {
      id: "database",
      title: "Database Security Scan",
      description: "Examine database configurations and security settings",
      icon: Database,
      gradient: "from-green-500 to-emerald-600",
      features: ["Access Control", "Encryption Status", "Backup Security", "User Privileges"]
    },
    {
      id: "system",
      title: "System Vulnerability Scan",
      description: "Comprehensive system-level security assessment",
      icon: Lock,
      gradient: "from-purple-500 to-pink-600",
      features: ["Patch Management", "Configuration Review", "Service Analysis", "File Permissions"]
    }
  ];

  // Check API health on component mount
  useEffect(() => {
    checkApiHealth();
    fetchScanHistory();
  }, []);

  const checkApiHealth = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/health`);
      const status = await response.json();
      setApiStatus(status);
    } catch (error) {
      setApiStatus({ api: "disconnected", database: "unknown", zap: "unknown" });
    }
  };

  // Poll scan status
  useEffect(() => {
    if (currentScanId && isScanning) {
      const interval = setInterval(async () => {
        try {
          const response = await fetch(`${API_BASE_URL}/scan/status/${currentScanId}`);
          const status = await response.json();
          
          setScanProgress(status.progress);
          setScanMessage(status.message);
          
          if (status.status === "completed") {
            setIsScanning(false);
            setScanResults(status.results?.vulnerabilities || []);
            setVulnerabilityCounts(status.results?.counts || {});
            setCurrentScanTitle(status.results?.scan_title || "");
            setAiReport(status.results?.report || "");
            setCurrentScanId(null);
            
            // Fetch detailed vulnerabilities from database
            if (status.results?.scan_title) {
              fetchVulnerabilitiesFromDB(status.results.scan_title);
            }
            
            // Refresh scan history after completion
            fetchScanHistory();
            
            toast({
              title: "Scan Completed",
              description: `Found ${status.results?.total || 0} vulnerabilities`,
            });
          } else if (status.status === "error") {
            setIsScanning(false);
            setCurrentScanId(null);
            toast({
              title: "Scan Failed",
              description: status.message,
              variant: "destructive",
            });
          }
        } catch (error) {
          console.error("Error polling scan status:", error);
        }
      }, 2000);
      
      return () => clearInterval(interval);
    }
  }, [currentScanId, isScanning, toast]);

  const handleScan = async (scanType: string) => {
    if (!scanTarget.trim()) {
      toast({
        title: "Error",
        description: "Please enter a target URL",
        variant: "destructive",
      });
      return;
    }
    
    if (!scanTitle.trim()) {
      toast({
        title: "Error",
        description: "Please enter a scan title",
        variant: "destructive",
      });
      return;
    }
    
    try {
      setIsScanning(true);
      setScanProgress(0);
      setScanResults([]);
      setVulnerabilityCounts(null);
      setDbVulnerabilities([]);
      setCurrentScanTitle("");
      setAiReport("");
      setScanMessage("Starting scan...");
      
      const response = await fetch(`${API_BASE_URL}/scan/start`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          target: scanTarget,
          title: scanTitle,
          scan_type: scanType,
        }),
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const result = await response.json();
      setCurrentScanId(result.scan_id);
      
      toast({
        title: "Scan Started",
        description: "Vulnerability scan has been initiated",
      });
    } catch (error) {
      setIsScanning(false);
      toast({
        title: "Scan Failed",
        description: `Failed to start scan: ${error}`,
        variant: "destructive",
      });
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity.toLowerCase()) {
      case 'critical': return 'bg-red-500';
      case 'high': return 'bg-orange-500';
      case 'medium': return 'bg-yellow-500';
      case 'low': return 'bg-blue-500';
      case 'informational': return 'bg-green-500';
      default: return 'bg-gray-500';
    }
  };

  const getSeverityBadgeColor = (severity: string) => {
    switch (severity.toLowerCase()) {
      case 'critical': return 'bg-red-500/20 text-red-400';
      case 'high': return 'bg-orange-500/20 text-orange-400';
      case 'medium': return 'bg-yellow-500/20 text-yellow-400';
      case 'low': return 'bg-blue-500/20 text-blue-400';
      case 'informational': return 'bg-green-500/20 text-green-400';
      default: return 'bg-gray-500/20 text-gray-400';
    }
  };

  const toggleRiskLevel = (riskLevel: string) => {
    const newExpanded = new Set(expandedRiskLevels);
    if (newExpanded.has(riskLevel)) {
      newExpanded.delete(riskLevel);
    } else {
      newExpanded.add(riskLevel);
    }
    setExpandedRiskLevels(newExpanded);
  };

  const fetchVulnerabilitiesFromDB = async (scanTitle: string) => {
    try {
      const response = await fetch(`${API_BASE_URL}/scan/vulnerabilities/${encodeURIComponent(scanTitle)}`);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      setDbVulnerabilities(data);
    } catch (error) {
      console.error("Error fetching vulnerabilities from DB:", error);
    }
  };

  const getVulnerabilitiesByRisk = (riskLevel: string) => {
    // Use database vulnerabilities if available, otherwise fall back to scan results
    const vulnerabilities = dbVulnerabilities.length > 0 ? 
      dbVulnerabilities.filter(vuln => vuln.risk_level?.toLowerCase() === riskLevel.toLowerCase()) :
      scanResults.filter(vuln => vuln.severity?.toLowerCase() === riskLevel.toLowerCase());
    return vulnerabilities;
  };

  const getChartData = () => {
    const counts = vulnerabilityCounts || {};
    const data = [
      { name: 'Critical', count: counts.Critical || 0, color: '#dc2626' },
      { name: 'High', count: counts.High || 0, color: '#ea580c' },
      { name: 'Medium', count: counts.Medium || 0, color: '#ca8a04' },
      { name: 'Low', count: counts.Low || 0, color: '#16a34a' },
      { name: 'Informational', count: counts.Informational || 0, color: '#2563eb' }
    ];
    return data.filter(item => item.count > 0);
  };

  const getTotalVulnerabilities = () => {
    const counts = vulnerabilityCounts || {};
    return (counts.Critical || 0) + (counts.High || 0) + (counts.Medium || 0) + (counts.Low || 0) + (counts.Informational || 0);
  };

  const BarChart = ({ data }: { data: any[] }) => {
    const maxCount = Math.max(...data.map(d => d.count));
    const chartHeight = 200;
    const barWidth = 60;
    const spacing = 20;
    const chartWidth = data.length * (barWidth + spacing) + spacing;

    return (
      <div className="bg-card border rounded-lg p-4">
        <h3 className="text-lg font-semibold mb-4">Vulnerability Distribution</h3>
        <div className="overflow-x-auto">
          <svg width={chartWidth} height={chartHeight + 60} className="mx-auto">
            {/* Y-axis labels */}
            {[0, Math.ceil(maxCount/4), Math.ceil(maxCount/2), Math.ceil(3*maxCount/4), maxCount].map((value, index) => (
              <g key={index}>
                <text x="10" y={chartHeight - (value/maxCount) * (chartHeight-40) + 5} fontSize="12" fill="currentColor" className="text-muted-foreground">
                  {value}
                </text>
                <line x1="30" y1={chartHeight - (value/maxCount) * (chartHeight-40)} x2={chartWidth-10} y2={chartHeight - (value/maxCount) * (chartHeight-40)} stroke="currentColor" strokeOpacity="0.2" />
              </g>
            ))}
            
            {/* Bars */}
            {data.map((item, index) => {
              const barHeight = (item.count / maxCount) * (chartHeight - 40);
              const x = spacing + index * (barWidth + spacing);
              const y = chartHeight - barHeight;
              
              return (
                <g key={item.name}>
                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barHeight}
                    fill={item.color}
                    rx="4"
                  />
                  <text
                    x={x + barWidth/2}
                    y={y - 5}
                    textAnchor="middle"
                    fontSize="12"
                    fill="currentColor"
                    className="font-medium"
                  >
                    {item.count}
                  </text>
                  <text
                    x={x + barWidth/2}
                    y={chartHeight + 20}
                    textAnchor="middle"
                    fontSize="11"
                    fill="currentColor"
                    className="text-muted-foreground"
                  >
                    {item.name}
                  </text>
                </g>
              );
            })}
            
            {/* Y-axis title */}
            <text x="15" y="20" fontSize="12" fill="currentColor" className="text-muted-foreground font-medium">Count</text>
          </svg>
        </div>
      </div>
    );
  };

  const PieChart = ({ data }: { data: any[] }) => {
    const total = getTotalVulnerabilities();
    const radius = 80;
    const centerX = 100;
    const centerY = 100;
    
    let currentAngle = 0;
    const slices = data.map(item => {
      const percentage = (item.count / total) * 100;
      const angle = (item.count / total) * 360;
      const startAngle = currentAngle;
      const endAngle = currentAngle + angle;
      currentAngle += angle;
      
      const startAngleRad = (startAngle * Math.PI) / 180;
      const endAngleRad = (endAngle * Math.PI) / 180;
      
      const x1 = centerX + radius * Math.cos(startAngleRad);
      const y1 = centerY + radius * Math.sin(startAngleRad);
      const x2 = centerX + radius * Math.cos(endAngleRad);
      const y2 = centerY + radius * Math.sin(endAngleRad);
      
      const largeArcFlag = angle > 180 ? 1 : 0;
      
      const pathData = [
        `M ${centerX} ${centerY}`,
        `L ${x1} ${y1}`,
        `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2}`,
        'Z'
      ].join(' ');
      
      return {
        ...item,
        pathData,
        percentage: percentage.toFixed(1)
      };
    });

    return (
      <div className="bg-card border rounded-lg p-4">
        <h3 className="text-lg font-semibold mb-4">Vulnerability Breakdown</h3>
        <div className="flex items-center gap-6">
          <svg width="200" height="200" className="flex-shrink-0">
            {slices.map((slice, index) => (
              <path
                key={slice.name}
                d={slice.pathData}
                fill={slice.color}
                stroke="white"
                strokeWidth="2"
              />
            ))}
          </svg>
          <div className="space-y-2">
            {slices.map((slice) => (
              <div key={slice.name} className="flex items-center gap-2 text-sm">
                <div 
                  className="w-3 h-3 rounded-full" 
                  style={{ backgroundColor: slice.color }}
                ></div>
                <span className="font-medium">{slice.name}:</span>
                <span>{slice.count} ({slice.percentage}%)</span>
              </div>
            ))}
            <div className="pt-2 border-t text-sm font-medium">
              Total: {total} vulnerabilities
            </div>
          </div>
        </div>
      </div>
    );
  };

  const fetchScanHistory = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/scan/history/grouped`, {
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
      console.error("Error fetching scan history:", error);
    }
  };

  const LineChart = ({ data, mode, color }: { data: any[]; mode: 'line' | 'bar'; color: string }) => {
    const [hoverIndex, setHoverIndex] = useState<number | null>(null);
    // Transform raw scan history into daily frequency data: [{ date: YYYY-MM-DD, frequency: number }]
    const dailyFrequencyMap = new Map<string, number>();

    if (Array.isArray(data)) {
      data.forEach((item: any) => {
        // Accept either pre-shaped objects { date, frequency } or raw history with scan_date
        if (item && typeof item.frequency === "number" && typeof item.date === "string") {
          const key = item.date;
          dailyFrequencyMap.set(key, (dailyFrequencyMap.get(key) || 0) + item.frequency);
          return;
        }
        const rawDate: string | undefined = item?.scan_date || item?.date;
        if (!rawDate) return;
        const parsed = new Date(rawDate);
        if (Number.isNaN(parsed.getTime())) return;
        const key = parsed.toISOString().slice(0, 10);
        dailyFrequencyMap.set(key, (dailyFrequencyMap.get(key) || 0) + 1);
      });
    }

    const series = Array.from(dailyFrequencyMap.entries())
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([date, frequency]) => ({ date, frequency }));

    if (!series || series.length === 0) {
      return (
        <div className="bg-card border rounded-lg p-4">
          <h3 className="text-lg font-semibold mb-4">Scan Frequency Over Time</h3>
          <div className="text-center py-8 text-muted-foreground">
            <p>No historical data available yet. Start scanning to see trends.</p>
          </div>
        </div>
      );
    }

    const chartWidth = 600;
    const chartHeight = 200;
    const padding = 40;
    const maxFrequency = Math.max(...series.map(d => d.frequency), 1);
    const avgFrequency = series.reduce((s, d) => s + d.frequency, 0) / series.length;
    
    // Reverse to plot oldest -> newest left to right if needed
    const reversedData = [...series].reverse();
    const denominator = Math.max(reversedData.length - 1, 1);
    
    const points = reversedData.map((item, index) => {
      const x = padding + (index / denominator) * (chartWidth - 2 * padding);
      const y = chartHeight - padding - (item.frequency / maxFrequency) * (chartHeight - 2 * padding);
      return { x, y, ...item };
    });

    const pathData = points.map((point, index) => 
      `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`
    ).join(' ');

    // Area path under the line
    const areaPathData = `${pathData} L ${points[points.length - 1].x} ${chartHeight - padding} L ${points[0].x} ${chartHeight - padding} Z`;

    return (
      <div className="bg-card border rounded-lg p-4">
        <h3 className="text-lg font-semibold mb-4">Scan Frequency Over Time</h3>
        <div className="overflow-x-auto">
          <svg width={chartWidth} height={chartHeight + 60} className="mx-auto">
            <defs>
              <linearGradient id="lineGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity="0.25" />
                <stop offset="100%" stopColor={color} stopOpacity="0" />
              </linearGradient>
            </defs>
            {/* Grid lines */}
            {[0, Math.ceil(maxFrequency/4), Math.ceil(maxFrequency/2), Math.ceil(3*maxFrequency/4), maxFrequency].map((value, index) => (
              <g key={index}>
                <text x="10" y={chartHeight - padding - (value/maxFrequency) * (chartHeight - 2*padding) + 5} fontSize="12" fill="currentColor" className="text-muted-foreground">
                  {value}
                </text>
                <line 
                  x1={padding} 
                  y1={chartHeight - padding - (value/maxFrequency) * (chartHeight - 2*padding)} 
                  x2={chartWidth - padding} 
                  y2={chartHeight - padding - (value/maxFrequency) * (chartHeight - 2*padding)} 
                  stroke="currentColor" 
                  strokeOpacity="0.2" 
                />
              </g>
            ))}
            {/* Vertical grid lines */}
            {points.filter((_, i) => i % Math.max(Math.ceil(points.length / 8), 1) === 0).map((p, i) => (
              <line
                key={`v-${i}`}
                x1={p.x}
                y1={padding}
                x2={p.x}
                y2={chartHeight - padding}
                stroke="currentColor"
                strokeOpacity="0.1"
              />
            ))}
            
            {/* X-axis */}
            <line x1={padding} y1={chartHeight - padding} x2={chartWidth - padding} y2={chartHeight - padding} stroke="currentColor" strokeOpacity="0.3" />
            
            {/* Y-axis */}
            <line x1={padding} y1={padding} x2={padding} y2={chartHeight - padding} stroke="currentColor" strokeOpacity="0.3" />
            
            {/* Average reference line */}
            <line
              x1={padding}
              y1={chartHeight - padding - (avgFrequency / maxFrequency) * (chartHeight - 2 * padding)}
              x2={chartWidth - padding}
              y2={chartHeight - padding - (avgFrequency / maxFrequency) * (chartHeight - 2 * padding)}
              stroke="#94a3b8"
              strokeDasharray="4 4"
              strokeOpacity="0.8"
            />
            <text
              x={chartWidth - padding + 4}
              y={chartHeight - padding - (avgFrequency / maxFrequency) * (chartHeight - 2 * padding) + 4}
              fontSize="10"
              className="text-muted-foreground"
            >
              Avg {avgFrequency.toFixed(1)}
            </text>

            {mode === 'line' ? (
              <>
                {/* Area under line */}
                <path d={areaPathData} fill="url(#lineGradient)" stroke="none" />

                {/* Line */}
                <path d={pathData} fill="none" stroke={color} strokeWidth="2" />

                                 {/* Data points */}
                 {points.map((point, index) => (
                   <g key={index}>
                     <circle
                       cx={point.x}
                       cy={point.y}
                       r={hoverIndex === index ? 5.5 : 4}
                       fill={color}
                       onMouseEnter={() => setHoverIndex(index)}
                       onMouseLeave={() => setHoverIndex(null)}
                     />
                     {hoverIndex === index && (
                       <g>
                                                   <rect
                            x={point.x - 20}
                            y={point.y - 25}
                            width="40"
                            height="20"
                            rx="4"
                            fill="#1f2937"
                            stroke="#374151"
                            opacity="0.95"
                          />
                                                   <text x={point.x} y={point.y - 12} textAnchor="middle" fontSize="11" fill="white" className="font-medium">
                            {point.frequency}
                          </text>
                       </g>
                     )}
                   </g>
                 ))}
              </>
            ) : (
              <>
                {/* Bars */}
                {points.map((point, index) => {
                  const barWidth = Math.min(24, (chartWidth - 2 * padding) / points.length * 0.6);
                  const x = point.x - barWidth / 2;
                  const y = point.y;
                  const height = (chartHeight - padding) - y;
                  return (
                    <g key={`bar-${index}`}>
                                             <rect
                         x={x}
                         y={y}
                         width={barWidth}
                         height={height}
                         rx="4"
                         fill={color}
                         fillOpacity="0.85"
                         onMouseEnter={() => setHoverIndex(index)}
                         onMouseLeave={() => setHoverIndex(null)}
                       />
                       {hoverIndex === index && (
                         <g>
                                                       <rect
                              x={point.x - 20}
                              y={y - 25}
                              width="40"
                              height="20"
                              rx="4"
                              fill="#1f2937"
                              stroke="#374151"
                              opacity="0.95"
                            />
                                                       <text x={point.x} y={y - 12} textAnchor="middle" fontSize="11" fill="white" className="font-medium">
                              {point.frequency}
                            </text>
                         </g>
                       )}
                    </g>
                  );
                })}
              </>
            )}
            
            {/* X-axis labels */}
            {points
              .filter((_, index) => index % Math.max(Math.ceil(points.length / 6), 1) === 0)
              .map((point, index) => {
                const dateStr = String(point.date);
                let dateLabel = dateStr;
                if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
                  const [, month, day] = dateStr.split('-');
                  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                  const monthIndex = parseInt(month) - 1;
                  if (monthIndex >= 0 && monthIndex < 12) {
                    dateLabel = `${monthNames[monthIndex]} ${parseInt(day)}`;
                  }
                }
                return (
                  <text
                    key={index}
                    x={point.x}
                    y={chartHeight - padding + 20}
                    textAnchor="middle"
                    fontSize="10"
                    fill="currentColor"
                    className="text-muted-foreground"
                  >
                    {dateLabel}
                  </text>
                );
              })}
            
            {/* Axis labels */}
            <text x="15" y="20" fontSize="12" fill="currentColor" className="text-muted-foreground font-medium">Frequency</text>
            <text x={chartWidth/2} y={chartHeight + 50} textAnchor="middle" fontSize="12" fill="currentColor" className="text-muted-foreground font-medium">Date</text>

            {/* Legend */}
            <g>
              {/* <rect x={chartWidth - 160} y={padding - 30} width="150" height="22" rx="6" fill="var(--card)" opacity="0.9" /> */}
              <circle cx={chartWidth - 146} cy={padding - 19} r="4" fill={color} />
              <text x={chartWidth - 136} y={padding - 15} fontSize="11" fill={color}>
                {mode === 'line' ? 'Scans per day (line)' : 'Scans per day (bar)'}
              </text>
            </g>
          </svg>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card shadow-card">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center gap-3">
            <div className="flex gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link to="/">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back to Home
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link to="/scan-history">
                  <History className="w-4 h-4 mr-2" />
                  Scan History
                </Link>
              </Button>
            </div>
            <div className="flex items-center gap-3 ml-4">
              <div className="relative">
                <Shield className="w-8 h-8 text-primary" />
                <AlertTriangle className="w-4 h-4 text-red-500 absolute -top-1 -right-1" />
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-red-500 to-orange-500 bg-clip-text text-transparent">
                  Vulnerability Scanner
                </h1>
                <p className="text-sm text-muted-foreground">
                  Comprehensive security vulnerability assessment and analysis
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Scan Configuration */}
          <div className="lg:col-span-1">
            <Card className="bg-gradient-card border-border shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Search className="w-5 h-5" />
                  Scan Configuration
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">Scan Title</label>
                  <Input
                    placeholder="My Vulnerability Scan"
                    value={scanTitle}
                    onChange={(e) => setScanTitle(e.target.value)}
                  />
                </div>
                
                <div>
                  <label className="text-sm font-medium mb-2 block">Target URL/IP</label>
                  <Input
                    placeholder="https://example.com"
                    value={scanTarget}
                    onChange={(e) => setScanTarget(e.target.value)}
                  />
                </div>
                
                {/* API Status */}
                <div className="text-xs space-y-1">
                  <div className="font-medium">System Status:</div>
                  <div className="flex gap-4">
                    <span className={`px-2 py-1 rounded ${apiStatus?.api === "running" ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"}`}>
                      API: {apiStatus?.api || "unknown"}
                    </span>
                    <span className={`px-2 py-1 rounded ${apiStatus?.zap === "connected" ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"}`}>
                      ZAP: {apiStatus?.zap || "unknown"}
                    </span>
                    <span className={`px-2 py-1 rounded ${apiStatus?.database === "connected" ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"}`}>
                      DB: {apiStatus?.database || "unknown"}
                    </span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={checkApiHealth}
                    className="w-full mt-2"
                  >
                    <RefreshCw className="w-3 h-3 mr-1" />
                    Refresh Status
                  </Button>
                </div>
                
                <Tabs defaultValue="network" className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="network">Network</TabsTrigger>
                    <TabsTrigger value="web">Web App</TabsTrigger>
                  </TabsList>
                  <TabsContent value="network" className="space-y-4">
                    <Button 
                      onClick={() => handleScan('network')} 
                      className="w-full bg-gradient-cyber shadow-cyber hover:shadow-glow transition-all"
                      disabled={isScanning || !scanTarget.trim() || !scanTitle.trim()}
                    >
                      {isScanning ? 'Scanning...' : 'Start Network Scan'}
                    </Button>
                  </TabsContent>
                  <TabsContent value="web" className="space-y-4">
                    <Button 
                      onClick={() => handleScan('web')} 
                      className="w-full bg-gradient-cyber shadow-cyber hover:shadow-glow transition-all"
                      disabled={isScanning || !scanTarget.trim() || !scanTitle.trim()}
                    >
                      {isScanning ? 'Scanning...' : 'Start Web App Scan'}
                    </Button>
                  </TabsContent>
                </Tabs>

                {isScanning && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Scan Progress</span>
                      <span>{scanProgress}%</span>
                    </div>
                    <Progress value={scanProgress} className="w-full" />
                    <div className="text-xs text-muted-foreground">
                      {scanMessage}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Scan Types */}
            <div className="mt-6 space-y-4">
              <h3 className="text-lg font-semibold">Available Scan Types</h3>
              {scanTypes.map((type) => (
                <Card key={type.id} className="group hover:shadow-glow transition-all duration-300">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${type.gradient} p-2 group-hover:scale-110 transition-transform duration-300`}>
                        <type.icon className="w-6 h-6 text-white" />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium text-sm">{type.title}</h4>
                        <p className="text-xs text-muted-foreground mt-1">{type.description}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* Results Panel */}
          <div className="lg:col-span-2">
            <Card className="bg-gradient-card border-border shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  Scan Results
                  {scanResults.length > 0 && (
                    <Badge variant="destructive" className="ml-2">
                      {scanResults.length} Issues Found
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="vulnerabilities" className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="vulnerabilities">Vulnerabilities</TabsTrigger>
                    <TabsTrigger value="ai-report">AI Report</TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="vulnerabilities" className="space-y-4 mt-4">
                {/* Line Chart - Always visible */}
                <div className="mb-8">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-sm text-muted-foreground">Scan Frequency Over Time</div>
                    <div className="flex gap-2 items-center">
                      <div className="flex gap-1">
                        <button
                          className={`px-2 py-1 text-xs rounded border ${chartType === 'line' ? 'bg-primary text-white border-primary' : 'border-border'}`}
                          onClick={() => setChartType('line')}
                        >
                          Line
                        </button>
                        <button
                          className={`px-2 py-1 text-xs rounded border ${chartType === 'bar' ? 'bg-primary text-white border-primary' : 'border-border'}`}
                          onClick={() => setChartType('bar')}
                        >
                          Bar
                        </button>
                      </div>
                    </div>
                  </div>
                  <LineChart data={scanHistory} mode={chartType} color={chartColor} />
                </div>

                {scanResults.length === 0 && !isScanning && (
                  <div className="text-center py-12 text-muted-foreground">
                    <AlertTriangle className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No scan results yet. Configure and start a scan to see vulnerabilities.</p>
                  </div>
                )}

                {/* Charts Section */}
                {vulnerabilityCounts && getTotalVulnerabilities() > 0 && (
                  <div className="space-y-6 mb-8">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <BarChart data={getChartData()} />
                      <PieChart data={getChartData()} />
                    </div>
                  </div>
                )}

                {vulnerabilityCounts && (
                  <div className="space-y-4">
                    {/* Vulnerability Count Summary */}
                    <div className="grid grid-cols-5 gap-4 mb-6">
                      {['Critical', 'High', 'Medium', 'Low', 'Informational'].map((severity) => {
                        const count = vulnerabilityCounts[severity] || 0;
                        return (
                          <div key={severity} className="text-center">
                            <div className={`w-12 h-12 rounded-full ${getSeverityColor(severity)} mx-auto mb-2 flex items-center justify-center text-white text-sm font-bold cursor-pointer hover:scale-110 transition-transform`}
                                 onClick={() => count > 0 && toggleRiskLevel(severity)}>
                              {count}
                            </div>
                            <div className="text-xs text-muted-foreground">{severity}</div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Expandable Risk Level Details */}
                    <div className="space-y-3">
                      {['Critical', 'High', 'Medium', 'Low', 'Informational'].map((riskLevel) => {
                        const vulnerabilities = getVulnerabilitiesByRisk(riskLevel);
                        const count = vulnerabilities.length;
                        const isExpanded = expandedRiskLevels.has(riskLevel);
                        
                        if (count === 0) return null;
                        
                        return (
                          <Card key={riskLevel} className="border-l-4" style={{borderLeftColor: getSeverityColor(riskLevel).replace('bg-', '#')}}>
                            <Collapsible>
                              <CollapsibleTrigger asChild>
                                <CardHeader className="cursor-pointer hover:bg-secondary/50 transition-colors" onClick={() => toggleRiskLevel(riskLevel)}>
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                      <Badge className={getSeverityBadgeColor(riskLevel)}>
                                        {riskLevel}
                                      </Badge>
                                      <span className="font-medium">{count} vulnerabilities found</span>
                                    </div>
                                    {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                                  </div>
                                </CardHeader>
                              </CollapsibleTrigger>
                              <CollapsibleContent>
                                {isExpanded && (
                                  <CardContent className="pt-0">
                                    <div className="space-y-4">
                                      {vulnerabilities.map((vuln, index) => {
                                        // Handle both database format and scan result format
                                        const isDbFormat = 'risk_level' in vuln;
                                        const vulnerability = {
                                          id: vuln.id || index,
                                          title: isDbFormat ? vuln.vulnerability : vuln.title,
                                          confidence: vuln.confidence || "Not specified",
                                          location: vuln.url || vuln.location,
                                          description: vuln.description || "No description available",
                                          cvss: vuln.cvss || 0.0,
                                          source: vuln.source || "Unknown",
                                          cwe_id: vuln.cwe_id || "N/A",
                                          recommendation: vuln.recommendation || "No recommendation available"
                                        };
                                        
                                        return (
                                          <div key={vulnerability.id} className="border rounded-lg p-4 bg-secondary/20">
                                            <div className="flex items-start justify-between mb-3">
                                              <h4 className="font-medium text-sm">{vulnerability.title}</h4>
                                              <Badge variant="outline" className="text-xs">CVSS: {vulnerability.cvss}</Badge>
                                            </div>
                                            
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                                              <div>
                                                <strong className="text-muted-foreground">Source:</strong>
                                                <p className="mt-1">{vulnerability.source}</p>
                                              </div>
                                              <div>
                                                <strong className="text-muted-foreground">Confidence:</strong>
                                                <p className="mt-1">{vulnerability.confidence}</p>
                                              </div>
                                              <div>
                                                <strong className="text-muted-foreground">Location:</strong>
                                                <p className="mt-1 break-all">{vulnerability.location}</p>
                                              </div>
                                              <div>
                                                <strong className="text-muted-foreground">CWE ID:</strong>
                                                <p className="mt-1">{vulnerability.cwe_id}</p>
                                              </div>
                                            </div>
                                            
                                            <div className="mt-3 space-y-2">
                                              <div>
                                                <strong className="text-muted-foreground text-xs">Description:</strong>
                                                <p className="text-xs mt-1">{vulnerability.description}</p>
                                              </div>
                                              <div className="bg-blue-50 dark:bg-blue-950 p-2 rounded">
                                                <strong className="text-muted-foreground text-xs">Recommendation:</strong>
                                                <p className="text-xs mt-1">{vulnerability.recommendation}</p>
                                              </div>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </CardContent>
                                )}
                              </CollapsibleContent>
                            </Collapsible>
                          </Card>
                        );
                      })}
                    </div>
                  </div>
                )}
                  </TabsContent>
                  
                  <TabsContent value="ai-report" className="space-y-4 mt-4">
                    {aiReport ? (
                      <div className="space-y-4">
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <span>Generated by: Ollama (llama3:8b)</span>
                          <span>•</span>
                          <span>{new Date().toLocaleString()}</span>
                        </div>
                        
                        <div className="bg-card border rounded-lg p-6">
                          <div className="prose prose-sm max-w-none">
                            <div className="whitespace-pre-wrap text-sm leading-relaxed">
                              {aiReport.split('\n').map((line, index) => {
                                // Remove asterisk symbols
                                const cleanLine = line.replace(/\*/g, '').trim();
                                if (!cleanLine) {
                                  return <div key={index} className="mb-1"></div>;
                                }
                                
                                // Check if line is a heading or important section - expanded patterns
                                if (cleanLine.match(/^(Executive Summary|Key Findings|Detailed Findings|Risk Distribution|Business Impact|Action Plan|Conclusion|Recommendations?|Summary|Overview|Analysis|Assessment|Findings|Threats|Risks|Security Status|Vulnerability Analysis|Threat Assessment|Mitigation|Remediation|Next Steps|Priorities|Impact Analysis|Risk Assessment|Security Recommendations):/i) ||
                                    cleanLine.match(/^[1-9]\d*\./)) {
                                  return (
                                    <div key={index} className="font-bold text-base mb-2 mt-4 text-primary">
                                      {cleanLine}
                                    </div>
                                  );
                                }
                                // Check for bullet points or important indicators - expanded keywords
                                if (cleanLine.match(/^[-•]\s/) || 
                                    ['CRITICAL', 'HIGH RISK', 'VULNERABILITY', 'RECOMMENDATION', 'IMMEDIATE ACTION', 'PRIORITY', 
                                     'URGENT', 'SEVERE', 'EXPLOIT', 'PATCH', 'UPDATE', 'FIX', 'SECURE', 'MONITOR', 'REVIEW', 'IMPLEMENT'].some(keyword => cleanLine.includes(keyword))) {
                                  return (
                                    <div key={index} className="font-semibold mb-1">
                                      {cleanLine}
                                    </div>
                                  );
                                }
                                // Regular text
                                return (
                                  <div key={index} className="mb-1">
                                    {cleanLine}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                        
                        <div className="flex gap-2">
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => {
                              const blob = new Blob([aiReport], { type: 'text/plain' });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = `${currentScanTitle || 'vulnerability_scan'}_ai_report.txt`;
                              document.body.appendChild(a);
                              a.click();
                              document.body.removeChild(a);
                              URL.revokeObjectURL(url);
                            }}
                          >
                            <FileText className="w-4 h-4 mr-2" />
                            Download TXT
                          </Button>
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={async () => {
                              try {
                                const response = await fetch(`${API_BASE_URL}/scan/ai-report-pdf`, {
                                  method: "POST",
                                  headers: {
                                    "Content-Type": "application/json",
                                  },
                                  body: JSON.stringify({
                                    report: aiReport,
                                    title: currentScanTitle || 'Vulnerability Scan',
                                    scan_date: new Date().toISOString()
                                  }),
                                });

                                if (!response.ok) {
                                  throw new Error(`HTTP error! status: ${response.status}`);
                                }

                                const blob = await response.blob();
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement('a');
                                a.href = url;
                                a.download = `${currentScanTitle || 'vulnerability_scan'}_ai_report.pdf`;
                                document.body.appendChild(a);
                                a.click();
                                document.body.removeChild(a);
                                URL.revokeObjectURL(url);

                                toast({
                                  title: "Success",
                                  description: "AI report PDF downloaded successfully",
                                });
                              } catch (error) {
                                console.error("Error downloading AI report PDF:", error);
                                toast({
                                  title: "Error",
                                  description: "Failed to download AI report PDF",
                                  variant: "destructive",
                                });
                              }
                            }}
                          >
                            <Download className="w-4 h-4 mr-2" />
                            Download PDF
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center text-muted-foreground py-12">
                        <div className="space-y-2">
                          <Shield className="w-12 h-12 mx-auto text-muted-foreground/50" />
                          <p>AI report not available</p>
                          <p className="text-xs">Complete a vulnerability scan to generate an AI-powered security analysis report</p>
                        </div>
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
};

export default VulnerableScanner;
