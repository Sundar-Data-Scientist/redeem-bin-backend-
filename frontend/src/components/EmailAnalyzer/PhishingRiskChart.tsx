import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface PhishingRiskChartProps {
  riskLevel: string;
  riskScore: number;
  confidence: number;
}

const PhishingRiskChart: React.FC<PhishingRiskChartProps> = ({
  riskLevel,
  riskScore,
  confidence
}) => {
  // Calculate the remaining percentage for the donut
  const remainingScore = 100 - riskScore;
  
  const data = [
    { name: 'Risk Score', value: riskScore, fill: getRiskColor(riskLevel) },
    { name: 'Remaining', value: remainingScore, fill: '#e5e7eb' }
  ];

  // Custom tooltip
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0];
      if (data.name === 'Risk Score') {
        return (
          <div className="bg-background border border-border rounded-lg p-3 shadow-lg">
            <p className="font-medium">Phishing Risk Score</p>
            <p className="text-sm text-muted-foreground">
              Score: {data.value}%
            </p>
            <p className="text-sm text-muted-foreground">
              Level: {riskLevel}
            </p>
            <p className="text-sm text-muted-foreground">
              Confidence: {(confidence * 100).toFixed(1)}%
            </p>
          </div>
        );
      }
    }
    return null;
  };

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          Phishing Risk Assessment
          <Badge 
            variant={getRiskVariant(riskLevel)}
            className="text-xs"
          >
            {riskLevel}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-center">
          <div className="relative w-48 h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={0}
                  dataKey="value"
                  startAngle={90}
                  endAngle={450}
                >
                  {data.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            
            {/* Center text */}
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <div className="text-3xl font-bold" style={{ color: getRiskColor(riskLevel) }}>
                {riskScore}%
              </div>
              <div className="text-sm text-muted-foreground">
                Risk Score
              </div>
            </div>
          </div>
        </div>
        
        {/* Additional info */}
        <div className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Confidence:</span>
            <span className="font-medium">{(confidence * 100).toFixed(1)}%</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Risk Level:</span>
            <Badge variant={getRiskVariant(riskLevel)} className="text-xs">
              {riskLevel}
            </Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

// Helper function to get color based on risk level
function getRiskColor(riskLevel: string): string {
  switch (riskLevel.toLowerCase()) {
    case 'high':
      return '#ef4444'; // red-500
    case 'medium':
      return '#00FFFF'; // amber-500
    case 'low':
      return '#10b981'; // emerald-500
    case 'very low':
      return '#6b7280'; // gray-500
    default:
      return '#6b7280';
  }
}

// Helper function to get badge variant based on risk level
function getRiskVariant(riskLevel: string): "default" | "secondary" | "destructive" | "outline" {
  switch (riskLevel.toLowerCase()) {
    case 'high':
      return 'destructive';
    case 'medium':
      return 'default';
    case 'low':
      return 'secondary';
    case 'very low':
      return 'outline';
    default:
      return 'outline';
  }
}

export default PhishingRiskChart;
