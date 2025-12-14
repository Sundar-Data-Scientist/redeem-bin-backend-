import { Link } from "react-router-dom";
import { ArrowLeft, Monitor, Mic, Camera, Shield } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const DigitalMedia = () => {
  const tools = [
    {
      id: "deepfake-detection",
      title: "Deepfake Detection",
      description: "Advanced AI-powered deepfake detection and media authenticity verification",
      icon: Mic,
      path: "/deepfake-detection",
      gradient: "from-purple-500 to-pink-500",
      features: ["AI Analysis", "Face Detection", "Audio Analysis", "Metadata Verification"]
    },
    {
      id: "voice-analyzer",
      title: "Voice Analyzer",
      description: "Voice forensics and audio analysis for authenticity and speaker identification",
      icon: Mic,
      path: "/voice-analyzer",
      gradient: "from-blue-500 to-cyan-500",
      features: ["Voice Analysis", "Speaker ID", "Audio Forensics", "Quality Assessment"]
    },
    {
      id: "audio-tampering-analyzer",
      title: "Audio Tampering Analyzer",
      description: "Advanced audio forensics and tampering detection using Wav2Vec2.0 and signal processing",
      icon: Mic,
      path: "/audio-tampering-analyzer",
      gradient: "from-green-500 to-teal-500",
      features: ["ENF Detection", "Signal Analysis", "Wav2Vec2.0 Model", "Forensic Reports"]
    },
    {
      id: "image-checker",
      title: "Image Forensics",
      description: "Digital image forensics and manipulation detection for visual evidence",
      icon: Camera,
      path: "/image-checker",
      gradient: "from-purple-500 to-indigo-500",
      features: ["EXIF Analysis", "Manipulation Detection", "Metadata Extraction", "Quality Analysis"]
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card shadow-card">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" asChild>
              <Link to="/">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Home
              </Link>
            </Button>
            <div className="flex items-center gap-3 ml-4">
              <div className="relative">
                <Monitor className="w-8 h-8 text-primary" />
                <div className="absolute -top-1 -right-1 w-4 h-4 bg-gradient-cyber rounded-full flex items-center justify-center">
                  <Shield className="w-2 h-2 text-white" />
                </div>
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-cyber bg-clip-text text-transparent">
                  Digital Media Forensics
                </h1>
                <p className="text-sm text-muted-foreground">
                  Multimedia content analysis and verification
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {/* Hero Section */}
        <div className="text-center mb-12">
          <div className="relative w-20 h-20 mx-auto mb-6">
            <div className="absolute inset-0 bg-gradient-cyber rounded-2xl shadow-cyber"></div>
            <div className="absolute inset-2 bg-background rounded-xl flex items-center justify-center">
              <Monitor className="w-8 h-8 text-primary" />
            </div>
          </div>
          <h2 className="text-4xl font-bold mb-4">
            Digital Media Analysis Tools
          </h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Professional-grade tools for analyzing images, audio, and video content.
            Detect deepfakes, verify authenticity, and extract digital evidence from multimedia files.
          </p>
        </div>

        {/* Tools Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          {tools.map((tool) => (
            <Card key={tool.id} className="group bg-gradient-card border-border shadow-card hover:shadow-glow transition-all duration-300 overflow-hidden">
              <CardHeader className="text-center pb-4">
                <div className={`w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br ${tool.gradient} p-4 group-hover:scale-110 transition-transform duration-300`}>
                  <tool.icon className="w-8 h-8 text-white" />
                </div>
                <CardTitle className="text-xl mb-2">{tool.title}</CardTitle>
                <p className="text-sm text-muted-foreground">
                  {tool.description}
                </p>
              </CardHeader>
              <CardContent className="text-center">
                <div className="mb-4">
                  <div className="text-xs text-muted-foreground mb-2">Key Features:</div>
                  <div className="flex flex-wrap gap-1 justify-center">
                    {tool.features.map((feature, index) => (
                      <span key={index} className="px-2 py-1 text-xs bg-secondary rounded-full">
                        {feature}
                      </span>
                    ))}
                  </div>
                </div>
                <Button asChild className="w-full bg-gradient-cyber shadow-cyber hover:shadow-glow transition-all">
                  <Link to={tool.path}>
                    Launch {tool.title}
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Additional Information */}
        <div className="bg-card rounded-2xl border border-border p-8 shadow-card">
          <h3 className="text-2xl font-bold text-center mb-6">About Digital Media Forensics</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div>
              <h4 className="font-medium mb-2">Content Verification</h4>
              <p className="text-muted-foreground">
                Verify the authenticity of digital media files, detect manipulations, 
                and extract metadata for forensic investigations and legal proceedings.
              </p>
            </div>
            <div>
              <h4 className="font-medium mb-2">AI-Powered Analysis</h4>
              <p className="text-muted-foreground">
                Leverage advanced AI algorithms to detect deepfakes, analyze voice patterns, 
                and identify digital artifacts in multimedia content.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default DigitalMedia;
