// Email parsing utilities for analyzing email headers and content

export interface EmailAnalysis {
  filename: string;
  headers: Record<string, string>;
  links: string[];
  attachments: string[];
  route: Array<{
    hop: number;
    ip: string;
    geolocation?: {
      city?: string;
      country?: string;
      error?: string;
    };
  }>;
  sender_email?: string;
  sender_domain: string;
  origin_ip: string;
  spf_result: string;
  dkim_result: string;
  dmarc_result: string;
  anomalies: string[];
}

const BRACKETED_IPV4_REGEX = /\[(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\]/;
const ANY_IPV4_REGEX = /(\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b)/g;
const EMAIL_REGEX = /["']?([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})["']?/;
const LINK_REGEX = /https?:\/\/[^\s<>"\']*/g;

export const parseEmailHeaders = (emailContent: string): Record<string, string> => {
  const headers: Record<string, string> = {};
  const lines = emailContent.split('\n');
  let currentHeader = '';
  let currentValue = '';
  let receivedCount = 0;

  for (const line of lines) {
    if (line === '' || line === '\r') {
      // End of headers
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
      // Continuation of previous header
      currentValue += ' ' + line.trim();
    } else {
      // New header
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

  // Add the last header if exists
  if (currentHeader) {
    const headerKey = currentHeader.toLowerCase();
    if (headerKey === 'received') {
      receivedCount += 1;
      headers[`received-${receivedCount}`] = currentValue.trim();
    } else {
      headers[headerKey] = currentValue.trim();
    }
  }

  return headers;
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
  // Prefer bracketed IP if present
  const bracketed = header.match(BRACKETED_IPV4_REGEX);
  if (bracketed && bracketed[1] && !isPrivateIPv4(bracketed[1])) return bracketed[1];

  // Fallback: scan any IPv4 in header and pick first public
  const matches = header.match(ANY_IPV4_REGEX) || [];
  for (const candidate of matches) {
    if (!isPrivateIPv4(candidate)) return candidate;
  }
  // If none public, return the first found or null
  return matches[0] || null;
};

export const extractLinks = (emailContent: string): string[] => {
  const links = emailContent.match(LINK_REGEX) || [];
  // Remove duplicates and filter out empty strings
  return Array.from(new Set(links.filter(link => link.length > 0)));
};

export const extractAttachments = (emailContent: string): string[] => {
  const attachments: string[] = [];
  const contentDispositionRegex = /Content-Disposition:\s*attachment;\s*filename=["']?([^"'\n\r]+)["']?/gi;
  
  let match;
  while ((match = contentDispositionRegex.exec(emailContent)) !== null) {
    attachments.push(match[1].trim());
  }
  
  return attachments;
};

export const checkSpfResult = (headers: Record<string, string>): string => {
  const authResults = headers['authentication-results'] || '';
  const receivedSpf = headers['received-spf'] || '';
  
  if (authResults.toLowerCase().includes('spf=pass') || 
      receivedSpf.toLowerCase().includes('spf=pass')) {
    return 'pass';
  }
  
  return 'fail or not present';
};

export const checkDkimResult = (headers: Record<string, string>): string => {
  const authResults = headers['authentication-results'] || '';
  
  if (authResults.toLowerCase().includes('dkim=pass')) {
    return 'pass';
  }
  
  return 'fail or not present';
};

export const checkDmarcResult = (headers: Record<string, string>): string => {
  const authResults = headers['authentication-results'] || '';
  const arcAuthResults = headers['arc-authentication-results'] || '';
  
  if (authResults.toLowerCase().includes('dmarc=pass') || 
      arcAuthResults.toLowerCase().includes('dmarc=pass')) {
    return 'pass';
  }
  
  return 'fail or not present';
};

export const analyzeRoute = (headers: Record<string, string>): Array<{
  hop: number;
  ip: string;
  geolocation?: { city?: string; country?: string; error?: string };
}> => {
  const receivedEntries: Array<{ idx: number; value: string }> = [];
  // Collect numbered Received headers in order
  for (const [key, value] of Object.entries(headers)) {
    if (key === 'received') {
      // Treat as latest if unnumbered
      receivedEntries.push({ idx: Number.MAX_SAFE_INTEGER, value });
    } else if (key.startsWith('received-')) {
      const n = parseInt(key.split('-')[1], 10);
      if (!isNaN(n)) receivedEntries.push({ idx: n, value });
    }
  }
  receivedEntries.sort((a, b) => a.idx - b.idx);

  const route = [] as Array<{ hop: number; ip: string; geolocation?: { city?: string; country?: string; error?: string } }>;
  for (let i = 0; i < receivedEntries.length; i++) {
    const ip = extractIpFromReceived(receivedEntries[i].value);
    if (ip) {
      route.push({
        hop: i + 1,
        ip,
        geolocation: { error: 'Geolocation service not available' },
      });
    }
  }
  return route;
};

export const detectAnomalies = (
  headers: Record<string, string>,
  spfResult: string,
  dkimResult: string,
  dmarcResult: string,
  links: string[]
): string[] => {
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
  
  // Check for missing Received headers
  const hasReceivedHeaders = Object.keys(headers).some(key => 
    key === 'received' || key.startsWith('received')
  );
  
  if (!hasReceivedHeaders) {
    anomalies.push('No Received headers found (suspicious)');
  }
  
  // Check for suspicious links
  const suspiciousDomains = ['aclmails.in', 'bit.ly', 'tinyurl.com'];
  for (const link of links) {
    for (const domain of suspiciousDomains) {
      if (link.includes(domain)) {
        anomalies.push(`Suspicious link detected: ${link}`);
        break;
      }
    }
  }
  
  // Check for reply-to spoofing
  const replyTo = headers['reply-to'];
  const from = headers['from'];
  
  if (replyTo && from) {
    const replyToEmail = replyTo.match(EMAIL_REGEX)?.[0];
    const fromEmail = from.match(EMAIL_REGEX)?.[0];
    
    if (replyToEmail && fromEmail && replyToEmail !== fromEmail) {
      anomalies.push('Reply-To address differs from From address (possible spoofing)');
    }
  }
  
  return anomalies;
};

export const parseEmail = (emailContent: string, filename: string): EmailAnalysis => {
  const headers = parseEmailHeaders(emailContent);
  const links = extractLinks(emailContent);
  const attachments = extractAttachments(emailContent);
  
  const fromHeader = headers['from'] || '';
  let senderEmail = (fromHeader.match(EMAIL_REGEX)?.[1] || '').trim();

  // Detect Gmail-style forwarded message block and prefer original sender inside it
  // Looks like: "---------- Forwarded message ---------\nFrom: Name <email@domain>\n..."
  try {
    const fwdBlockRegex = /Forwarded message[\s\S]*?\nFrom:\s*[^\n]*?<([^>]+)>/i;
    const m1 = emailContent.match(fwdBlockRegex);
    if (m1 && m1[1]) {
      const forwardedEmail = m1[1].trim();
      if (forwardedEmail && forwardedEmail.includes('@')) {
        senderEmail = forwardedEmail;
      }
    } else {
      // Fallback: any "From: ... <email>" occurring later in the body (common in forwards)
      const anyFromInBody = emailContent.match(/\nFrom:\s*[^\n]*?<([^>]+)>/i);
      if (anyFromInBody && anyFromInBody[1] && anyFromInBody[1].includes('@')) {
        // Use only if differs from envelope from (helps when user forwarded via Gmail)
        const candidate = anyFromInBody[1].trim();
        if (candidate && candidate !== senderEmail) {
          senderEmail = candidate;
        }
      }
    }
  } catch {
    // Ignore parsing errors for forwarded detection
  }
  const senderDomain = senderEmail.includes('@')
    ? senderEmail.split('@').pop() || 'unknown'
    : 'unknown';
  
  const route = analyzeRoute(headers);
  // Originating IP is the earliest hop (last in the route list)
  const originIp = route.length > 0 ? route[route.length - 1].ip : 'unknown';
  
  const spfResult = checkSpfResult(headers);
  const dkimResult = checkDkimResult(headers);
  const dmarcResult = checkDmarcResult(headers);
  
  const anomalies = detectAnomalies(headers, spfResult, dkimResult, dmarcResult, links);
  
  return {
    filename,
    headers,
    links,
    attachments,
    route,
    sender_email: senderEmail || 'unknown',
    sender_domain: senderDomain,
    origin_ip: originIp,
    spf_result: spfResult,
    dkim_result: dkimResult,
    dmarc_result: dmarcResult,
    anomalies
  };
};