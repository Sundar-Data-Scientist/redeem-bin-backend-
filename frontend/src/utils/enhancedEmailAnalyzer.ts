import axios from 'axios';
import CryptoJS from 'crypto-js';

// Ollama Configuration
const OLLAMA_BASE_URL = import.meta.env.VITE_OLLAMA_BASE_URL || 'http://localhost:11434';
const OLLAMA_MODEL = import.meta.env.VITE_OLLAMA_MODEL || 'llama3:8b';

// Configuration
const VIRUSTOTAL_API_KEY = import.meta.env.VITE_VIRUSTOTAL_API_KEY || "0a652df76030f9f119591372ef2daf30bdf72e735a3ed153d7dc2d88d4eba594";
const URLSCAN_API_KEY = import.meta.env.VITE_URLSCAN_API_KEY || "0198a1e2-ae97-707a-8cda-3669f7ca3811";

// Enhanced Email Analysis Interfaces
export interface EnhancedEmailAnalysis {
  filename: string;
  headers: Record<string, string>;
  links: string[];
  attachments: AttachmentInfo[];
  route: RouteHop[];
  sender_email?: string;
  sender_domain: string;
  origin_ip: string;
  spf_result: string;
  dkim_result: string;
  dmarc_result: string;
  anomalies: string[];
  linkAnalysis: LinkAnalysis[];
  headerAnalysis: HeaderAnalysis;
  investigation: InvestigationData;
  aiReport?: OllamaReport;
  phishingAnalysis?: PhishingAnalysis;
  shortSummary?: string;
  subject?: string;
  emailBody?: string;
}

export interface PhishingAnalysis {
  risk_level: string;
  risk_score: number;
  confidence: number;
  high_risk_keywords: string[];
  medium_risk_keywords: string[];
  low_risk_keywords: string[];
}

export interface AttachmentInfo {
  filename: string;
  md5: string;
  sha1: string;
  sha256: string;
  size?: number;
}

export interface RouteHop {
  hop: number;
  header: string;
  ip: string;
  geolocation: GeolocationInfo;
}

export interface GeolocationInfo {
  city?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  error?: string;
}

export interface LinkAnalysis {
  url: string;
  virustotal?: VirusTotalReport;
  urlscan?: URLScanReport;
  investigation: {
    virustotal: string;
    urlscan: string;
  };
}

export interface VirusTotalReport {
  status: string;
  malicious?: number;
  suspicious?: number;
  clean?: number;
  total_scans?: number;
  permalink?: string;
  error?: string;
}

export interface URLScanReport {
  status: string;
  verdict_score?: number;
  malicious?: boolean;
  permalink?: string;
  screenshot_url?: string;
  error?: string;
}

export interface HeaderAnalysis {
  data: Record<string, string>;
  investigation: Record<string, any>;
}

export interface InvestigationData {
  spoofCheck?: {
    replyTo: string;
    from: string;
    conclusion: string;
  };
  senderIp?: {
    virustotal: string;
    abuseipdb: string;
  };
}

export interface OllamaReport {
  status: 'success' | 'error';
  report?: string;
  error?: string;
  model?: string;
  timestamp?: string;
  deterministicVerdict?: string;
}

// Helper Functions
const BRACKETED_IPV4_REGEX = /\[(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\]/;
const ANY_IPV4_REGEX = /(\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b)/g;
const EMAIL_REGEX = /["']?([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})["']?/;
const LINK_REGEX = /https?:\/\/[^\s<>"\']+/g;
const CONTENT_DISPOSITION_REGEX = /Content-Disposition:\s*attachment;\s*filename=["']?([^"'\n\r]+)["']?/gi;

export const extractLinks = (emailContent: string): string[] => {
  const links = emailContent.match(LINK_REGEX) || [];
  return Array.from(new Set(links.filter(link => link.length > 0)));
};

const isPrivateIPv4 = (ip: string): boolean => {
  if (!ip) return true;
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some(p => isNaN(p) || p < 0 || p > 255)) return true;
  if (parts[0] === 10) return true;
  if (parts[0] === 127) return true;
  if (parts[0] === 192 && parts[1] === 168) return true;
  if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  return false;
};

export const extractIpFromReceived = (header: string): string | null => {
  const bracketed = header.match(BRACKETED_IPV4_REGEX);
  if (bracketed && bracketed[1] && !isPrivateIPv4(bracketed[1])) return bracketed[1];
  const matches = header.match(ANY_IPV4_REGEX) || [];
  for (const candidate of matches) {
    if (!isPrivateIPv4(candidate)) return candidate;
  }
  return matches[0] || null;
};

// -----------------------------
// Email body extraction helpers
// -----------------------------
const stripHtml = (html: string): string => {
  try {
    return html
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/\s+/g, ' ')
      .trim();
  } catch {
    return html;
  }
};

const findBetween = (content: string, start: string, end: string): string | null => {
  const s = content.indexOf(start);
  if (s === -1) return null;
  const e = content.indexOf(end, s + start.length);
  if (e === -1) return null;
  return content.substring(s + start.length, e);
};

export const extractEmailBody = (raw: string): { subject?: string; bodyText: string } => {
  // Split headers and body
  const parts = raw.split(/\r?\n\r?\n/);
  const headersText = parts[0] || '';
  const remainder = raw.substring(headersText.length).replace(/^\r?\n\r?\n/, '');

  // Subject
  let subjectMatch = headersText.match(/^Subject:\s*(.*)$/mi);
  const subject = subjectMatch ? subjectMatch[1].trim() : undefined;

  // If multipart, try to pick text/plain part
  const boundaryMatch = headersText.match(/boundary="?([^"\r\n]+)"?/i);
  if (boundaryMatch) {
    const boundary = boundaryMatch[1];
    const boundaryRegex = new RegExp(`--${boundary}[\s\S]*?(?=--${boundary}--|$)`, 'g');
    const sections = remainder.match(boundaryRegex) || [];
    // Prefer text/plain
    for (const section of sections) {
      if (/Content-Type:\s*text\/plain/i.test(section)) {
        const bodyOnly = findBetween(section, '\r\n\r\n', '\r\n');
        const afterHeaders = section.split(/\r?\n\r?\n/).slice(1).join('\n');
        const text = (bodyOnly || afterHeaders || '').trim();
        if (text) return { subject, bodyText: text };
      }
    }
    // Fallback to text/html
    for (const section of sections) {
      if (/Content-Type:\s*text\/html/i.test(section)) {
        const afterHeaders = section.split(/\r?\n\r?\n/).slice(1).join('\n');
        const text = stripHtml(afterHeaders || '').trim();
        if (text) return { subject, bodyText: text };
      }
    }
  }

  // Non-multipart: try to find explicit Content-Type
  if (/Content-Type:\s*text\/html/i.test(headersText)) {
    return { subject, bodyText: stripHtml(remainder) };
  }

  // Default: plain text after first blank line
  return { subject, bodyText: remainder.trim() };
};

// Ollama AI Report Generation
// Helper function to determine security verdict based on analysis data
const determineSecurityVerdict = (analysis: EnhancedEmailAnalysis): string => {
  // Check if all authentication methods pass
  const allAuthPass = analysis.spf_result === 'pass' && 
                     analysis.dkim_result === 'pass' && 
                     analysis.dmarc_result === 'pass';
  
  // Check for security anomalies
  const hasAnomalies = analysis.anomalies.length > 0;
  
  // Check for suspicious links (links to known suspicious domains)
  const suspiciousDomains = ['aclmails.in', 'bit.ly', 'tinyurl.com', 'goo.gl'];
  const hasSuspiciousLinks = analysis.links.some(link => 
    suspiciousDomains.some(domain => link.includes(domain))
  );
  
  // Determine verdict based on clear criteria
  if (allAuthPass && !hasAnomalies && !hasSuspiciousLinks) {
    return 'Safe';
  } else if (hasAnomalies || hasSuspiciousLinks || !allAuthPass) {
    return 'Suspicious';
  } else {
    return 'Safe'; // Default to safe if unclear
  }
};

export const generateOllamaReport = async (analysis: EnhancedEmailAnalysis): Promise<OllamaReport> => {
  try {
    // Create a comprehensive prompt for the AI model with clear assessment criteria
    const senderLine = analysis.sender_email ? `Sender: ${analysis.sender_email}\nSender Domain: ${analysis.sender_domain}` : `Sender Domain: ${analysis.sender_domain}`;
    const bodySnippet = (analysis.emailBody || '').slice(0, 4000);
    const subjectLine = analysis.subject ? `Subject: ${analysis.subject}` : '';

    const prompt = `You are a cybersecurity expert analyzing an email. Generate a comprehensive security report based on the following analysis data:

Email Analysis Summary:
- Filename: ${analysis.filename}
- ${senderLine}
- Origin IP: ${analysis.origin_ip}
- SPF Result: ${analysis.spf_result}
- DKIM Result: ${analysis.dkim_result}
- DMARC Result: ${analysis.dmarc_result}
 - ${subjectLine}

Security Issues: ${analysis.anomalies.length > 0 ? analysis.anomalies.join(', ') : 'None detected'}

Links Found: ${analysis.links.length} links
Attachments: ${analysis.attachments.length} attachments

Route Analysis: ${analysis.route.length} hops

Email Body (truncated):
"""
${bodySnippet}
"""

IMPORTANT ASSESSMENT CRITERIA:
- SAFE: All authentication checks (SPF, DKIM, DMARC) pass AND no security anomalies detected
- SUSPICIOUS: One or more authentication checks fail OR security anomalies detected OR suspicious links/attachments
- MALICIOUS: Multiple authentication failures OR clear malicious indicators OR known threat patterns

Please provide a professional security report with the following sections:

Security Report: ${analysis.sender_email || analysis.sender_domain}

1. Executive Summary
2. Risk Assessment
3. Key Security Findings
4. Recommendations for Further Investigation
5. Overall Verdict
6. Final Recommendation

Format the response with clear section headers and professional language. Do not use asterisks (*) for formatting. Use proper section numbering and clear headings. Start the report with "Security Report: ${analysis.sender_email || analysis.sender_domain}". Include a final recommendation section that provides clear actionable advice based on the security assessment.`;

    const response = await axios.post(`${OLLAMA_BASE_URL}/api/generate`, {
      model: OLLAMA_MODEL,
      prompt: prompt,
      stream: false,
      options: {
        temperature: 0.1,
        top_p: 0.8,
        max_tokens: 1200,
        repeat_penalty: 1.1
      }
    });

    if (response.data && response.data.response) {
      let report = response.data.response;
      
      // Get the deterministic verdict
      const deterministicVerdict = determineSecurityVerdict(analysis);
      
      // Check if the AI report contains a verdict and if it's inconsistent
      const aiVerdictMatch = report.match(/Overall verdict[:\s]*(Safe|Suspicious|Malicious)/i);
      if (aiVerdictMatch) {
        const aiVerdict = aiVerdictMatch[1];
        
        // If AI verdict is inconsistent with deterministic analysis, add a correction note
        if (aiVerdict.toLowerCase() !== deterministicVerdict.toLowerCase()) {
          report += `\n\n**CORRECTION:** Based on the security analysis data, the correct verdict should be "${deterministicVerdict}" rather than "${aiVerdict}". The AI assessment was inconsistent with the authentication and anomaly detection results.`;
        }
      }
      
      return {
        status: 'success',
        report: report,
        model: OLLAMA_MODEL,
        timestamp: new Date().toISOString(),
        deterministicVerdict: deterministicVerdict
      };
    } else {
      throw new Error('No response from Ollama');
    }
  } catch (error) {
    console.error('Ollama report generation error:', error);
    
    // Fallback to deterministic report when AI fails
    const deterministicVerdict = determineSecurityVerdict(analysis);
    const fallbackReport = `Security Report: ${analysis.sender_domain}

Generated by: System Analysis (AI unavailable)
Timestamp: ${new Date().toLocaleString()}

1. Executive Summary
Email analysis completed using automated security checks. All authentication methods and anomaly detection systems were evaluated.

2. Risk Assessment
${deterministicVerdict === 'Safe' ? 'Low' : deterministicVerdict === 'Suspicious' ? 'Medium' : 'High'}

3. Key Security Findings
- SPF Result: ${analysis.spf_result}
- DKIM Result: ${analysis.dkim_result}
- DMARC Result: ${analysis.dmarc_result}
- Security Anomalies: ${analysis.anomalies.length > 0 ? analysis.anomalies.join(', ') : 'None detected'}
- Links Found: ${analysis.links.length}
- Attachments: ${analysis.attachments.length}

4. Recommendations for Further Investigation
Based on the automated analysis, ${deterministicVerdict === 'Safe' ? 'no further investigation is required as all security checks passed.' : 'further manual review is recommended to verify the security assessment.'}

5. Overall Verdict
${deterministicVerdict}

6. Final Recommendation
${deterministicVerdict === 'Safe' 
  ? 'This email appears to be safe based on all security checks. You can proceed with confidence.'
  : deterministicVerdict === 'Suspicious'
  ? 'This email shows suspicious indicators. Exercise caution and verify the sender before taking any action.'
  : 'This email has multiple security concerns. Do not interact with links or attachments and report to your IT security team.'
}

This verdict is based on automated security analysis of authentication results and anomaly detection.`;

    return {
      status: 'error',
      error: error instanceof Error ? error.message : 'Unknown error occurred',
      model: OLLAMA_MODEL,
      timestamp: new Date().toISOString(),
      report: fallbackReport,
      deterministicVerdict: deterministicVerdict
    };
  }
};

// Generate a concise, 1-3 sentence summary suitable for quick display
export const generateShortSummary = async (analysis: EnhancedEmailAnalysis): Promise<string> => {
  try {
    // Compose/body-only summary (no security analysis). Keep it brief and factual.
    const subjectLine = analysis.subject ? `Subject: ${analysis.subject}` : '';
    const bodySnippet = (analysis.emailBody || '').slice(0, 3000);
    const prompt = `You are an assistant that summarizes the content of an email for a user.
Write a concise, plain-English summary of the email's message (what it asks, informs, or requests),
in 1–2 sentences max. Do not mention security signals, SPF/DKIM/DMARC, anomalies, links count, or any analysis.
Do not add headings. If the email appears transactional (e.g., OTP, invoice), state the key action.

${subjectLine}

Email content (truncated):
"""
${bodySnippet}
"""`;

    const response = await axios.post(`${OLLAMA_BASE_URL}/api/generate`, {
      model: OLLAMA_MODEL,
      prompt,
      stream: false,
      options: {
        temperature: 0.1,
        top_p: 0.8,
        max_tokens: 120,
        repeat_penalty: 1.1
      }
    });

    const text: string | undefined = response.data?.response;
    if (text && text.trim().length > 0) {
      // Ensure it's a very short summary
      return text.trim().replace(/\n+/g, ' ').slice(0, 500);
    }
    throw new Error('Empty summary');
  } catch {
    // Fallback: derive from subject/body only
    const body = (analysis.emailBody || '').trim();
    const firstSentence = body.split(/(?<=[.!?])\s+/)[0] || body.slice(0, 160);
    if (analysis.subject && firstSentence) {
      return `${analysis.subject} — ${firstSentence}`.slice(0, 200);
    }
    if (analysis.subject) return analysis.subject.slice(0, 200);
    return (firstSentence || 'Email content summary unavailable.').slice(0, 200);
  }
};

export const geolocateIp = async (ip: string): Promise<GeolocationInfo> => {
  try {
    const response = await axios.post('http://localhost:8000/api/geolocate-ip', null, {
      params: { ip }
    });
    
    if (response.data.error) {
      return { error: response.data.error };
    }
    
    return {
      city: response.data.city || 'Unknown',
      country: response.data.country || 'Unknown',
      latitude: response.data.latitude,
      longitude: response.data.longitude
    };
  } catch (error) {
    return { error: `Geolocation failed: ${error}` };
  }
};

export const analyzePhishing = async (emailContent: string): Promise<PhishingAnalysis | null> => {
  try {
    const token = localStorage.getItem('token');
    const response = await axios.post('http://localhost:8000/api/email-phishing-analysis', {
      content: emailContent
    }, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
    
    return response.data.phishing_analysis || null;
  } catch (error) {
    console.error('Phishing analysis failed:', error);
    return null;
  }
};

export const checkSpfFromHeaders = (authResults: string, receivedSpf: string): string => {
  if (authResults.toLowerCase().includes('spf=pass') || 
      receivedSpf.toLowerCase().includes('spf=pass')) {
    return 'pass';
  }
  return 'fail or not present';
};

export const checkDkimFromHeaders = (authResults: string): string => {
  if (authResults.toLowerCase().includes('dkim=pass')) {
    return 'pass';
  }
  return 'fail or not present';
};

export const checkDmarcFromHeaders = (authResults: string, arcAuthResults: string): string => {
  if (authResults.toLowerCase().includes('dmarc=pass') || 
      arcAuthResults.toLowerCase().includes('dmarc=pass')) {
    return 'pass';
  }
  return 'fail or not present';
};

// API Integration Functions (using backend proxy)
export const scanUrlVirusTotal = async (url: string): Promise<VirusTotalReport> => {
  try {
    const response = await axios.post('http://localhost:8000/api/analyze-url', { url });
    const vtResult = response.data.virustotal;
    
    if (vtResult.status === 'success') {
      return {
        status: 'success',
        malicious: vtResult.malicious || 0,
        suspicious: vtResult.suspicious || 0,
        clean: vtResult.clean || 0,
        total_scans: vtResult.total_scans || 0,
        permalink: vtResult.permalink
      };
    } else {
      return { status: 'error', error: vtResult.error || 'VirusTotal analysis failed' };
    }
  } catch (error) {
    return { status: 'error', error: `Backend API error: ${error}` };
  }
};

export const scanUrlUrlScan = async (url: string): Promise<URLScanReport> => {
  try {
    const response = await axios.post('http://localhost:8000/api/analyze-url', { url });
    const urlscanResult = response.data.urlscan;
    
    if (urlscanResult.status === 'success') {
      return {
        status: 'success',
        verdict_score: urlscanResult.verdict_score || 0,
        malicious: urlscanResult.malicious || false,
        permalink: urlscanResult.permalink,
        screenshot_url: urlscanResult.screenshot_url
      };
    } else {
      return { status: 'error', error: urlscanResult.error || 'URLScan analysis failed' };
    }
  } catch (error) {
    return { status: 'error', error: `Backend API error: ${error}` };
  }
};

// Enhanced Analysis Functions
export const analyzeEmailHeaders = async (emailContent: string, filename: string): Promise<{
  route: RouteHop[];
  origin_ip: string;
  sender_email?: string;
  sender_domain: string;
  spf_result: string;
  dkim_result: string;
  dmarc_result: string;
  anomalies: string[];
}> => {
  try {
    const lines = emailContent.split('\n');
    const headers: Record<string, string> = {};
    let currentHeader = '';
    let currentValue = '';
    let receivedCount = 0;

    // Parse headers
    for (const line of lines) {
      if (line === '' || line === '\r') {
        if (currentHeader) {
          const headerKey = currentHeader.toLowerCase();
          if (headerKey === 'received') {
            receivedCount += 1;
            headers[`received-${receivedCount}`] = currentValue.trim();
          } else {
            headers[headerKey] = currentValue.trim();
          }
        }
        break;
      }

      if (line.startsWith(' ') || line.startsWith('\t')) {
        currentValue += ' ' + line.trim();
      } else {
        if (currentHeader) {
          const headerKey = currentHeader.toLowerCase();
          if (headerKey === 'received') {
            receivedCount += 1;
            headers[`received-${receivedCount}`] = currentValue.trim();
          } else {
            headers[headerKey] = currentValue.trim();
          }
        }
        
        const colonIndex = line.indexOf(':');
        if (colonIndex > 0) {
          currentHeader = line.substring(0, colonIndex).trim();
          currentValue = line.substring(colonIndex + 1).trim();
        }
      }
    }

    if (currentHeader) {
      const headerKey = currentHeader.toLowerCase();
      if (headerKey === 'received') {
        receivedCount += 1;
        headers[`received-${receivedCount}`] = currentValue.trim();
      } else {
        headers[headerKey] = currentValue.trim();
      }
    }

    const receivedHeaders: Array<{ idx: number; value: string }> = [];
    for (const [key, value] of Object.entries(headers)) {
      if (key === 'received') {
        receivedHeaders.push({ idx: Number.MAX_SAFE_INTEGER, value });
      } else if (key.startsWith('received-')) {
        const n = parseInt(key.split('-')[1], 10);
        if (!isNaN(n)) receivedHeaders.push({ idx: n, value });
      }
    }
    receivedHeaders.sort((a, b) => a.idx - b.idx);

    const fromHeader = headers['from'] || '';
    let senderEmail = (fromHeader.match(EMAIL_REGEX)?.[1] || '').trim();
    // Prefer original sender inside Gmail forwarded block
    try {
      const fwdBlockRegex = /Forwarded message[\s\S]*?[\r\n]From:\s*[^\r\n]*?<([^>]+)>/i;
      const m1 = emailContent.match(fwdBlockRegex);
      if (m1 && m1[1]) {
        const forwardedEmail = m1[1].trim();
        if (forwardedEmail && forwardedEmail.includes('@')) {
          senderEmail = forwardedEmail;
        }
      } else {
        const anyFromInBody = emailContent.match(/[\r\n]From:\s*[^\r\n]*?<([^>]+)>/i);
        if (anyFromInBody && anyFromInBody[1] && anyFromInBody[1].includes('@')) {
          const candidate = anyFromInBody[1].trim();
          if (candidate && candidate !== senderEmail) {
            senderEmail = candidate;
          }
        }
      }
    } catch {}
    const senderDomain = senderEmail.includes('@') 
      ? (senderEmail.split('@').pop() || 'unknown')
      : 'unknown';

    const dkimHeaders = headers['dkim-signature'] ? [headers['dkim-signature']] : [];
    const authResults = headers['authentication-results'] || 'none';
    const receivedSpf = headers['received-spf'] || 'none';
    const arcAuthResults = headers['arc-authentication-results'] || 'none';

    // Analyze route
    const route: RouteHop[] = [];
    for (let i = 0; i < receivedHeaders.length; i++) {
      const ip = extractIpFromReceived(receivedHeaders[i].value);
      if (ip) {
        const geoInfo = await geolocateIp(ip);
        route.push({
          hop: i + 1,
          header: receivedHeaders[i].value,
          ip,
          geolocation: geoInfo
        });
      }
    }

    const originIp = route.length > 0 ? route[route.length - 1].ip : 'unknown';

    const spfResult = checkSpfFromHeaders(authResults, receivedSpf);
    const dkimResult = checkDkimFromHeaders(authResults);
    const dmarcResult = checkDmarcFromHeaders(authResults, arcAuthResults);

    // Detect anomalies
    const anomalies: string[] = [];
    if (spfResult !== 'pass') {
      anomalies.push('SPF verification failed or missing');
    }
    if (dkimResult !== 'pass') {
      anomalies.push('DKIM verification failed or missing');
    }
    if (dmarcResult !== 'pass') {
      anomalies.push('DMARC policy not satisfied');
    }
    if (receivedHeaders.length < 1) {
      anomalies.push('No Received headers (suspicious)');
    }

    // Check for suspicious links
    const links = extractLinks(emailContent);
    for (const link of links) {
      if (link.includes('aclmails.in')) {
        anomalies.push(`Suspicious link detected: ${link}`);
      }
    }

    return {
      route,
      origin_ip: originIp,
      sender_email: senderEmail || undefined,
      sender_domain: senderDomain,
      spf_result: spfResult,
      dkim_result: dkimResult,
      dmarc_result: dmarcResult,
      anomalies
    };
  } catch (error) {
    throw new Error(`Header analysis failed: ${error}`);
  }
};

export const getHeaders = (mailData: string, investigate: boolean = true): HeaderAnalysis => {
  const headers: Record<string, string> = {};
  const lines = mailData.split('\n');
  let currentHeader = '';
  let currentValue = '';

  for (const line of lines) {
    if (line === '' || line === '\r') {
      if (currentHeader) {
        headers[currentHeader.toLowerCase()] = currentValue.trim();
      }
      break;
    }

    if (line.startsWith(' ') || line.startsWith('\t')) {
      currentValue += ' ' + line.trim();
    } else {
      if (currentHeader) {
        headers[currentHeader.toLowerCase()] = currentValue.trim();
      }
      
      const colonIndex = line.indexOf(':');
      if (colonIndex > 0) {
        currentHeader = line.substring(0, colonIndex).trim();
        currentValue = line.substring(colonIndex + 1).trim();
      }
    }
  }

  if (currentHeader) {
    headers[currentHeader.toLowerCase()] = currentValue.trim();
  }

  // Combine multiple received headers
  if (headers['received']) {
    const receivedValues = [];
    for (const [key, value] of Object.entries(headers)) {
      if (key === 'received' || key.startsWith('received-')) {
        receivedValues.push(value);
      }
    }
    headers['received'] = receivedValues.join(' ');
  }

  const investigation: Record<string, any> = {};

  if (investigate) {
    if (headers['x-sender-ip']) {
      investigation['X-Sender-Ip'] = {
        Virustotal: `https://www.virustotal.com/gui/search/${headers['x-sender-ip']}`,
        Abuseipdb: `https://www.abuseipdb.com/check/${headers['x-sender-ip']}`
      };
    }

    if (headers['reply-to'] && headers['from']) {
      const replyTo = headers['reply-to'].match(EMAIL_REGEX)?.[0];
      const mailFrom = headers['from'].match(EMAIL_REGEX)?.[0];
      
      if (replyTo && mailFrom) {
        const conclusion = replyTo === mailFrom 
          ? "Reply Address and From Address is SAME." 
          : "Reply Address and From Address is NOT Same. This mail may be SPOOFED.";
        
        investigation['Spoof Check'] = {
          "Reply-To": replyTo,
          "From": mailFrom,
          "Conclusion": conclusion
        };
      }
    }
  }

  return { data: headers, investigation };
};

export const getLinks = async (mailData: string, investigate: boolean = true): Promise<{
  data: Record<string, string>;
  investigation: Record<string, any>;
  reports: Record<string, any>;
}> => {
  const links = mailData.match(LINK_REGEX) || [];
  const uniqueLinks = Array.from(new Set(links.filter(link => link.length > 0)));
  
  const data: Record<string, string> = {};
  const investigation: Record<string, any> = {};
  const reports: Record<string, any> = {};

  uniqueLinks.forEach((link, index) => {
    data[String(index + 1)] = link;
  });

  if (investigate) {
    for (let i = 0; i < uniqueLinks.length; i++) {
      const link = uniqueLinks[i];
      const index = String(i + 1);
      
      let domain = link;
      if (link.includes('://')) {
        domain = link.split('://')[1];
      }

      investigation[index] = {
        Virustotal: `https://www.virustotal.com/gui/search/${domain}`,
        Urlscan: `https://urlscan.io/search/#${domain}`
      };

      // Get reports
      const vtReport = await scanUrlVirusTotal(link);
      const urlscanReport = await scanUrlUrlScan(link);
      
      reports[index] = {
        VirusTotal: vtReport,
        URLScan: urlscanReport
      };
    }
  }

  return { data, investigation, reports };
};

export const getAttachments = (mailData: string): AttachmentInfo[] => {
  const attachments: AttachmentInfo[] = [];
  const matches = mailData.matchAll(CONTENT_DISPOSITION_REGEX);
  
  for (const match of matches) {
    const filename = match[1]?.trim();
    if (filename) {
      // Extract content between boundaries for hash calculation
      const boundaryMatch = mailData.match(/boundary="([^"]+)"/);
      if (boundaryMatch) {
        const boundary = boundaryMatch[1];
        const boundaryRegex = new RegExp(`--${boundary}\\r?\\n[\\s\\S]*?filename="${filename}"[\\s\\S]*?\\r?\\n\\r?\\n([\\s\\S]*?)\\r?\\n--${boundary}`, 'i');
        const contentMatch = mailData.match(boundaryRegex);
        
        if (contentMatch && contentMatch[1]) {
          const content = contentMatch[1];
          const md5 = CryptoJS.MD5(content).toString();
          const sha1 = CryptoJS.SHA1(content).toString();
          const sha256 = CryptoJS.SHA256(content).toString();
          
          attachments.push({
            filename,
            md5,
            sha1,
            sha256,
            size: content.length
          });
        } else {
          // Fallback if content extraction fails
          attachments.push({
            filename,
            md5: 'N/A',
            sha1: 'N/A',
            sha256: 'N/A'
          });
        }
      } else {
        // No boundary found, use filename only
        attachments.push({
          filename,
          md5: 'N/A',
          sha1: 'N/A',
          sha256: 'N/A'
        });
      }
    }
  }

  return attachments;
};

export const generateSimplifiedReport = async (analysis: EnhancedEmailAnalysis): Promise<string> => {
  // This would integrate with an AI service like OpenAI or use a template
  // For now, we'll generate a structured markdown report
  
  let report = `# Email Security Analysis Report\n\n`;
  report += `**File:** ${analysis.filename}\n`;
  report += `**Generated:** ${new Date().toLocaleString()}\n\n`;
  
  report += `## Email Overview\n`;
  report += `- **Sender Domain:** ${analysis.sender_domain}\n`;
  report += `- **Origin IP:** ${analysis.origin_ip}\n\n`;
  
  report += `## Security Status\n`;
  report += `- **SPF:** ${analysis.spf_result}\n`;
  report += `- **DKIM:** ${analysis.dkim_result}\n`;
  report += `- **DMARC:** ${analysis.dmarc_result}\n\n`;
  
  if (analysis.anomalies.length > 0) {
    report += `## ⚠️ Security Issues Detected\n`;
    analysis.anomalies.forEach(anomaly => {
      report += `- ${anomaly}\n`;
    });
    report += `\n`;
  } else {
    report += `## ✅ No Security Issues Detected\n\n`;
  }
  
  if (analysis.links.length > 0) {
    report += `## Links Analysis\n`;
    analysis.links.forEach((link, index) => {
      const linkAnalysis = analysis.linkAnalysis[index];
      if (linkAnalysis) {
        report += `### Link ${index + 1}: ${link}\n`;
        if (linkAnalysis.virustotal?.status === 'success') {
          report += `- **VirusTotal:** ${linkAnalysis.virustotal.malicious} malicious detections\n`;
        }
        if (linkAnalysis.urlscan?.status === 'success') {
          report += `- **URLScan:** ${linkAnalysis.urlscan.malicious ? 'Malicious' : 'Safe'}\n`;
        }
        report += `\n`;
      }
    });
  }
  
  if (analysis.attachments.length > 0) {
    report += `## Attachments\n`;
    analysis.attachments.forEach(attachment => {
      report += `- **${attachment.filename}**\n`;
      report += `  - MD5: ${attachment.md5}\n`;
      report += `  - SHA1: ${attachment.sha1}\n`;
      report += `  - SHA256: ${attachment.sha256}\n\n`;
    });
  }
  
  report += `## Conclusion\n`;
  if (analysis.anomalies.length > 0) {
    report += `This email has security issues that require attention. `;
    report += `Review the detected anomalies before proceeding.\n`;
  } else {
    report += `This email appears to be safe based on the security analysis.\n`;
  }
  
  return report;
};

export const parseEnhancedEmail = async (
  emailContent: string, 
  filename: string
): Promise<EnhancedEmailAnalysis> => {
  try {
    // Get basic header analysis
    const headerAnalysis = await analyzeEmailHeaders(emailContent, filename);
    
    // Get detailed headers
    const headers = getHeaders(emailContent, true);
    
    // Get links with analysis
    const links = await getLinks(emailContent, true);
    
    // Get attachments
    const attachments = getAttachments(emailContent);
    
    // Get phishing analysis from backend
    const phishingAnalysis = await analyzePhishing(emailContent);
    
    // Extract basic links array for compatibility
    const linksArray = Object.values(links.data);
    
    // Build link analysis array
    const linkAnalysis: LinkAnalysis[] = linksArray.map((url, index) => {
      const linkIndex = String(index + 1);
      return {
        url,
        virustotal: links.reports[linkIndex]?.VirusTotal,
        urlscan: links.reports[linkIndex]?.URLScan,
        investigation: links.investigation[linkIndex] || {
          virustotal: `https://www.virustotal.com/gui/search/${url}`,
          urlscan: `https://urlscan.io/search/#${url}`
        }
      };
    });

    // Build investigation data
    const investigation: InvestigationData = {};
    if (headers.investigation['Spoof Check']) {
      investigation.spoofCheck = {
        replyTo: headers.investigation['Spoof Check']['Reply-To'],
        from: headers.investigation['Spoof Check']['From'],
        conclusion: headers.investigation['Spoof Check']['Conclusion']
      };
    }
    if (headers.investigation['X-Sender-Ip']) {
      investigation.senderIp = {
        virustotal: headers.investigation['X-Sender-Ip']['Virustotal'],
        abuseipdb: headers.investigation['X-Sender-Ip']['Abuseipdb']
      };
    }

    // Add phishing-related anomalies
    const enhancedAnomalies = [...headerAnalysis.anomalies];
    if (phishingAnalysis) {
      if (phishingAnalysis.risk_level === 'High') {
        enhancedAnomalies.push(`High-risk phishing detected (Score: ${phishingAnalysis.risk_score})`);
      } else if (phishingAnalysis.risk_level === 'Medium') {
        enhancedAnomalies.push(`Medium-risk phishing detected (Score: ${phishingAnalysis.risk_score})`);
      } else if (phishingAnalysis.risk_level === 'Low') {
        enhancedAnomalies.push(`Low-risk phishing indicators (Score: ${phishingAnalysis.risk_score})`);
      }
      
      // Add specific high-risk keywords as anomalies
      if (phishingAnalysis.high_risk_keywords.length > 0) {
        enhancedAnomalies.push(`High-risk keywords: ${phishingAnalysis.high_risk_keywords.slice(0, 3).join(', ')}`);
      }
    }

    // Extract email subject and body for model readability
    const { subject, bodyText } = extractEmailBody(emailContent);

    // Generate AI report using Ollama (include body/subject)
    const aiReport = await generateOllamaReport({
      filename,
      headers: headers.data,
      links: linksArray,
      attachments,
      route: headerAnalysis.route,
      sender_email: headerAnalysis.sender_email,
      sender_domain: headerAnalysis.sender_domain,
      origin_ip: headerAnalysis.origin_ip,
      spf_result: headerAnalysis.spf_result,
      dkim_result: headerAnalysis.dkim_result,
      dmarc_result: headerAnalysis.dmarc_result,
      anomalies: enhancedAnomalies,
      linkAnalysis,
      headerAnalysis: headers,
      investigation,
      subject,
      emailBody: bodyText
    });

    // Generate short summary for DB and quick display
    const shortSummary = await generateShortSummary({
      filename,
      headers: headers.data,
      links: linksArray,
      attachments,
      route: headerAnalysis.route,
      sender_email: headerAnalysis.sender_email,
      sender_domain: headerAnalysis.sender_domain,
      origin_ip: headerAnalysis.origin_ip,
      spf_result: headerAnalysis.spf_result,
      dkim_result: headerAnalysis.dkim_result,
      dmarc_result: headerAnalysis.dmarc_result,
      anomalies: enhancedAnomalies,
      linkAnalysis,
      headerAnalysis: headers,
      investigation,
      aiReport,
      phishingAnalysis,
      subject,
      emailBody: bodyText
    });

    return {
      filename,
      headers: headers.data,
      links: linksArray,
      attachments,
      route: headerAnalysis.route,
      sender_email: headerAnalysis.sender_email,
      sender_domain: headerAnalysis.sender_domain,
      origin_ip: headerAnalysis.origin_ip,
      spf_result: headerAnalysis.spf_result,
      dkim_result: headerAnalysis.dkim_result,
      dmarc_result: headerAnalysis.dmarc_result,
      anomalies: enhancedAnomalies,
      linkAnalysis,
      headerAnalysis: headers,
      investigation,
      aiReport,
      phishingAnalysis,
      shortSummary,
      subject,
      emailBody: bodyText
    };
  } catch (error) {
    throw new Error(`Enhanced email parsing failed: ${error}`);
  }
};
