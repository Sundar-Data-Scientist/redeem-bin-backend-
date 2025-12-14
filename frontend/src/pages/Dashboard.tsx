import React, { useState, useEffect } from 'react';
import { Link, useLocation, Outlet } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Plus, 
  History, 
  Settings,
  LogOut,
  Shield,
  Activity,
  TrendingUp,
  Globe,
  Users,
  BarChart3,
  MapPin,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Mail,
  Mic,
  Search,
  ArrowLeft,
  Lock
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell, PieChart, Pie } from 'recharts';
import LiveThreatMap from '@/components/LiveThreatMap';
import SteganographyTools from '@/components/SteganographyTools';
import HashChecker from '@/pages/HashChecker';
import MetaExtractor from '@/pages/MetaExtractor';

const Dashboard = () => {
  const location = useLocation();
  const { logout, token, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [vulnerabilityTrends, setVulnerabilityTrends] = useState<any[]>([]);
  const [topSenderDomains, setTopSenderDomains] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTool, setSelectedTool] = useState<string | null>(null);

  const API_BASE_URL = (import.meta as any)?.env?.VITE_API_BASE_URL || (typeof window !== 'undefined' ? `${window.location.protocol}//${window.location.hostname}:8000` : 'http://localhost:8000');

  const navigationItems = [
    { id: 'dashboard', label: 'DASHBOARD', icon: LayoutDashboard, path: '/' },
    { id: 'new-case', label: 'NEW CASE', icon: Plus, path: '/new-case' },
    { id: 'history', label: 'HISTORY', icon: History, path: '/history' },
    { id: 'tools', label: 'TOOLS', icon: Settings, path: '/tools' },
    { id: 'accounts', label: 'ACCOUNTS', icon: Users, path: '/accounts' },
  ];

  const handleLogout = () => {
    logout();
  };

  const fetchDashboardStats = async () => {
    if (!isAuthenticated || !token) return;
    
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/api/dashboard/stats`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        // Try to surface backend error detail if present
        let detailMsg = `HTTP error! status: ${response.status}`;
        try {
          const txt = await response.text();
          const maybeJson = JSON.parse(txt);
          if (maybeJson && typeof maybeJson === 'object' && maybeJson.detail) {
            detailMsg = maybeJson.detail;
          }
        } catch {}
        throw new Error(detailMsg);
      }

      const data = await response.json();
      setDashboardData(data);
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
      toast({
        title: "Error",
        description: (error as Error)?.message || "Failed to load dashboard statistics",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchVulnerabilityTrends = async () => {
    if (!isAuthenticated || !token) return;
    
    try {
      const response = await fetch(`${API_BASE_URL}/api/dashboard/vulnerability-trends`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      setVulnerabilityTrends(data.vulnerability_trends || []);
    } catch (error) {
      console.error('Error fetching vulnerability trends:', error);
      // Don't show toast for trends error as it's not critical
    }
  };

  const fetchTopSenderDomains = async () => {
    if (!isAuthenticated || !token) return;
    
    try {
      const response = await fetch(`${API_BASE_URL}/api/dashboard/top-sender-domains`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      setTopSenderDomains(data.top_sender_domains || []);
    } catch (error) {
      console.error('Error fetching top sender domains:', error);
      // Don't show toast for domains error as it's not critical
    }
  };

  useEffect(() => {
    if (isAuthenticated && token) {
      fetchDashboardStats();
      fetchVulnerabilityTrends();
      fetchTopSenderDomains();
    }
  }, [isAuthenticated, token]);

  const renderDashboardContent = () => {
    if (loading) {
      return (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyber-teal mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading dashboard statistics...</p>
        </div>
      );
    }

    if (!dashboardData) {
      return (
        <div className="text-center py-12">
          <AlertTriangle className="w-16 h-16 mx-auto mb-4 text-muted-foreground opacity-50" />
          <h3 className="text-lg font-semibold mb-2">No Data Available</h3>
          <p className="text-muted-foreground mb-4">
            Start analyzing emails, running scans, or processing voice files to see dashboard statistics.
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        {/* Top Row - Four Widgets */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Total Scans */}
          <Card className="bg-gradient-card border-border shadow-card hover:shadow-glow transition-all duration-300">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-semibold">Total Vulnerability Scans</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-2xl font-bold text-foreground">{dashboardData.scan_summary?.total_scans || 0}</div>
                  <div className="text-sm text-cyber-teal">Vulnerability Scans</div>
                </div>
                <div className="flex space-x-2">
                  <div className="w-12 h-12 rounded-full bg-cyber-teal/20 flex items-center justify-center">
                    <Shield className="w-6 h-6 text-cyber-teal" />
                  </div>
                  <div className="w-12 h-12 rounded-full bg-cyber-blue/20 flex items-center justify-center">
                    <Activity className="w-6 h-6 text-cyber-blue" />
                  </div>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Total Vulnerabilities</span>
                <span className="text-cyber-teal font-medium">{dashboardData.scan_summary?.total_vulnerabilities || 0}</span>
              </div>
            </CardContent>
          </Card>

          {/* Email Analysis */}
          <Card className="bg-gradient-card border-border shadow-card hover:shadow-glow transition-all duration-300">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-semibold">Total Email Analysis</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-2xl font-bold text-foreground">{dashboardData.email_analysis?.total_emails || 0}</div>
                  <div className="text-sm text-cyber-teal">Emails Analyzed</div>
                </div>
                <div className="flex space-x-2">
                  <div className="w-12 h-12 rounded-full bg-cyber-blue/20 flex items-center justify-center">
                    <Mail className="w-6 h-6 text-cyber-blue" />
                  </div>
                  <div className="w-12 h-12 rounded-full bg-destructive/20 flex items-center justify-center">
                    <AlertTriangle className="w-6 h-6 text-destructive" />
                  </div>
                </div>
              </div>
                             <div className="mt-4 flex items-center justify-between text-sm">
                 <span className="text-muted-foreground">Suspicious Rate</span>
                 <div className="flex items-center gap-2">
                   <div className="relative w-16 h-8">
                     <svg className="w-full h-full" viewBox="0 0 64 32">
                       {/* Gauge Background */}
                       <path 
                         d="M8 24 A16 16 0 0 1 56 24" 
                         stroke="#374151" 
                         strokeWidth="4" 
                         fill="none"
                       />
                       {/* Gauge Fill */}
                       <path 
                         d="M8 24 A16 16 0 0 1 56 24" 
                         stroke="#00BFFF" 
                         strokeWidth="4" 
                         fill="none"
                         strokeDasharray={`${(dashboardData.email_analysis?.suspicious_rate || 0) * 0.75} 100`}
                         strokeLinecap="round"
                       />
                       {/* Gauge Needle */}
                       <line 
                         x1="32" 
                         y1="24" 
                         x2="32" 
                         y2="8" 
                         stroke="#00E5FF" 
                         strokeWidth="2"
                         transform={`rotate(${(dashboardData.email_analysis?.suspicious_rate || 0) * 1.5 - 90} 32 24)`}
                       />
                       {/* Center Point */}
                       <circle cx="32" cy="24" r="2" fill="#00E5FF" />
                     </svg>
                   </div>
                   <span className="text-cyber-blue font-medium text-xs">{dashboardData.email_analysis?.suspicious_rate || 0}%</span>
                 </div>
               </div>
            </CardContent>
          </Card>

          {/* Voice Analysis */}
          <Card className="bg-gradient-card border-border shadow-card hover:shadow-glow transition-all duration-300">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-semibold">Total Voice Analysis</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-2xl font-bold text-foreground">{dashboardData.voice_analysis?.total_analyses || 0}</div>
                  <div className="text-sm text-cyber-teal">Voice Files Analyzed</div>
                </div>
                <div className="flex space-x-2">
                  <div className="w-12 h-12 rounded-full bg-cyber-blue/20 flex items-center justify-center">
                    <Mic className="w-6 h-6 text-cyber-blue" />
                  </div>
                  <div className="w-12 h-12 rounded-full bg-destructive/20 flex items-center justify-center">
                    <XCircle className="w-6 h-6 text-destructive" />
                  </div>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between text-sm">
                <span className="text-muted-foreground">High Risk</span>
                <span className="text-destructive font-medium">{dashboardData.voice_analysis?.high_risk || 0}</span>
              </div>
            </CardContent>
          </Card>

          {/* Active Cases */}
          <Card className="bg-gradient-card border-border shadow-card hover:shadow-glow transition-all duration-300">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-semibold">Security Issues</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-2xl font-bold text-foreground">
                    {(dashboardData.scan_summary?.critical_vulns || 0) + (dashboardData.scan_summary?.high_vulns || 0)}
                  </div>
                  <div className="text-sm text-destructive">Critical & High</div>
                </div>
                <div className="flex space-x-2">
                  <div className="w-12 h-12 rounded-full bg-cyber-blue/20 flex items-center justify-center">
                    <BarChart3 className="w-6 h-6 text-cyber-blue" />
                  </div>
                  <div className="w-12 h-12 rounded-full bg-destructive/20 flex items-center justify-center">
                    <AlertTriangle className="w-6 h-6 text-destructive" />
                  </div>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Medium Risk</span>
                <span className="text-cyber-blue font-medium">{dashboardData.scan_summary?.medium_vulns || 0}</span>
              </div>
            </CardContent>
          </Card>
                </div>

        {/* Middle Row - Three Widgets */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                     {/* Email Threat Analysis */}
           <Card className="bg-gradient-card border-border shadow-card hover:shadow-glow transition-all duration-300">
                                 <CardHeader>
                      <CardTitle className="text-lg font-semibold">Top Suspicious Sender Domains</CardTitle>
                    </CardHeader>
             <CardContent>
               <div className="h-48">
                 {topSenderDomains.length > 0 ? (
                   <ResponsiveContainer width="100%" height="120%">
                     <BarChart
                       data={topSenderDomains}
                       margin={{ top: 5, right: 5, left: 5, bottom: 5 }}
                     >
                       <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                       <XAxis 
                         dataKey="domain" 
                         tick={{ fontSize: 10, fill: '#9ca3af' }}
                         axisLine={{ stroke: '#374151' }}
                         angle={-45}
                         textAnchor="end"
                         height={60}
                       />
                       <YAxis 
                         tick={{ fontSize: 10, fill: '#9ca3af' }}
                         axisLine={{ stroke: '#374151' }}
                       />
                                           <Tooltip 
                      contentStyle={{ 
                        backgroundColor: '#1f2937', 
                        border: '1px solid #374151',
                        borderRadius: '8px',
                        color: '#f9fafb'
                      }}
                      formatter={(value: any, name: any) => [
                        `${value} suspicious emails`,
                        'Suspicious Emails'
                      ]}
                    />
                    <Bar 
                      dataKey="suspicious_count" 
                      fill="#ef4444"
                      fillOpacity={1.0}
                      name="Suspicious Emails"
                    >
                      {topSenderDomains.map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill="url(#cyanTealGradient)"
                        />
                      ))}
                    </Bar>
                    <defs>
                      <linearGradient id="cyanTealGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#00E5FF" stopOpacity="0.5" />
                        <stop offset="50%" stopColor="#00D4FF" stopOpacity="0.5" />
                        <stop offset="100%" stopColor="#00BFFF" stopOpacity="0.5" />
                      </linearGradient>
                    </defs>
                     </BarChart>
                   </ResponsiveContainer>
                 ) : (
                   <div className="h-full bg-muted/20 rounded-lg flex items-center justify-center">
                     <div className="text-center">
                       <Mail className="w-12 h-12 mx-auto text-cyber-teal mb-2" />
                       <p className="text-sm text-muted-foreground">No sender domain data</p>
                     </div>
                   </div>
                 )}
               </div>
             </CardContent>
           </Card>

          {/* Web Vulnerability Checks */}
          <Card className="bg-gradient-card border-border shadow-card hover:shadow-glow transition-all duration-300 group">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg font-semibold text-cyber-blue group-hover:text-cyber-teal transition-colors duration-300">
                  Web Vulnerability Checks
                </CardTitle>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-cyber-blue rounded-full animate-pulse"></div>
                  <span className="text-xs text-muted-foreground">Trending</span>
                </div>
              </div>
            </CardHeader>
            <CardContent>
            <div className="h-48 relative">
                {vulnerabilityTrends.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={vulnerabilityTrends}
                      margin={{ top: 10, right: 10, left: 10, bottom: 10 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#374151" opacity={0.2} />
                      <XAxis 
                        dataKey="date" 
                        tick={{ fontSize: 11, fill: '#9ca3af', fontWeight: '500' }}
                        axisLine={{ stroke: '#374151', strokeWidth: 2 }}
                        tickFormatter={(value) => {
                          const date = new Date(value);
                          return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                        }}
                      />
                      <YAxis 
                        tick={{ fontSize: 11, fill: '#9ca3af', fontWeight: '500' }}
                        axisLine={{ stroke: '#374151', strokeWidth: 2 }}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: '#1f2937', 
                          border: '1px solid #374151',
                          borderRadius: '12px',
                          color: '#f9fafb',
                          boxShadow: '0 10px 25px rgba(0, 0, 0, 0.3)',
                          backdropFilter: 'blur(10px)'
                        }}
                        labelStyle={{ color: '#9ca3af' }}
                        labelFormatter={(value) => {
                          const date = new Date(value);
                          return date.toLocaleDateString('en-US', { 
                            year: 'numeric', 
                            month: 'long', 
                            day: 'numeric' 
                          });
                        }}
                      />
                      <Area 
                        type="monotone" 
                        dataKey="Critical" 
                        stackId="1" 
                        stroke="#ef4444" 
                        fill="url(#criticalGradient)"
                        strokeWidth={2}
                      />
                      <Area 
                        type="monotone" 
                        dataKey="High" 
                        stackId="1" 
                        stroke="#f97316" 
                        fill="url(#highGradient)"
                        strokeWidth={2}
                      />
                      <Area 
                        type="monotone" 
                        dataKey="Medium" 
                        stackId="1" 
                        stroke="#eab308" 
                        fill="url(#mediumGradient)"
                        strokeWidth={2}
                      />
                      <Area 
                        type="monotone" 
                        dataKey="Low" 
                        stackId="1" 
                        stroke="#22c55e" 
                        fill="url(#lowGradient)"
                        strokeWidth={2}
                      />
                      <Area 
                        type="monotone" 
                        dataKey="Info" 
                        stackId="1" 
                        stroke="#3b82f6" 
                        fill="url(#infoGradient)"
                        strokeWidth={2}
                      />
                      <defs>
                        <linearGradient id="criticalGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#ef4444" stopOpacity="0.8" />
                          <stop offset="100%" stopColor="#ef4444" stopOpacity="0.2" />
                        </linearGradient>
                        <linearGradient id="highGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#f97316" stopOpacity="0.8" />
                          <stop offset="100%" stopColor="#f97316" stopOpacity="0.2" />
                        </linearGradient>
                        <linearGradient id="mediumGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#eab308" stopOpacity="0.8" />
                          <stop offset="100%" stopColor="#eab308" stopOpacity="0.2" />
                        </linearGradient>
                        <linearGradient id="lowGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#22c55e" stopOpacity="0.8" />
                          <stop offset="100%" stopColor="#22c55e" stopOpacity="0.2" />
                        </linearGradient>
                        <linearGradient id="infoGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.8" />
                          <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.2" />
                        </linearGradient>
                      </defs>
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full bg-gradient-to-br from-muted/10 to-muted/5 rounded-lg flex items-center justify-center border border-border/30">
                    <div className="text-center">
                      <div className="w-16 h-16 bg-cyber-blue/10 rounded-full flex items-center justify-center mx-auto mb-3">
                        <Shield className="w-8 h-8 text-cyber-blue" />
                      </div>
                      <p className="text-sm text-muted-foreground mb-1">No vulnerability trends data</p>
                      <p className="text-xs text-muted-foreground/70">Run scans to see vulnerability trends</p>
                    </div>
                  </div>
                )}
                
                {/* Animated Background Pattern */}
                <div className="absolute inset-0 opacity-5 pointer-events-none">
                  <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-cyber-blue/20 via-transparent to-cyber-teal/20 animate-pulse"></div>
                </div>
              </div>
            </CardContent>
          </Card>

                     {/* Voice Analysis */}
           <Card className="bg-gradient-card border-border shadow-card hover:shadow-glow transition-all duration-300">
             <CardHeader>
               <CardTitle className="text-lg font-semibold">Voice Analysis Risk Levels</CardTitle>
             </CardHeader>
             <CardContent>
               <div className="h-48 relative">
                 {dashboardData.voice_analysis ? (
                   <ResponsiveContainer width="100%" height="100%">
                     <PieChart>
                       <Pie
                         data={[
                           { name: 'High Risk', value: dashboardData.voice_analysis?.high_risk || 0, color: '#00D3B5' },
                           { name: 'Medium Risk', value: dashboardData.voice_analysis?.medium_risk || 0, color: '#06D7F7' },
                           { name: 'Low Risk', value: dashboardData.voice_analysis?.low_risk || 0, color: '#22c55e' }
                         ]}
                         cx="50%"
                         cy="50%"
                         innerRadius={60}
                         outerRadius={80}
                         paddingAngle={4}
                         dataKey="value"
                         
                       >
                         {[
                           { name: 'High Risk', value: dashboardData.voice_analysis?.high_risk || 0, color: '#00D3B5' },
                           { name: 'Medium Risk', value: dashboardData.voice_analysis?.medium_risk || 0, color: '#06D7F7' },
                           { name: 'Low Risk', value: dashboardData.voice_analysis?.low_risk || 0, color: '#22c55e' }
                         ].map((entry, index) => (
                           <Cell key={`cell-${index}`} fill={entry.color} opacity={0.7} />
                         ))}
                       </Pie>
                       <Tooltip
                         contentStyle={{
                           backgroundColor: '#1f2937',
                           border: '1px solid #374151',
                           borderRadius: '8px',
                           color: '#f9fafb'
                         }}
                       />
                     </PieChart>
                   </ResponsiveContainer>
                 ) : (
                   <div className="h-full bg-muted/20 rounded-lg flex items-center justify-center">
                     <div className="text-center">
                       <Mic className="w-12 h-12 mx-auto text-cyber-teal mb-2" />
                       <p className="text-sm text-muted-foreground">No voice analysis data</p>
                     </div>
                   </div>
                 )}
                 
                 {/* Center Text */}
                 <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                   <div className="text-center">
                     <div className="text-lg font-bold text-foreground">
                       {dashboardData.voice_analysis?.total_analyses || 0}
                     </div>
                     <div className="text-xs text-muted-foreground">Total</div>
                   </div>
                 </div>
                 
                                   {/* Legend */}
                  <div className="absolute bottom-0 left-0 right-0 grid grid-cols-3 gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: '#00D3B5' }}></div>
                      <span className="text-muted-foreground">High</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: '#06D7F7' }}></div>
                      <span className="text-muted-foreground">Medium</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-green-500"></div>
                      <span className="text-muted-foreground">Low</span>
                    </div>
                  </div>
               </div>
             </CardContent>
           </Card>
        </div>

        {/* Bottom Row - Recent Activities */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                     {/* Recent Activities */}
           <Card className="bg-gradient-card border-border shadow-card hover:shadow-glow transition-all duration-300">
             <CardHeader className="pb-4">
               <div className="flex items-center justify-between">
                 <CardTitle className="text-lg font-semibold text-cyber-teal">Recent Activities</CardTitle>
                 <div className="flex items-center gap-2">
                   <div className="w-2 h-2 bg-cyber-teal rounded-full animate-pulse"></div>
                   <span className="text-xs text-muted-foreground">Live Updates</span>
                 </div>
               </div>
             </CardHeader>
             <CardContent>
               <div className="space-y-3">
                 {dashboardData.recent_activities && dashboardData.recent_activities.length > 0 ? (
                   dashboardData.recent_activities.slice(0, 5).map((activity: any, index: number) => (
                     <div 
                       key={index} 
                       className="group relative p-3 rounded-lg border border-border/50 hover:border-cyber-teal/30 hover:bg-cyber-teal/5 transition-all duration-300 cursor-pointer"
                       style={{ animationDelay: `${index * 100}ms` }}
                     >
                       {/* Activity Icon with Background */}
                       <div className="flex items-center gap-3">
                         <div className="relative">
                           <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                             activity.type === 'email' ? 'bg-cyber-teal/20' :
                             activity.type === 'scan' ? 'bg-cyber-blue/20' :
                             'bg-cyber-teal/20'
                           } group-hover:scale-110 transition-transform duration-300`}>
                             {activity.type === 'email' && <Mail className="w-5 h-5 text-cyber-teal" />}
                             {activity.type === 'scan' && <Shield className="w-5 h-5 text-cyber-blue" />}
                             {activity.type === 'voice' && <Mic className="w-5 h-5 text-cyber-teal" />}
                           </div>
                           {/* Pulse Ring */}
                           <div className={`absolute inset-0 rounded-full ${
                             activity.status === 'High Risk' || activity.status === 'Suspicious' 
                               ? 'bg-red-500/20 animate-ping' 
                               : 'bg-cyber-teal/20 animate-ping'
                           }`} style={{ animationDelay: `${index * 200}ms` }}></div>
                         </div>
                         
                         {/* Activity Content */}
                         <div className="flex-1 min-w-0">
                           <div className="flex items-center justify-between">
                             <span className="text-sm font-medium text-foreground truncate group-hover:text-cyber-teal transition-colors duration-300">
                               {activity.title}
                             </span>
                             <Badge 
                               variant={activity.status === 'High Risk' || activity.status === 'Suspicious' ? "destructive" : "default"} 
                               className="text-xs font-medium px-2 py-1 group-hover:scale-105 transition-transform duration-300"
                             >
                               {activity.status}
                             </Badge>
                           </div>
                           <div className="flex items-center gap-2 mt-1">
                             <div className="w-1 h-1 bg-muted-foreground rounded-full"></div>
                             <span className="text-xs text-muted-foreground">
                               {new Date().toLocaleTimeString('en-US', { 
                                 hour: '2-digit', 
                                 minute: '2-digit' 
                               })}
                             </span>
                           </div>
                         </div>
                       </div>
                       
                       {/* Hover Effect Line */}
                       <div className="absolute bottom-0 left-0 h-0.5 bg-gradient-to-r from-cyber-teal to-cyber-blue rounded-full w-0 group-hover:w-full transition-all duration-500"></div>
                     </div>
                   ))
                 ) : (
                   <div className="text-center py-8">
                     <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted/20 flex items-center justify-center">
                       <Activity className="w-8 h-8 text-muted-foreground" />
                     </div>
                     <p className="text-sm text-muted-foreground mb-2">No recent activities</p>
                     <p className="text-xs text-muted-foreground/70">Start analyzing to see activity feed</p>
                   </div>
                 )}
                 
                 {/* View All Button */}
                 {dashboardData.recent_activities && dashboardData.recent_activities.length > 0 && (
                   <div className="pt-2 border-t border-border/50">
                     <button className="w-full py-2 text-xs text-cyber-teal hover:text-cyber-blue transition-colors duration-300 font-medium">
                       View All Activities →
                     </button>
                   </div>
                 )}
               </div>
             </CardContent>
           </Card>

                     {/* Live Threat Map */}
           <Card className="bg-gradient-card border-border shadow-card hover:shadow-glow transition-all duration-300">
             <CardHeader>
               <CardTitle className="text-lg font-semibold text-cyber-teal">Live Threat Map</CardTitle>
             </CardHeader>
             <CardContent>
               <LiveThreatMap />
             </CardContent>
           </Card>
                 </div>
       </div>
     );
   };

  const renderToolsContent = () => {

    const tools = [
      {
        id: 'steganography',
        name: 'Steganography Tools',
        description: 'Hide and reveal secret messages in images using advanced steganography techniques',
        icon: Lock,
        color: 'bg-cyber-teal/20 text-cyber-teal border-cyber-teal/30',
        hoverColor: 'hover:bg-cyber-teal/30'
      },
      {
        id: 'hash-checker',
        name: 'Forensic Hash Checker',
        description: 'Compute, verify and manage file hashes and manifests',
        icon: Globe,
        color: 'bg-cyber-blue/20 text-cyber-blue border-cyber-blue/30',
        hoverColor: 'hover:bg-cyber-blue/30'
      },
      {
        id: 'digital-forensics',
        name: 'Meta Data Extractor',
        description: 'Extract metadata, hashes, timeline and geo from files/directories',
        icon: Search,
        color: 'bg-purple-600/20 text-purple-600 border-purple-600/30',
        hoverColor: 'hover:bg-purple-600/30'
      },
      
      {
        id: 'malware',
        name: 'Malware Analysis',
        description: 'Analyze suspicious files, detect malware signatures, and perform behavioral analysis',
        icon: Shield,
        color: 'bg-red-600/20 text-red-600 border-red-600/30',
        hoverColor: 'hover:bg-red-600/30'
      }
    ];

    if (selectedTool === 'steganography') {
      return (
        <div className="space-y-4">
          <div className="flex items-center gap-4 mb-6">
            <Button
              variant="outline"
              onClick={() => setSelectedTool(null)}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Tools
            </Button>
            <h1 className="text-2xl font-bold text-cyber-teal">Steganography Tools</h1>
          </div>
          <SteganographyTools />
        </div>
      );
    }

    if (selectedTool === 'hash-checker') {
      return (
        <div className="space-y-4">
          <div className="flex items-center gap-4 mb-6">
            <Button
              variant="outline"
              onClick={() => setSelectedTool(null)}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Tools
            </Button>
            <h1 className="text-2xl font-bold text-cyber-teal">Forensic Hash Checker</h1>
          </div>
          <HashChecker />
        </div>
      );
    }

    if (selectedTool === 'digital-forensics') {
      return (
        <div className="space-y-4">
          <div className="flex items-center gap-4 mb-6">
            <Button
              variant="outline"
              onClick={() => setSelectedTool(null)}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Tools
            </Button>
            <h1 className="text-2xl font-bold text-cyber-teal">Meta Data Extractor</h1>
          </div>
          <MetaExtractor />
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Security Tools</h1>
          <p className="text-muted-foreground text-lg">
            Access advanced cybersecurity tools and utilities for threat detection and analysis
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tools.map((tool) => {
            const Icon = tool.icon;
            return (
              <Card
                key={tool.id}
                className={`bg-gradient-card border-border shadow-card hover:shadow-glow transition-all duration-300 cursor-pointer ${tool.hoverColor}`}
                onClick={() => setSelectedTool(tool.id)}
              >
                <CardHeader className="pb-4">
                  <div className={`w-12 h-12 rounded-lg ${tool.color} flex items-center justify-center mb-3`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <CardTitle className="text-xl font-semibold">{tool.name}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground mb-4">{tool.description}</p>
                  <Button
                    variant="outline"
                    className={`w-full ${tool.color.replace('bg-', 'border-').replace('/20', '')} hover:bg-opacity-10`}
                  >
                    Open Tool
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    );
  };

  const renderContent = () => {
    // Check if we're on a specific route that should show nested content
    if (location.pathname === '/new-case' || location.pathname === '/history' || location.pathname === '/scan-history') {
      return <Outlet />;
    }
    
    // Check if we're on tools or accounts routes
    if (location.pathname === '/tools') {
      return renderToolsContent();
    }
    
    if (location.pathname === '/accounts') {
      return (
        <div className="text-center py-12">
          <Users className="w-16 h-16 mx-auto mb-4 text-muted-foreground opacity-50" />
          <h3 className="text-lg font-semibold mb-2">Accounts</h3>
          <p className="text-muted-foreground mb-4">
            Account management features coming soon.
          </p>
        </div>
      );
    }
    
    // Default to dashboard content
    return renderDashboardContent();
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Left Sidebar */}
      <div className="w-64 bg-card border-r border-border flex flex-col">
        {/* Logo */}
        <div className="px-4 py-2 border-b border-border">
          <img 
            src="/s.png" 
            alt="CyberScreen Logo" 
            className="w-50 h-50 mx-auto"
          />
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-2">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path || 
                           (item.id === 'dashboard' && location.pathname === '/') ||
                           (item.id === 'new-case' && location.pathname === '/new-case') ||
                           (item.id === 'history' && (location.pathname === '/history' || location.pathname === '/scan-history')) ||
                           (item.id === 'tools' && location.pathname === '/tools') ||
                           (item.id === 'accounts' && location.pathname === '/accounts');

            return (
              <Link
                key={item.id}
                to={item.path}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                  isActive
                    ? 'bg-cyber-teal/20 text-cyber-teal border border-cyber-teal/30'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="font-medium">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="p-4 border-t border-border">
          <Button
            variant="outline"
            onClick={handleLogout}
            className="w-full justify-start gap-3 text-muted-foreground hover:text-foreground"
          >
            <LogOut className="w-5 h-5" />
            <span className="font-medium">LOGOUT</span>
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto">
        <div className="p-6">
          {renderContent()}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
