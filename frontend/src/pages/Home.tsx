import { Link } from "react-router-dom";
import { MessageSquare, Network, Monitor, Shield, Mail, Search, AlertTriangle, User, LogOut } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const Home = () => {
  const { user, logout } = useAuth();
  
  const categories = [
    {
      id: "communication",
      title: "Communication",
      description: "Analyze communication data and digital conversations",
      icon: MessageSquare,
      path: "/communication",
      gradient: "from-blue-500 to-cyan-500",
      tools: ["Email Analyzer", "IP Header", "Call Analysis", "App Forensic"]
    },
    {
      id: "network",
      title: "Network",
      description: "Network security analysis and forensic investigation",
      icon: Network,
      path: "/network",
      gradient: "from-green-500 to-teal-500",
      tools: ["Network Analysis", "Web Forensic", "IoT Forensic"]
    },
    {
      id: "digital-media",
      title: "Audio Forensics",
      description: "Multimedia content analysis and verification",
      icon: Monitor,
      path: "/digital-media",
      gradient: "from-purple-500 to-pink-500",
      tools: ["Deepfake Detection", "Voice Analyzer", "Image Checker"]
    },
    {
      id: "vulnerable-scanner",
      title: "Vulnerability Scanner",
      description: "Comprehensive security vulnerability assessment and analysis",
      icon: AlertTriangle,
      path: "/vulnerable-scanner",
      gradient: "from-red-500 to-orange-500",
      tools: ["Network Scan", "Web App Scan", "Database Scan", "System Scan"]
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card shadow-card">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Shield className="w-8 h-8 text-primary" />
                <div className="absolute -top-1 -right-1 w-4 h-4 bg-gradient-cyber rounded-full flex items-center justify-center">
                  <Search className="w-2 h-2 text-white" />
                </div>
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-cyber bg-clip-text text-transparent">
                  Digital Forensic Platform
                </h1>
                <p className="text-sm text-muted-foreground">
                  Comprehensive digital investigation and analysis tools
                </p>
              </div>
            </div>
            
            {/* User Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-10 w-10 rounded-full">
                  <Avatar className="h-10 w-10">
                    <AvatarFallback className="bg-gradient-cyber text-white">
                      {user?.username?.charAt(0).toUpperCase() || 'U'}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end" forceMount>
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">{user?.username}</p>
                    <p className="text-xs leading-none text-muted-foreground">
                      {user?.email}
                    </p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout} className="text-red-600">
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Log out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-12">
        {/* Hero Section */}
        <div className="text-center mb-16">
          <div className="relative w-24 h-24 mx-auto mb-8">
            <div className="absolute inset-0 bg-gradient-cyber rounded-3xl shadow-cyber"></div>
            <div className="absolute inset-3 bg-background rounded-2xl flex items-center justify-center">
              <Shield className="w-10 h-10 text-primary" />
            </div>
          </div>
          <h2 className="text-5xl font-bold mb-6">
            Advanced Digital Forensics
          </h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-8">
            Professional-grade tools for digital investigation, security analysis, and forensic examination.
            Choose your analysis category to get started.
          </p>
        </div>

        {/* Categories Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-16">
          {categories.map((category) => (
            <Card key={category.id} className="group bg-gradient-card border-border shadow-card hover:shadow-glow transition-all duration-300 overflow-hidden">
              <CardHeader className="text-center pb-4">
                <div className={`w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br ${category.gradient} p-4 group-hover:scale-110 transition-transform duration-300`}>
                  <category.icon className="w-8 h-8 text-white" />
                </div>
                <CardTitle className="text-xl mb-2">{category.title}</CardTitle>
                <p className="text-sm text-muted-foreground">
                  {category.description}
                </p>
              </CardHeader>
              <CardContent className="text-center">
                <div className="mb-4">
                  <div className="text-xs text-muted-foreground mb-2">Available Tools:</div>
                  <div className="flex flex-wrap gap-1 justify-center">
                    {category.tools.map((tool, index) => (
                      <span key={index} className="px-2 py-1 text-xs bg-secondary rounded-full">
                        {tool}
                      </span>
                    ))}
                  </div>
                </div>
                <Button asChild className="w-full bg-gradient-cyber shadow-cyber hover:shadow-glow transition-all">
                  <Link to={category.path}>
                    Explore {category.title}
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Quick Access */}
        <div className="bg-card rounded-2xl border border-border p-8 shadow-card">
          <h3 className="text-2xl font-bold text-center mb-6">Quick Access</h3>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <Button variant="outline" asChild className="h-16 flex-col gap-2">
              <Link to="/email-analyzer">
                <Mail className="w-5 h-5" />
                <span className="text-xs">Email Analyzer</span>
              </Link>
            </Button>
            <Button variant="outline" asChild className="h-16 flex-col gap-2">
              <Link to="/network">
                <Network className="w-5 h-5" />
                <span className="text-xs">Network Analysis</span>
              </Link>
            </Button>
            <Button variant="outline" asChild className="h-16 flex-col gap-2">
              <Link to="/digital-media">
                <Monitor className="w-5 h-5" />
                <span className="text-xs">Digital Media</span>
              </Link>
            </Button>
            <Button variant="outline" asChild className="h-16 flex-col gap-2">
              <Link to="/voice-analyzer">
                <MessageSquare className="w-5 h-5" />
                <span className="text-xs">Voice Analyzer</span>
              </Link>
            </Button>
            <Button variant="outline" asChild className="h-16 flex-col gap-2">
              <Link to="/vulnerable-scanner">
                <AlertTriangle className="w-5 h-5" />
                <span className="text-xs">Vulnerability Scanner</span>
              </Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Home;