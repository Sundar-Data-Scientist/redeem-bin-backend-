import os
import time
import json
import subprocess
import hashlib
import secrets
from io import BytesIO
from urllib.parse import quote_plus
from typing import Optional, Dict, List
from datetime import datetime, timedelta

import pandas as pd
import requests
import psycopg2
from sqlalchemy import create_engine
from fastapi import FastAPI, HTTPException, BackgroundTasks, UploadFile, File, Form, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, EmailStr
from pprint import pprint
import jwt
try:
    from zapv2 import ZAPv2
except ImportError:
    try:
        from zap import ZAP as ZAPv2
    except ImportError:
        print("Warning: ZAP library not found. Install python-owasp-zap-v2.4 or zapv2")
        ZAPv2 = None
from dotenv import load_dotenv

# PDF (Report)
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak
from reportlab.lib.enums import TA_CENTER
import re
import smtplib
import ssl as _ssl
from email.message import EmailMessage
import os

# =========================
# PDF Builder
# =========================
def build_pdf_from_report(report_text: str, title: str) -> bytes:
    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, title=title)
    styles = getSampleStyleSheet()
    story = []
    
    # Title
    story.append(Paragraph(f"<b>{title}</b>", styles['Title']))
    story.append(Spacer(1, 12))
    
    # Report content
    lines = report_text.split('\n')
    for line in lines:
        if line.strip():
            story.append(Paragraph(line, styles['Normal']))
        else:
            story.append(Spacer(1, 6))
    
    doc.build(story)
    pdf_bytes = buf.getvalue()
    buf.close()
    return pdf_bytes

def build_ai_pdf_report(report_text: str, title: str, scan_date: str) -> bytes:
    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, title=title, 
                           leftMargin=72, rightMargin=72, topMargin=72, bottomMargin=72)
    styles = getSampleStyleSheet()
    
    # Create custom styles
    heading_style = ParagraphStyle(
        'CustomHeading',
        parent=styles['Heading1'],
        fontSize=14,
        spaceAfter=12,
        textColor=colors.darkblue,
        fontName='Helvetica-Bold'
    )
    
    subheading_style = ParagraphStyle(
        'CustomSubHeading',
        parent=styles['Heading2'],
        fontSize=12,
        spaceAfter=8,
        textColor=colors.darkred,
        fontName='Helvetica-Bold'
    )
    
    important_style = ParagraphStyle(
        'Important',
        parent=styles['Normal'],
        fontSize=10,
        fontName='Helvetica-Bold',
        textColor=colors.darkgreen
    )
    
    story = []
    
    # Header
    story.append(Paragraph(f"<b>AI Security Analysis Report</b>", styles['Title']))
    story.append(Spacer(1, 12))
    story.append(Paragraph(f"<b>Scan Title:</b> {title}", styles['Normal']))
    if scan_date:
        from datetime import datetime
        try:
            date_obj = datetime.fromisoformat(scan_date.replace('Z', '+00:00'))
            formatted_date = date_obj.strftime('%Y-%m-%d %H:%M:%S UTC')
        except:
            formatted_date = scan_date
        story.append(Paragraph(f"<b>Generated:</b> {formatted_date}", styles['Normal']))
    story.append(Paragraph(f"<b>AI Model:</b> Ollama (llama3:8b)", styles['Normal']))
    story.append(Spacer(1, 20))
    
    # Process report content with formatting
    lines = report_text.split('\n')
    for line in lines:
        line = line.strip()
        if not line:
            story.append(Spacer(1, 6))
            continue
            
        # Remove asterisk symbols
        line = line.replace('*', '').strip()
        if not line:
            story.append(Spacer(1, 6))
            continue
            
        # Main headings (sections) - expanded patterns
        if (line.lower().startswith(('executive summary', 'key findings', 'detailed findings', 
                                   'risk distribution', 'business impact', 'action plan', 
                                   'conclusion', 'recommendations', 'summary', 'overview', 
                                   'analysis', 'assessment', 'findings', 'threats', 'risks',
                                   'security status', 'vulnerability analysis', 'threat assessment',
                                   'mitigation', 'remediation', 'next steps', 'priorities',
                                   'impact analysis', 'risk assessment', 'security recommendations')) 
            and (line.endswith(':') or line.endswith('.'))):
            story.append(Spacer(1, 12))
            story.append(Paragraph(f"<b>{line}</b>", heading_style))
            continue
            
        # Numbered sections and bullet points
        if re.match(r'^[1-9]\d*\.\s', line) or line.startswith(('-', '•')):
            story.append(Spacer(1, 8))
            story.append(Paragraph(f"<b>{line}</b>", subheading_style))
            continue
            
        # Important keywords and phrases
        if any(keyword in line.upper() for keyword in ['CRITICAL', 'HIGH RISK', 'VULNERABILITY', 
                                                      'RECOMMENDATION', 'IMMEDIATE ACTION', 'PRIORITY',
                                                      'URGENT', 'SEVERE', 'EXPLOIT', 'PATCH', 'UPDATE',
                                                      'FIX', 'SECURE', 'MONITOR', 'REVIEW', 'IMPLEMENT']):
            story.append(Paragraph(f"<b>{line}</b>", important_style))
            continue
            
        # Regular text
        story.append(Paragraph(line, styles['Normal']))
    
    doc.build(story)
    pdf_bytes = buf.getvalue()
    buf.close()
    return pdf_bytes

# =========================
# Environment / Config
# =========================
load_dotenv()

app = FastAPI(title="Vulnerability Scanner API", version="1.0.0")

# CORS middleware (configurable via env ALLOW_ORIGINS="https://app.example.com,https://www.example.com")
_cors_env = os.getenv("ALLOW_ORIGINS", "http://localhost:8080,http://127.0.0.1:8080")
_origins = [o.strip() for o in _cors_env.split(",") if o.strip()]
if _origins == ["*"]:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
else:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )



# Configuration from environment
ZAP_URL = os.getenv('ZAP_URL', 'http://127.0.0.1:8081')
API_KEY = os.getenv('ZAP_API_KEY', 'fasrsfrhfjgssmk34nvn5j2he7')

# External API Keys for Email Analysis
VIRUSTOTAL_API_KEY = os.getenv('VIRUSTOTAL_API_KEY')
URLSCAN_API_KEY = os.getenv('URLSCAN_API_KEY')

# PostgreSQL Configuration
DB_CONFIG = {
    'dbname': os.getenv('DB_NAME', 'mydb'),
    'user': os.getenv('DB_USER', 'postgres'),
    'password': os.getenv('DB_PASSWORD', 'Sundar@1506'),
    'host': os.getenv('DB_HOST', 'localhost'),
    'port': os.getenv('DB_PORT', '5432'),
    'connect_timeout': 10
}

password = quote_plus(DB_CONFIG["password"])
DB_URL = f"postgresql://{DB_CONFIG['user']}:{password}@{DB_CONFIG['host']}:{DB_CONFIG['port']}/{DB_CONFIG['dbname']}"
engine = create_engine(DB_URL)

# Global scan status storage
scan_status = {}

# =========================
# Authentication Configuration
# =========================
JWT_SECRET = os.getenv('JWT_SECRET', 'your-secret-key-change-in-production')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

security = HTTPBearer()

# =========================
# Pydantic Models
# =========================
class UserSignup(BaseModel):
    username: str
    email: EmailStr
    password: str
    repeat_password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: int
    username: str
    email: str
    created_at: datetime

class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse

class ScanRequest(BaseModel):
    target: str
    title: str
    scan_type: str = "web"

class ScanStatus(BaseModel):
    scan_id: str
    status: str
    progress: int
    message: str
    results: Optional[Dict] = None

class VulnerabilityResult(BaseModel):
    id: int
    severity: str
    title: str
    description: str
    cvss: float
    location: str
    recommendation: str

class EmailAnalysisRequest(BaseModel):
    content: str
    filename: str

class LinkAnalysisRequest(BaseModel):
    url: str

class EmailAnalysisRequest(BaseModel):
    content: str
    filename: str

# =========================
# Authentication Helpers
# =========================
def hash_password(password: str) -> str:
    """Hash a password using SHA-256"""
    return hashlib.sha256(password.encode()).hexdigest()

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a password against its hash"""
    return hash_password(plain_password) == hashed_password

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    """Create a JWT access token"""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(hours=JWT_EXPIRATION_HOURS)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, JWT_SECRET, algorithm=JWT_ALGORITHM)
    return encoded_jwt

def verify_token(token: str) -> Optional[dict]:
    """Verify and decode a JWT token"""
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        return None
    except jwt.JWTError:
        return None

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    """Get current user from JWT token"""
    token = credentials.credentials
    payload = verify_token(token)
    if payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    user_id = payload.get("sub")
    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    # Get user from database
    conn = get_db_connection()
    if not conn:
        raise HTTPException(status_code=500, detail="Database connection failed")
    
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT id, username, email, created_at FROM users WHERE id = %s", (user_id,))
            user_data = cur.fetchone()
            if user_data is None:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="User not found",
                    headers={"WWW-Authenticate": "Bearer"},
                )
            return {
                "id": user_data[0],
                "username": user_data[1],
                "email": user_data[2],
                "created_at": user_data[3]
            }
    finally:
        conn.close()

# =========================
# DB Helpers
# =========================
def get_db_connection(max_retries=3, delay=2):
    for attempt in range(max_retries):
        try:
            return psycopg2.connect(**DB_CONFIG)
        except Exception as e:
            if attempt < max_retries - 1:
                time.sleep(delay)
            else:
                return None

def init_db():
    conn = get_db_connection()
    if not conn:
        return False
    try:
        with conn.cursor() as cur:
            # Create users table
            cur.execute("""
                CREATE TABLE IF NOT EXISTS users (
                    id SERIAL PRIMARY KEY,
                    username VARCHAR(100) UNIQUE NOT NULL,
                    email VARCHAR(255) UNIQUE NOT NULL,
                    password_hash VARCHAR(255) NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            """)
            
            # Create scan_results table
            cur.execute("""
                CREATE TABLE IF NOT EXISTS scan_results (
                    id SERIAL PRIMARY KEY,
                    scan_date TIMESTAMP NOT NULL,
                    title TEXT,
                    critical INTEGER DEFAULT 0,
                    high INTEGER DEFAULT 0,
                    medium INTEGER DEFAULT 0,
                    low INTEGER DEFAULT 0,
                    informational INTEGER DEFAULT 0,
                    risk_level VARCHAR(50),
                    vulnerability TEXT,
                    url TEXT,
                    description TEXT,
                    confidence VARCHAR(50),
                    user_email VARCHAR(255)
                );
            """)
            
            # Add user_email column if it doesn't exist (for existing databases)
            try:
                cur.execute("ALTER TABLE scan_results ADD COLUMN IF NOT EXISTS user_email VARCHAR(255);")
            except Exception:
                # Column might already exist, ignore error
                pass
            
            # Create scan_summary table
            cur.execute("""
                CREATE TABLE IF NOT EXISTS scan_summary (
                    id SERIAL PRIMARY KEY,
                    scan_date TIMESTAMP NOT NULL,
                    title TEXT,
                    critical INTEGER DEFAULT 0,
                    high INTEGER DEFAULT 0,
                    medium INTEGER DEFAULT 0,
                    low INTEGER DEFAULT 0,
                    informational INTEGER DEFAULT 0,
                    report TEXT,
                    user_email VARCHAR(255)
                );
            """)
            
            # Add user_email column if it doesn't exist (for existing databases)
            try:
                cur.execute("ALTER TABLE scan_summary ADD COLUMN IF NOT EXISTS user_email VARCHAR(255);")
            except Exception:
                # Column might already exist, ignore error
                pass
            
            # Create voice_analysis table
            cur.execute("""
                CREATE TABLE IF NOT EXISTS voice_analysis (
                    id SERIAL PRIMARY KEY,
                    analysis_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    filename VARCHAR(255) NOT NULL,
                    alert_message TEXT,
                    risk_assessment_score DECIMAL(5,4),
                    transcribed_text TEXT,
                    language_info VARCHAR(100),
                    detected_keywords TEXT,
                    user_email VARCHAR(255)
                );
            """)
            
            # Add user_email column if it doesn't exist (for existing databases)
            try:
                cur.execute("ALTER TABLE voice_analysis ADD COLUMN IF NOT EXISTS user_email VARCHAR(255);")
            except Exception:
                # Column might already exist, ignore error
                pass
            
            # Create email_analysis table
            cur.execute("""
                CREATE TABLE IF NOT EXISTS email_analysis (
                    id SERIAL PRIMARY KEY,
                    analysis_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    filename VARCHAR(255) NOT NULL,
                    sender_domain VARCHAR(255),
                    origin_ip VARCHAR(45),
                    delivered_to VARCHAR(255),
                    system_verdict VARCHAR(100),
                    ai_report TEXT,
                    user_email VARCHAR(255)
                );
            """)
            
            # Create enhanced_email_analysis table for detailed analysis
            cur.execute("""
                CREATE TABLE IF NOT EXISTS enhanced_email_analysis (
                    id SERIAL PRIMARY KEY,
                    analysis_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    filename VARCHAR(255) NOT NULL,
                    sender_domain VARCHAR(255),
                    origin_ip VARCHAR(45),
                    spf_result VARCHAR(50),
                    dkim_result VARCHAR(50),
                    dmarc_result VARCHAR(50),
                    system_verdict VARCHAR(100),
                    ai_report TEXT,
                    ai_report_status VARCHAR(50),
                    ai_model VARCHAR(100),
                    anomalies TEXT,
                    links_count INTEGER DEFAULT 0,
                    attachments_count INTEGER DEFAULT 0,
                    route_hops INTEGER DEFAULT 0,
                    user_email VARCHAR(255),
                    phishing_risk_level VARCHAR(50),
                    phishing_risk_score INTEGER DEFAULT 0,
                    phishing_confidence DECIMAL(5,2) DEFAULT 0.0,
                    phishing_high_risk_keywords TEXT,
                    phishing_medium_risk_keywords TEXT,
                    phishing_low_risk_keywords TEXT
                );
            """)
            
            # Add user_email column if it doesn't exist (for existing databases)
            try:
                cur.execute("ALTER TABLE email_analysis ADD COLUMN IF NOT EXISTS user_email VARCHAR(255);")
            except Exception:
                # Column might already exist, ignore error
                pass
            
            # Add phishing analysis columns if they don't exist (for existing databases)
            try:
                cur.execute("ALTER TABLE enhanced_email_analysis ADD COLUMN IF NOT EXISTS phishing_risk_level VARCHAR(50);")
                cur.execute("ALTER TABLE enhanced_email_analysis ADD COLUMN IF NOT EXISTS phishing_risk_score INTEGER DEFAULT 0;")
                cur.execute("ALTER TABLE enhanced_email_analysis ADD COLUMN IF NOT EXISTS phishing_confidence DECIMAL(5,2) DEFAULT 0.0;")
                cur.execute("ALTER TABLE enhanced_email_analysis ADD COLUMN IF NOT EXISTS phishing_high_risk_keywords TEXT;")
                cur.execute("ALTER TABLE enhanced_email_analysis ADD COLUMN IF NOT EXISTS phishing_medium_risk_keywords TEXT;")
                cur.execute("ALTER TABLE enhanced_email_analysis ADD COLUMN IF NOT EXISTS phishing_low_risk_keywords TEXT;")
            except Exception:
                # Columns might already exist, ignore error
                pass
            
            conn.commit()
        return True
    except Exception as e:
        print(f"Error initializing database: {e}")
        return False
    finally:
        conn.close()

def save_scan_results(alerts, counts, scan_date, title, report_text, user_email=None):
    conn = get_db_connection()
    if not conn:
        return
    try:
        with conn.cursor() as cur:
            # Save summary
            cur.execute("""
                INSERT INTO scan_summary (
                    scan_date, title, critical, high, medium, low, informational, report, user_email
                )
                VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)
                RETURNING id
            """, (
                scan_date, title,
                counts.get("Critical", 0),
                counts.get("High", 0),
                counts.get("Medium", 0),
                counts.get("Low", 0),
                counts.get("Informational", 0),
                report_text,
                user_email
            ))
            summary_id = cur.fetchone()[0]
            
            # Save individual vulnerability details
            for alert in alerts:
                # Extract confidence from different possible fields
                confidence = "Unknown"
                if "confidence" in alert and alert["confidence"]:
                    confidence = alert["confidence"]
                elif "riskdesc" in alert:
                    # Sometimes confidence is in riskdesc like "High (Medium)"
                    risk_desc = alert["riskdesc"]
                    if "(" in risk_desc and ")" in risk_desc:
                        confidence = risk_desc.split("(")[1].split(")")[0]
                
                cur.execute("""
                    INSERT INTO scan_results (
                        scan_date, title, risk_level, vulnerability, url, description, confidence, user_email
                    )
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s)
                """, (
                    scan_date, title,
                    alert.get("risk", "Informational"),
                    alert.get("name", "Unknown"),
                    alert.get("url", ""),
                    alert.get("description", ""),
                    confidence,
                    user_email
                ))
        conn.commit()
        print(f"Saved scan results to database: {len(alerts)} vulnerabilities")
    except Exception as e:
        print(f"Error saving scan results: {e}")
        conn.rollback()
    finally:
        conn.close()

def save_voice_analysis_results(filename: str, alert_message: str, risk_score: float, 
                               transcribed_text: str, language_info: str, 
                               detected_keywords: str, user_email: str):
    """Save voice analysis results to database"""
    conn = get_db_connection()
    if not conn:
        return False
    try:
        with conn.cursor() as cur:
            cur.execute("""
                INSERT INTO voice_analysis (
                    filename, alert_message, risk_assessment_score, 
                    transcribed_text, language_info, detected_keywords, user_email
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                RETURNING id
            """, (
                filename, alert_message, risk_score, 
                transcribed_text, language_info, detected_keywords, user_email
            ))
            analysis_id = cur.fetchone()[0]
            conn.commit()
            print(f"Saved voice analysis to database: {analysis_id}")
            return True
    except Exception as e:
        print(f"Error saving voice analysis: {e}")
        conn.rollback()
        return False
    finally:
        conn.close()

def save_email_analysis_results(filename: str, sender_domain: str, origin_ip: str,
                               delivered_to: str, system_verdict: str, 
                               ai_report: str, user_email: str):
    """Save email analysis results to database"""
    conn = get_db_connection()
    if not conn:
        return False
    try:
        with conn.cursor() as cur:
            cur.execute("""
                INSERT INTO email_analysis (
                    filename, sender_domain, origin_ip, delivered_to, 
                    system_verdict, ai_report, user_email
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                RETURNING id
            """, (
                filename, sender_domain, origin_ip, delivered_to, 
                system_verdict, ai_report, user_email
            ))
            analysis_id = cur.fetchone()[0]
            conn.commit()
            print(f"Saved email analysis to database: {analysis_id}")
            return True
    except Exception as e:
        print(f"Error saving email analysis: {e}")
        conn.rollback()
        return False
    finally:
        conn.close()

def save_enhanced_email_analysis_results(
    filename: str, 
    sender_domain: str, 
    origin_ip: str,
    spf_result: str,
    dkim_result: str,
    dmarc_result: str,
    system_verdict: str, 
    ai_report: str,
    ai_report_status: str,
    ai_model: str,
    short_summary: str,
    anomalies: list,
    links_count: int,
    attachments_count: int,
    route_hops: int,
    user_email: str,
    phishing_risk_level: str = None,
    phishing_risk_score: int = 0,
    phishing_confidence: float = 0.0,
    phishing_high_risk_keywords: list = None,
    phishing_medium_risk_keywords: list = None,
    phishing_low_risk_keywords: list = None
):
    """Save enhanced email analysis results to database"""
    conn = get_db_connection()
    if not conn:
        return False
    try:
        with conn.cursor() as cur:
            # Convert lists to text
            anomalies_text = ', '.join(anomalies) if anomalies else ''
            high_risk_text = ', '.join(phishing_high_risk_keywords) if phishing_high_risk_keywords else ''
            medium_risk_text = ', '.join(phishing_medium_risk_keywords) if phishing_medium_risk_keywords else ''
            low_risk_text = ', '.join(phishing_low_risk_keywords) if phishing_low_risk_keywords else ''

            try:
                # Attempt with ai_short_summary column
                cur.execute("""
                    INSERT INTO enhanced_email_analysis (
                        filename, sender_domain, origin_ip, spf_result, dkim_result, dmarc_result,
                        system_verdict, ai_report, ai_report_status, ai_model, ai_short_summary, anomalies,
                        links_count, attachments_count, route_hops, user_email,
                        phishing_risk_level, phishing_risk_score, phishing_confidence,
                        phishing_high_risk_keywords, phishing_medium_risk_keywords, phishing_low_risk_keywords
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    RETURNING id
                """, (
                    filename, sender_domain, origin_ip, spf_result, dkim_result, dmarc_result,
                    system_verdict, ai_report, ai_report_status, ai_model, short_summary, anomalies_text,
                    links_count, attachments_count, route_hops, user_email,
                    phishing_risk_level, phishing_risk_score, phishing_confidence,
                    high_risk_text, medium_risk_text, low_risk_text
                ))
            except Exception as insert_err_primary:
                print(f"Insert with ai_short_summary failed (retry with short_summary): {insert_err_primary}")
                conn.rollback()
                try:
                    # Attempt with short_summary column
                    cur.execute("""
                        INSERT INTO enhanced_email_analysis (
                            filename, sender_domain, origin_ip, spf_result, dkim_result, dmarc_result,
                            system_verdict, ai_report, ai_report_status, ai_model, short_summary, anomalies,
                            links_count, attachments_count, route_hops, user_email,
                            phishing_risk_level, phishing_risk_score, phishing_confidence,
                            phishing_high_risk_keywords, phishing_medium_risk_keywords, phishing_low_risk_keywords
                        )
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                        RETURNING id
                    """, (
                        filename, sender_domain, origin_ip, spf_result, dkim_result, dmarc_result,
                        system_verdict, ai_report, ai_report_status, ai_model, short_summary, anomalies_text,
                        links_count, attachments_count, route_hops, user_email,
                        phishing_risk_level, phishing_risk_score, phishing_confidence,
                        high_risk_text, medium_risk_text, low_risk_text
                    ))
                except Exception as insert_err_secondary:
                    # Retry without any short summary column
                    print(f"Insert with short_summary failed (retry without summary): {insert_err_secondary}")
                    conn.rollback()
                    cur.execute("""
                        INSERT INTO enhanced_email_analysis (
                            filename, sender_domain, origin_ip, spf_result, dkim_result, dmarc_result,
                            system_verdict, ai_report, ai_report_status, ai_model, anomalies,
                            links_count, attachments_count, route_hops, user_email,
                            phishing_risk_level, phishing_risk_score, phishing_confidence,
                            phishing_high_risk_keywords, phishing_medium_risk_keywords, phishing_low_risk_keywords
                        )
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                        RETURNING id
                    """, (
                        filename, sender_domain, origin_ip, spf_result, dkim_result, dmarc_result,
                        system_verdict, ai_report, ai_report_status, ai_model, anomalies_text,
                        links_count, attachments_count, route_hops, user_email,
                        phishing_risk_level, phishing_risk_score, phishing_confidence,
                        high_risk_text, medium_risk_text, low_risk_text
                    ))

            analysis_id = cur.fetchone()[0]
            conn.commit()
            print(f"Saved enhanced email analysis to database: {analysis_id}")
            return True
    except Exception as e:
        print(f"Error saving enhanced email analysis: {e}")
        conn.rollback()
        return False
    finally:
        conn.close()

# =========================
# AI Report via Ollama
# =========================
def generate_ai_report(alerts, counts, title, scan_date):
    instruction = f"""
System Role:
You are a professional cybersecurity analyst specializing in vulnerability assessments.
Generate a Vulnerability Assessment Report with sections:
1. Executive Summary
2. Key Findings Table
3. Detailed Findings
4. Risk Distribution
5. Business Impact
6. Prioritized Action Plan
7. Conclusion

Context:
Scan Title: {title}
Scan Date: {scan_date}

Counts: {json.dumps(counts, indent=2)}
Alerts: {json.dumps(alerts, indent=2)}
    """

    try:
        result = subprocess.run(
            ["ollama", "run", "llama3:8b"],
            input=instruction.encode("utf-8"),
            capture_output=True
        )
        output = result.stdout.decode("utf-8", errors="ignore").strip()
        if not output:
            return "Report generation returned no content."
        return output
    except Exception as e:
        return f"Error generating report via Ollama: {e}"

def _check_spf_from_headers(auth_results: str, received_spf: str) -> str:
    try:
        ar = (auth_results or '').lower()
        rs = (received_spf or '').lower()
        if 'spf=pass' in ar or 'spf=pass' in rs or 'pass' in rs:
            return 'pass'
        return 'fail or not present'
    except Exception:
        return 'fail or not present'

def _check_dkim_from_headers(auth_results: str) -> str:
    try:
        ar = (auth_results or '').lower()
        if 'dkim=pass' in ar:
            return 'pass'
        return 'fail or not present'
    except Exception:
        return 'fail or not present'

def _check_dmarc_from_headers(auth_results: str, arc_auth_results: str) -> str:
    try:
        ar = (auth_results or '').lower()
        arc = (arc_auth_results or '').lower()
        if 'dmarc=pass' in ar or 'dmarc=pass' in arc:
            return 'pass'
        return 'fail or not present'
    except Exception:
        return 'fail or not present'

def _collect_auth_headers_from_message(msg=None, raw: str | None = None) -> tuple[str, str, str]:
    """Return (authentication_results, received_spf, arc_auth_results) using RFC-compliant parsing.
    Accepts either a parsed email.message.Message (msg) or a raw EML string (raw).
    """
    try:
        from email.parser import BytesParser
        from email.policy import default as default_policy
        if msg is None:
            if raw is None:
                return '', '', ''
            # Parse robustly with policy to unfold headers
            try:
                em = BytesParser(policy=default_policy).parsebytes(raw.encode('utf-8', errors='ignore'))
            except Exception:
                # Fallback to naive manual split
                headers_blob = raw.split('\n\n', 1)[0]
                return headers_blob, headers_blob, headers_blob
        else:
            em = msg
        ar_list = em.get_all('Authentication-Results') or em.get_all('authentication-results') or []
        rs_list = em.get_all('Received-SPF') or em.get_all('received-spf') or []
        arc_list = em.get_all('ARC-Authentication-Results') or em.get_all('arc-authentication-results') or []
        # Join with spaces so substring checks work
        auth_results = ' '.join([str(v) for v in ar_list])
        received_spf = ' '.join([str(v) for v in rs_list])
        arc_auth_results = ' '.join([str(v) for v in arc_list])
        return auth_results, received_spf, arc_auth_results
    except Exception:
        return '', '', ''

def _strip_html(html: str) -> str:
    try:
        import re as _re
        text = _re.sub(r"<style[\s\S]*?</style>", " ", html, flags=_re.IGNORECASE)
        text = _re.sub(r"<script[\s\S]*?</script>", " ", text, flags=_re.IGNORECASE)
        text = _re.sub(r"<[^>]+>", " ", text)
        text = text.replace("&nbsp;", " ").replace("&amp;", "&")
        text = _re.sub(r"\s+", " ", text)
        return text.strip()
    except Exception:
        return html

def _extract_email_subject_body(raw: str):
    try:
        import re as _re
        parts = _re.split(r"\r?\n\r?\n", raw, maxsplit=1)
        headers = parts[0] if parts else ''
        body_part = parts[1] if len(parts) > 1 else ''
        m = _re.search(r"^Subject:\s*(.*)$", headers, flags=_re.IGNORECASE | _re.MULTILINE)
        subject = m.group(1).strip() if m else None
        b = _re.search(r"boundary=\"?([^\"\r\n]+)\"?", headers, flags=_re.IGNORECASE)
        if b:
            boundary = b.group(1)
            for section in _re.split(rf"--{_re.escape(boundary)}", body_part):
                if _re.search(r"Content-Type:\s*text/plain", section, flags=_re.IGNORECASE):
                    content = _re.split(r"\r?\n\r?\n", section, maxsplit=1)
                    text = content[1] if len(content) > 1 else ''
                    return subject, text.strip()
            for section in _re.split(rf"--{_re.escape(boundary)}", body_part):
                if _re.search(r"Content-Type:\s*text/html", section, flags=_re.IGNORECASE):
                    content = _re.split(r"\r?\n\r?\n", section, maxsplit=1)
                    html = content[1] if len(content) > 1 else ''
                    return subject, _strip_html(html)
        if re.search(r"Content-Type:\s*text/html", headers, flags=re.IGNORECASE):
            return subject, _strip_html(body_part)
        return subject, body_part.strip()
    except Exception:
        return None, raw

def generate_body_summary(subject, body):
    try:
        import os
        import requests
        ollama_url = os.getenv('OLLAMA_BASE_URL', 'http://localhost:11434')
        model = os.getenv('OLLAMA_MODEL', 'llama3:8b')
        # Allow tuning timeout via env; default higher to handle cold-starts
        try:
            timeout_primary = float(os.getenv('OLLAMA_TIMEOUT_SECONDS', '45'))
        except Exception:
            timeout_primary = 45.0
        timeout_secondary = max(20.0, timeout_primary - 10.0)

        def _try_generate(snippet: str, timeout_s: float):
            subject_line = f"Subject: {subject}\n" if subject else ''
            prompt = (
                "You summarize the content of an email for the recipient. "
                "Write a concise 1–2 sentence plain-English gist of what the email says or asks. "
                "Do not include any security analysis. No headings.\n\n"
                f"{subject_line}Email content (truncated):\n\"\"\"\n{snippet}\n\"\"\""
            )
            return requests.post(
                f"{ollama_url}/api/generate",
                json={
                    'model': model,
                    'prompt': prompt,
                    'stream': False,
                    'options': {
                        'temperature': 0.1,
                        'top_p': 0.8,
                        'repeat_penalty': 1.1,
                        'max_tokens': 120
                    }
                },
                timeout=timeout_s
            )

        # Attempt 1: longer snippet, longer timeout
        snippet1 = (body or '')[:3000]
        try:
            resp = _try_generate(snippet1, timeout_primary)
            if resp.ok:
                data = resp.json()
                text = (data.get('response') or '').strip()
                if text:
                    return ' '.join(text.split())[:500]
        except Exception as _e:
            print(f"Body summary primary attempt failed: {_e}")

        # Attempt 2: shorter snippet, shorter timeout (more likely to succeed)
        try:
            snippet2 = (body or '')[:1200]
            resp2 = _try_generate(snippet2, timeout_secondary)
            if resp2.ok:
                data2 = resp2.json()
                text2 = (data2.get('response') or '').strip()
                if text2:
                    return ' '.join(text2.split())[:500]
        except Exception as _e2:
            print(f"Body summary secondary attempt failed: {_e2}")
    except Exception as _e:
        print(f"Body summary generation failed: {_e}")
    if subject and body:
        first = body.strip().split('.')[0][:160]
        return f"{subject} — {first}"[:200]
    if subject:
        return subject[:200]
    return (body or 'Email content summary unavailable.')[:200]


# Email Analyzer specific AI report (formatted for EnhancedAnalysisResults.tsx)
def generate_email_ai_report(alerts, counts, title, scan_date):
    """
    Produce an email-specific AI report with EXACT headings expected by EnhancedAnalysisResults.tsx.
    Must begin with the title 'Email Analysis' and include numbered sections 1..6 as below.
    Risk Assessment must include: "Risk Score: X% (Level: Y)".
    """
    instruction = f"""
System Role:
You are a professional email security analyst. Produce a concise markdown report for a single email.

ABSOLUTE OUTPUT FORMAT (start exactly with these two lines before sections):
AI Security Analysis Report
Analysis for: {{sender_domain}}
Security Report: {{from_address}}

Then continue with the main title exactly as 'Email Analysis' so the UI can transform it:
Email Analysis

Required Sections (use exactly these headings with numbers so the UI formats them):
1. Executive Summary
2. Risk Assessment
3. Key Security Findings
4. Recommendations for Further Investigation
5. Overall Verdict
6. Final Recommendation

Guidance:
- In Risk Assessment section, ALWAYS include "Risk Score: {counts.get('risk_score', 0)}% (Level: {counts.get('risk_level', 'Unknown')})"
- Summarize SPF/DKIM/DMARC status, number of links, VirusTotal hits, URLScan hits
- Keep clear bullets, no code blocks, 250-400 words total
- Keep strictly to the headings above with exact numbering (1., 2., 3., 4., 5., 6.)
- Use uppercase verdict names where appropriate (e.g., SAFE, SUSPICIOUS, MALICIOUS)

Context:
Email Subject: {title}
Analysis Time: {scan_date}
Sender Domain (best-effort): {counts.get('sender_domain', '')}
From Address (best-effort): {next((a.split(':',1)[1] for a in alerts if a.startswith('From:')), '')}
Telemetry Counts: {json.dumps(counts, indent=2)}
Alerts/Signals: {json.dumps(alerts, indent=2)}

Instructions to fill placeholders:
- Replace {{sender_domain}} with the Sender Domain (or the email domain if not present)
- Replace {{from_address}} with the full From address (if available)
"""

    try:
        result = subprocess.run(
            ["ollama", "run", "llama3:8b"],
            input=instruction.encode("utf-8"),
            capture_output=True
        )
        output = result.stdout.decode("utf-8", errors="ignore").strip()
        if not output:
            # Fallback with exact section headers
            risk_score = counts.get('risk_score', 0)
            risk_level = counts.get('risk_level', 'Unknown')
            spf = alerts and next((a.split(":")[1] for a in alerts if a.startswith("SPF:")), "Unknown") or "Unknown"
            dkim = alerts and next((a.split(":")[1] for a in alerts if a.startswith("DKIM:")), "Unknown") or "Unknown"
            dmarc = alerts and next((a.split(":")[1] for a in alerts if a.startswith("DMARC:")), "Unknown") or "Unknown"
            vt_hits = counts.get('vt_hits', 0)
            urlscan_hits = counts.get('urlscan_hits', 0)
            links_count = counts.get('links', counts.get('links_count', 0))
            return (
                "Email Analysis\n\n"
                "1. Executive Summary\n- AI output unavailable. Providing minimal structured summary.\n\n"
                f"2. Risk Assessment\n- Risk Score: {risk_score}% (Level: {risk_level})\n- SPF: {spf}, DKIM: {dkim}, DMARC: {dmarc}\n\n"
                "3. Key Security Findings\n"
                f"- Link analysis: {links_count} links found, {vt_hits} VirusTotal hits, {urlscan_hits} URLScan hits\n\n"
                "4. Recommendations for Further Investigation\n- Re-run analysis and verify sender authenticity\n- Inspect links in a sandbox\n\n"
                "5. Overall Verdict\n- Unknown (AI generation missing)\n\n"
                "6. Final Recommendation\n- Exercise caution until full analysis is available."
            )
        return output
    except Exception as e:
        risk_score = counts.get('risk_score', 0)
        risk_level = counts.get('risk_level', 'Unknown')
        return (
            "Email Analysis\n\n"
            "1. Executive Summary\n- AI generation error occurred.\n\n"
            f"2. Risk Assessment\n- Risk Score: {risk_score}% (Level: {risk_level})\n- AI analysis failed\n\n"
            "3. Key Security Findings\n- Unable to enumerate due to error\n\n"
            "4. Recommendations for Further Investigation\n- Check Ollama is running and reachable\n\n"
            "5. Overall Verdict\n- Unknown (AI analysis failed)\n\n"
            f"6. Final Recommendation\n- Error: {e}\n- Re-run analysis after fixing system issues"
        )

# =========================
# Email Analysis API Functions
# =========================
def analyze_url_virustotal(url: str) -> Dict:
    """Analyze URL with VirusTotal API"""
    if not VIRUSTOTAL_API_KEY:
        return {"status": "error", "error": "VirusTotal API key not configured"}
    
    try:
        import base64
        
        # Encode URL for VirusTotal
        url_id = base64.urlsafe_b64encode(url.encode()).decode().strip("=")
        
        headers = {"x-apikey": VIRUSTOTAL_API_KEY}
        
        # Check if URL exists in VT database
        vt_url = f"https://www.virustotal.com/api/v3/urls/{url_id}"
        response = requests.get(vt_url, headers=headers, timeout=10)
        
        if response.status_code == 200:
            data = response.json()
            stats = data.get('data', {}).get('attributes', {}).get('last_analysis_stats', {})
            return {
                "status": "success",
                "malicious": stats.get('malicious', 0),
                "suspicious": stats.get('suspicious', 0),
                "clean": stats.get('harmless', 0),
                "total_scans": sum(stats.values()),
                "permalink": f"https://www.virustotal.com/gui/url/{url_id}/detection"
            }
        elif response.status_code == 404:
            # Submit URL for analysis
            submit_response = requests.post(
                "https://www.virustotal.com/api/v3/urls",
                headers=headers,
                data=f"url={url}",
                timeout=10
            )
            if submit_response.status_code == 200:
                return {"status": "submitted", "message": "URL submitted for analysis"}
            else:
                return {"status": "error", "error": f"Submission failed: {submit_response.status_code}"}
        else:
            return {"status": "error", "error": f"VirusTotal API error: {response.status_code}"}
            
    except Exception as e:
        return {"status": "error", "error": f"VirusTotal analysis failed: {str(e)}"}

def analyze_url_urlscan(url: str) -> Dict:
    """Analyze URL with URLScan.io API"""
    if not URLSCAN_API_KEY:
        return {"status": "error", "error": "URLScan API key not configured"}
    
    try:
        headers = {
            "API-Key": URLSCAN_API_KEY,
            "Content-Type": "application/json"
        }
        
        # Submit URL for scanning
        submit_data = {"url": url, "visibility": "public"}
        response = requests.post(
            "https://urlscan.io/api/v1/scan/",
            headers=headers,
            json=submit_data,
            timeout=10
        )
        
        if response.status_code == 200:
            result = response.json()
            scan_id = result.get('uuid')
            
            # Poll for results with better timeout handling
            max_attempts = 6
            for attempt in range(max_attempts):
                time.sleep(5)  # Wait 5 seconds between attempts
                
                try:
                    result_response = requests.get(
                        f"https://urlscan.io/api/v1/result/{scan_id}/",
                        timeout=10
                    )
                    
                    if result_response.status_code == 200:
                        scan_result = result_response.json()
                        verdicts = scan_result.get('verdicts', {})
                        overall = verdicts.get('overall', {})
                        task = scan_result.get('task', {})
                        
                        return {
                            "status": "success",
                            "verdict_score": overall.get('score', 0),
                            "malicious": overall.get('malicious', False),
                            "permalink": f"https://urlscan.io/result/{scan_id}/",
                            "screenshot_url": task.get('screenshotURL') or f"https://urlscan.io/screenshots/{scan_id}.png"
                        }
                    elif result_response.status_code == 404:
                        # Still processing, continue waiting
                        continue
                    else:
                        break
                except requests.RequestException:
                    continue
            
            # If we get here, return scanning status with permalink
            return {
                "status": "scanning",
                "scan_id": scan_id,
                "permalink": f"https://urlscan.io/result/{scan_id}/",
                "screenshot_url": f"https://urlscan.io/screenshots/{scan_id}.png"
            }
        else:
            return {"status": "error", "error": f"URLScan API error: {response.status_code}"}
            
    except Exception as e:
        return {"status": "error", "error": f"URLScan analysis failed: {str(e)}"}

def get_ip_geolocation(ip: str) -> Dict:
    """Get IP geolocation information"""
    try:
        response = requests.get(f"https://ipapi.co/{ip}/json/", timeout=10)
        if response.status_code == 200:
            data = response.json()
            if data.get('error'):
                return {"error": data.get('error')}
            return {
                "city": data.get('city', 'Unknown'),
                "country": data.get('country_name', 'Unknown'),
                "latitude": data.get('latitude'),
                "longitude": data.get('longitude'),
                "org": data.get('org', 'Unknown')
            }
        else:
            return {"error": f"Geolocation API error: {response.status_code}"}
    except Exception as e:
        return {"error": f"Geolocation failed: {str(e)}"}

# =========================
# Vulnerability Scanning
# =========================
def perform_vulnerability_scan_with_user(scan_id: str, target: str, title: str, scan_type: str, user_email: str):
    # Call the original function but pass the user email to save_scan_results
    return perform_vulnerability_scan(scan_id, target, title, scan_type, user_email)

def perform_vulnerability_scan(scan_id: str, target: str, title: str, scan_type: str, user_email: str = None):
    try:
        # Update status
        scan_status[scan_id] = {
            "status": "running",
            "progress": 10,
            "message": "Connecting to ZAP...",
            "results": None
        }

        # Check if ZAP is available
        if ZAPv2 is None:
            raise Exception("ZAP library not available")

        # Connect to ZAP
        response = requests.get(f"{ZAP_URL}/JSON/core/view/version/?apikey={API_KEY}", timeout=10)
        response.raise_for_status()
        zap = ZAPv2(apikey=API_KEY, proxies={"http": ZAP_URL, "https": ZAP_URL})

        scan_status[scan_id]["progress"] = 20
        scan_status[scan_id]["message"] = "Connected to ZAP, starting new session..."

        # New session
        zap.core.new_session()
        
        scan_status[scan_id]["progress"] = 30
        scan_status[scan_id]["message"] = "Spidering target..."

        # Spider
        spider_id = zap.spider.scan(url=target)
        while int(zap.spider.status(spider_id)) < 100:
            progress = int(zap.spider.status(spider_id))
            scan_status[scan_id]["progress"] = 30 + (progress * 0.3)
            time.sleep(2)

        scan_status[scan_id]["progress"] = 60
        scan_status[scan_id]["message"] = "Starting active scan..."

        # Active scan
        ascan_id = zap.ascan.scan(url=target)
        while int(zap.ascan.status(ascan_id)) < 100:
            progress = int(zap.ascan.status(ascan_id))
            scan_status[scan_id]["progress"] = 60 + (progress * 0.3)
            time.sleep(5)

        scan_status[scan_id]["progress"] = 90
        scan_status[scan_id]["message"] = "Processing results..."

        # Get alerts
        alerts = zap.core.alerts(baseurl=target)
        
        # Count vulnerabilities
        counts = {"Critical": 0, "High": 0, "Medium": 0, "Low": 0, "Informational": 0}
        for a in alerts:
            r = a.get("risk", "Informational")
            # Handle different risk level formats
            if r in ["High", "Medium", "Low", "Critical", "Informational"]:
                counts[r] += 1
            else:
                counts["Informational"] += 1

        # Generate AI report
        scan_date = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        ai_report = generate_ai_report(alerts, counts, title, scan_date)
        
        # Save to database
        save_scan_results(alerts, counts, scan_date, title, ai_report, user_email)

        # Convert alerts to frontend format
        vulnerability_results = []
        for i, alert in enumerate(alerts):
            vulnerability_results.append({
                "id": i + 1,
                "severity": alert.get("risk", "Informational"),
                "title": alert.get("name", "Unknown Vulnerability"),
                "description": alert.get("description", "No description available"),
                "cvss": float(alert.get("riskdesc", "0.0").split()[0]) if alert.get("riskdesc") else 0.0,
                "location": alert.get("url", target),
                "recommendation": alert.get("solution", "No recommendation available"),
                "confidence": alert.get("confidence", "Unknown"),
                "source": alert.get("sourceid", "Unknown"),
                "cwe_id": alert.get("cweid", "N/A"),
                "reference": alert.get("reference", ""),
                "param": alert.get("param", ""),
                "attack": alert.get("attack", ""),
                "evidence": alert.get("evidence", "")
            })

        # Final status
        scan_status[scan_id] = {
            "status": "completed",
            "progress": 100,
            "message": "Scan completed successfully",
            "results": {
                "vulnerabilities": vulnerability_results,
                "counts": counts,
                "report": ai_report,
                "total": len(alerts),
                "scan_title": title
            }
        }

    except Exception as e:
        scan_status[scan_id] = {
            "status": "error",
            "progress": 0,
            "message": f"Scan failed: {str(e)}",
            "results": None
        }

# =========================
# API Endpoints
# =========================
@app.on_event("startup")
def on_startup():
    try:
        init_db()
    except Exception as e:
        print(f"Startup init_db failed: {e}")

@app.get("/")
async def root():
    return {"message": "Vulnerability Scanner API", "status": "running"}



@app.post("/auth/signup", response_model=TokenResponse)
async def signup(user_data: UserSignup):
    """Register a new user"""
    # Validate passwords match
    if user_data.password != user_data.repeat_password:
        raise HTTPException(status_code=400, detail="Passwords do not match")
    
    # Validate password strength
    if len(user_data.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters long")
    
    conn = get_db_connection()
    if not conn:
        raise HTTPException(status_code=500, detail="Database connection failed")
    
    try:
        with conn.cursor() as cur:
            # Check if email already exists
            cur.execute("SELECT id FROM users WHERE email = %s", (user_data.email,))
            if cur.fetchone():
                raise HTTPException(status_code=400, detail="Email already registered")
            
            # Check if username already exists
            cur.execute("SELECT id FROM users WHERE username = %s", (user_data.username,))
            if cur.fetchone():
                raise HTTPException(status_code=400, detail="Username already taken")
            
            # Hash password and create user
            password_hash = hash_password(user_data.password)
            cur.execute(
                "INSERT INTO users (username, email, password_hash) VALUES (%s, %s, %s) RETURNING id, created_at",
                (user_data.username, user_data.email, password_hash)
            )
            user_id, created_at = cur.fetchone()
            conn.commit()
            
            # Create access token
            access_token = create_access_token(data={"sub": str(user_id)})
            
            return TokenResponse(
                access_token=access_token,
                token_type="bearer",
                user=UserResponse(
                    id=user_id,
                    username=user_data.username,
                    email=user_data.email,
                    created_at=created_at
                )
            )
    except HTTPException:
        raise
    except Exception as e:
        conn.rollback()
        raise HTTPException(status_code=500, detail=f"Registration failed: {str(e)}")
    finally:
        conn.close()

@app.post("/auth/login", response_model=TokenResponse)
async def login(user_data: UserLogin):
    """Login user"""
    conn = get_db_connection()
    if not conn:
        raise HTTPException(status_code=500, detail="Database connection failed")
    
    try:
        with conn.cursor() as cur:
            # Find user by email
            cur.execute(
                "SELECT id, username, email, password_hash, created_at FROM users WHERE email = %s",
                (user_data.email,)
            )
            user_record = cur.fetchone()
            
            if not user_record:
                raise HTTPException(status_code=401, detail="Invalid email or password")
            
            user_id, username, email, password_hash, created_at = user_record
            
            # Verify password
            if not verify_password(user_data.password, password_hash):
                raise HTTPException(status_code=401, detail="Invalid email or password")
            
            # Create access token
            access_token = create_access_token(data={"sub": str(user_id)})
            
            return TokenResponse(
                access_token=access_token,
                token_type="bearer",
                user=UserResponse(
                    id=user_id,
                    username=username,
                    email=email,
                    created_at=created_at
                )
            )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Login failed: {str(e)}")
    finally:
        conn.close()

@app.get("/auth/me", response_model=UserResponse)
async def get_current_user_info(current_user: dict = Depends(get_current_user)):
    """Get current user information"""
    return UserResponse(**current_user)

@app.get("/health")
async def health_check():
    # Check database
    db_status = False
    try:
        conn = get_db_connection()
        if conn:
            conn.close()
            db_status = True
    except Exception as e:
        print(f"Database check failed: {e}")
    
    # Check ZAP
    zap_status = False
    try:
        if ZAPv2 is not None:
            zap_response = requests.get(f"{ZAP_URL}/JSON/core/view/version/?apikey={API_KEY}", timeout=5)
            zap_status = zap_response.status_code == 200
    except Exception as e:
        print(f"ZAP check failed: {e}")
    
    # Check external APIs
    vt_status = "configured" if VIRUSTOTAL_API_KEY else "not_configured"
    urlscan_status = "configured" if URLSCAN_API_KEY else "not_configured"
    
    return {
        "database": "connected" if db_status else "disconnected",
        "zap": "connected" if zap_status else "disconnected",
        "virustotal": vt_status,
        "urlscan": urlscan_status,
        "api": "running"
    }

# =========================
# Audio Tampering Analysis
# =========================
try:
    import os as _at_os
    _at_os.environ['TF_ENABLE_ONEDNN_OPTS'] = '0'  # Disable oneDNN warning

    import librosa as _at_librosa
    import numpy as _at_np
    from transformers import AutoFeatureExtractor as _at_AutoFeatureExtractor, AutoModelForAudioClassification as _at_AutoModelForAudioClassification
    from sklearn.preprocessing import StandardScaler as _at_StandardScaler
    from scipy.signal import butter as _at_butter, filtfilt as _at_filtfilt
    import matplotlib.pyplot as _at_plt
    from datetime import datetime as _at_datetime
    import hashlib as _at_hashlib
    import torch as _at_torch
    import logging as _at_logging
    import tempfile as _at_tempfile
    import base64 as _at_base64
    from io import BytesIO as _at_BytesIO

    # Set up logging for audio tampering analysis
    _at_logging.basicConfig(level=_at_logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")

    # Global variables for models (lazy loading)
    _at_models = {"wav2vec2_model": None, "wav2vec2_feature_extractor": None}

    def _at_load_pretrained_model():
        """Load pretrained Wav2Vec2.0 model"""
        try:
            if _at_models["wav2vec2_model"] is None or _at_models["wav2vec2_feature_extractor"] is None:
                model_name = "facebook/wav2vec2-base-960h"
                _at_models["wav2vec2_feature_extractor"] = _at_AutoFeatureExtractor.from_pretrained(model_name)
                _at_models["wav2vec2_model"] = _at_AutoModelForAudioClassification.from_pretrained(model_name)
                _at_logging.info(f"Loaded pretrained Wav2Vec2.0 model: {model_name}")
            return _at_models["wav2vec2_model"], _at_models["wav2vec2_feature_extractor"]
        except Exception as e:
            _at_logging.error(f"Error loading Wav2Vec2.0 model: {e}")
            return None, None

    def _at_extract_enf(y, sr, freq_range=(50, 60)):
        """Extract ENF signal with broader range and diagnostics"""
        try:
            if len(y) == 0:
                _at_logging.warning("ENF extraction: Empty audio signal")
                return _at_np.zeros_like(y), 0.0
            
            lowcut, highcut = freq_range[0] - 2, freq_range[1] + 2
            nyquist = 0.5 * sr
            low, high = lowcut / nyquist, highcut / nyquist
            b, a = _at_butter(5, [low, high], btype='band')
            enf_signal = _at_filtfilt(b, a, y)
            
            if _at_np.all(enf_signal == 0) or _at_np.std(enf_signal) < 1e-5:
                _at_logging.warning("No detectable ENF signal, skipping ENF-based tampering detection")
                return enf_signal, -1.0
            
            enf_phase = _at_np.angle(_at_np.fft.fft(enf_signal))
            enf_diff = _at_np.diff(enf_phase)
            enf_discontinuity = _at_np.nanmean(_at_np.abs(enf_diff)) if _at_np.any(_at_np.isnan(enf_diff)) else _at_np.mean(_at_np.abs(enf_diff))
            
            if _at_np.isnan(enf_discontinuity) or enf_discontinuity < 1e-5:
                _at_logging.warning(f"ENF discontinuity near zero or NaN: {enf_discontinuity}")
                return enf_signal, 0.0
            
            _at_logging.info(f"ENF discontinuity detected: {enf_discontinuity}")
            return enf_signal, enf_discontinuity
        except Exception as e:
            _at_logging.error(f"ENF extraction error: {e}")
            return _at_np.zeros_like(y), 0.0

    def _at_extract_features(audio_path):
        """Extract features from audio with validation"""
        try:
            y, sr = _at_librosa.load(audio_path, sr=16000)  # Wav2Vec2.0 requires 16kHz
            if len(y) == 0:
                raise ValueError("Empty audio signal")
            
            _at_logging.info(f"Loaded {audio_path} with sample rate {sr} and length {len(y)}")
            
            stft = _at_np.abs(_at_librosa.stft(y))
            phase = _at_np.angle(_at_librosa.stft(y))
            phase_diff = _at_np.diff(phase, axis=1)
            discontinuities = _at_np.mean(_at_np.abs(phase_diff), axis=0)
            mfcc = _at_librosa.feature.mfcc(y=y, sr=sr, n_mfcc=20)
            enf_signal, enf_phase_discontinuity = _at_extract_enf(y, sr, freq_range=(50, 60))
            
            scaler = _at_StandardScaler()
            stft_normalized = scaler.fit_transform(stft.T).T
            discontinuities_normalized = scaler.fit_transform(discontinuities.reshape(-1, 1)).reshape(-1)
            mfcc_normalized = scaler.fit_transform(mfcc.T).T
            spectrogram = _at_librosa.amplitude_to_db(stft, ref=_at_np.max)
            spectrogram = scaler.fit_transform(spectrogram)
            
            return spectrogram, discontinuities_normalized, mfcc_normalized, enf_phase_discontinuity, y, sr
        except Exception as e:
            _at_logging.error(f"Error extracting features from {audio_path}: {e}")
            return None, None, None, 0.0, None, None

    def _at_process_long_audio(audio, sr, feature_extractor, model, max_length=246000):
        """Process long audio in chunks for Wav2Vec2.0"""
        chunk_size = max_length
        tampering_scores = []
        
        for i in range(0, len(audio), chunk_size):
            chunk = audio[i:i + chunk_size]
            if len(chunk) == 0:
                continue
            
            try:
                inputs = feature_extractor(chunk, sampling_rate=sr, return_tensors="pt", padding=True, truncation=True, max_length=max_length)
                with _at_torch.no_grad():
                    outputs = model(**inputs)
                logits = outputs.logits if hasattr(outputs, 'logits') else outputs
                score = _at_torch.sigmoid(logits).mean().item() if not _at_torch.isnan(logits).any() else 0.0
                tampering_scores.append(score)
            except Exception as e:
                _at_logging.error(f"Error processing audio chunk: {e}")
                continue
        
        return _at_np.median(tampering_scores) if tampering_scores else 0.0

    def _at_enhanced_tampering_detection(spectrogram, discontinuities, mfcc, enf_phase_discontinuity, audio, sr):
        """Corrected tampering detection with proper logic"""
        detection_results = {
            'phase_discontinuity': 0.0,
            'spectral_irregularity': 0.0,
            'mfcc_anomaly': 0.0,
            'amplitude_jumps': 0.0,
            'frequency_anomalies': 0.0,
            'temporal_inconsistency': 0.0,
            'enf_anomaly': 0.0,
            'overall_score': 0.0
        }
        
        try:
            # 1. Enhanced Phase Discontinuity Analysis - Distinguish natural from artificial
            if discontinuities is not None:
                # Find maximum discontinuity
                max_discontinuity = _at_np.max(_at_np.abs(discontinuities))
                
                # Count significant discontinuities (more conservative threshold)
                significant_discontinuities = _at_np.sum(_at_np.abs(discontinuities) > 2.0)  # Raised from 1.0
                discontinuity_ratio = significant_discontinuities / len(discontinuities) if len(discontinuities) > 0 else 0
                
                # Calculate percentiles
                p95 = _at_np.percentile(discontinuities, 95)
                p99 = _at_np.percentile(discontinuities, 99)
                p90 = _at_np.percentile(discontinuities, 90)
                
                # Analyze discontinuity patterns
                # Natural speech has moderate discontinuities with consistent patterns
                # Tampering has either very large spikes OR very irregular patterns
                discontinuity_std = _at_np.std(discontinuities)
                discontinuity_mean = _at_np.mean(_at_np.abs(discontinuities))
                
                # Enhanced phase scoring
                if max_discontinuity > 5.0:  # Very large spike = likely tampering
                    phase_score = 0.8 + (max_discontinuity / 10.0) * 0.2
                elif discontinuity_ratio > 0.1:  # Many significant discontinuities = likely tampering
                    phase_score = 0.6 + discontinuity_ratio * 2
                elif discontinuity_std > discontinuity_mean * 2:  # Very irregular patterns = likely tampering
                    phase_score = 0.4 + (discontinuity_std / discontinuity_mean) * 0.2
                else:  # Regular patterns = likely natural speech
                    phase_score = max_discontinuity * 0.1 + discontinuity_ratio * 5
                
                detection_results['phase_discontinuity'] = min(phase_score, 1.0)
            
            # 2. Enhanced Spectral Analysis - Distinguish natural speech from tampering
            if spectrogram is not None:
                # Calculate frame energy
                frame_energy = _at_np.sum(spectrogram, axis=0)
                
                # Find silence threshold (bottom 10% of energy - more conservative)
                silence_threshold = _at_np.percentile(frame_energy, 10)
                
                # Count silence frames
                silence_frames = _at_np.sum(frame_energy < silence_threshold)
                silence_ratio = silence_frames / len(frame_energy) if len(frame_energy) > 0 else 0
                
                # Find consecutive silence patterns
                consecutive_silence = 0
                max_consecutive_silence = 0
                silence_periods = []
                current_silence = 0
                
                for energy in frame_energy:
                    if energy < silence_threshold:
                        current_silence += 1
                        consecutive_silence += 1
                        max_consecutive_silence = max(max_consecutive_silence, consecutive_silence)
                    else:
                        if current_silence > 0:
                            silence_periods.append(current_silence)
                        current_silence = 0
                        consecutive_silence = 0
                
                # Add final silence period if it exists
                if current_silence > 0:
                    silence_periods.append(current_silence)
                
                # Analyze silence patterns to distinguish natural speech from tampering
                if silence_periods:
                    avg_silence_length = _at_np.mean(silence_periods)
                    silence_variance = _at_np.var(silence_periods)
                    long_silence_count = _at_np.sum(_at_np.array(silence_periods) > 50)  # Frames > 50 (about 1 second)
                else:
                    avg_silence_length = 0
                    silence_variance = 0
                    long_silence_count = 0
                
                # Detect sudden energy drops (more conservative)
                energy_diff = _at_np.diff(frame_energy)
                energy_drops = _at_np.sum(energy_diff < -_at_np.std(frame_energy) * 3)  # More conservative threshold
                drop_ratio = energy_drops / len(energy_diff) if len(energy_diff) > 0 else 0
                
                # Enhanced spectral scoring that accounts for natural speech patterns
                # Natural speech has moderate silence with consistent patterns
                # Tampering has either very long silences OR very irregular patterns
                if silence_ratio > 0.3:  # High silence ratio
                    if long_silence_count > 2 or max_consecutive_silence > 100:  # Very long silences = tampering
                        spectral_score = 0.8 + (max_consecutive_silence / len(frame_energy)) * 10
                    elif silence_variance > 100:  # Very irregular silence patterns = tampering
                        spectral_score = 0.6 + silence_variance * 0.01
                    else:  # Regular silence patterns = natural speech
                        spectral_score = 0.2 + silence_ratio * 0.5
                else:  # Low silence ratio = likely clean
                    spectral_score = silence_ratio * 2 + drop_ratio * 5
                
                detection_results['spectral_irregularity'] = min(spectral_score, 1.0)
            
            # 3. MFCC Analysis - Look for anomalies
            if mfcc is not None:
                # Calculate MFCC variance
                mfcc_variance = _at_np.var(mfcc, axis=1)
                avg_mfcc_variance = _at_np.mean(mfcc_variance)
                
                # Detect sudden changes in MFCC
                mfcc_diff = _at_np.diff(mfcc, axis=1)
                mfcc_anomalies = _at_np.sum(_at_np.abs(mfcc_diff) > _at_np.std(mfcc_diff) * 2)
                anomaly_ratio = mfcc_anomalies / mfcc_diff.size if mfcc_diff.size > 0 else 0
                
                # MFCC anomaly score (higher = more tampering)
                mfcc_score = (avg_mfcc_variance * 0.1 + anomaly_ratio * 10)
                detection_results['mfcc_anomaly'] = min(mfcc_score, 1.0)
            
            # 4. Amplitude Analysis - Look for jumps
            if audio is not None:
                # Calculate amplitude
                amplitude = _at_np.abs(audio)
                
                # Find amplitude jumps
                amplitude_diff = _at_np.diff(amplitude)
                jump_threshold = _at_np.std(amplitude_diff) * 2
                amplitude_jumps = _at_np.sum(_at_np.abs(amplitude_diff) > jump_threshold)
                jump_ratio = amplitude_jumps / len(amplitude_diff) if len(amplitude_diff) > 0 else 0
                
                # Amplitude jump score (higher = more tampering)
                amplitude_score = jump_ratio * 8
                detection_results['amplitude_jumps'] = min(amplitude_score, 1.0)
            
            # 5. Frequency Analysis - Look for spikes
            if audio is not None:
                # FFT analysis
                fft = _at_np.fft.fft(audio)
                magnitude = _at_np.abs(fft[:len(fft)//2])
                
                # Find frequency spikes
                freq_spikes = []
                window_size = 100
                for i in range(0, len(magnitude) - window_size, window_size):
                    window = magnitude[i:i + window_size]
                    local_max = _at_np.max(window)
                    local_mean = _at_np.mean(window)
                    if local_mean > 0:
                        spike_ratio = local_max / local_mean
                        freq_spikes.append(spike_ratio)
                
                if freq_spikes:
                    avg_spike_ratio = _at_np.mean(freq_spikes)
                    frequency_score = max(0, (avg_spike_ratio - 2) / 5)  # Only count significant spikes
                else:
                    frequency_score = 0
                
                detection_results['frequency_anomalies'] = min(frequency_score, 1.0)
            
            # 6. Temporal Analysis - Look for inconsistencies
            if spectrogram is not None:
                frame_energy = _at_np.sum(spectrogram, axis=0)
                
                # Calculate energy variation
                energy_std = _at_np.std(frame_energy)
                energy_mean = _at_np.mean(frame_energy)
                energy_cv = energy_std / energy_mean if energy_mean > 0 else 0
                
                # Detect silence periods
                silence_threshold = _at_np.percentile(frame_energy, 10)
                silence_frames = _at_np.sum(frame_energy < silence_threshold)
                silence_ratio = silence_frames / len(frame_energy) if len(frame_energy) > 0 else 0
                
                # Temporal inconsistency score (higher = more tampering)
                temporal_score = (energy_cv * 2 + silence_ratio * 4)
                detection_results['temporal_inconsistency'] = min(temporal_score, 1.0)
            
            # 7. ENF Analysis
            if enf_phase_discontinuity != -1.0:
                enf_score = min(enf_phase_discontinuity * 2, 1.0)
                detection_results['enf_anomaly'] = enf_score
            else:
                detection_results['enf_anomaly'] = 0.0
            
            # Calculate overall tampering score
            weights = {
                'phase_discontinuity': 0.25,    # High weight for phase issues
                'spectral_irregularity': 0.25,  # High weight for silence gaps
                'mfcc_anomaly': 0.15,
                'amplitude_jumps': 0.15,
                'frequency_anomalies': 0.10,
                'temporal_inconsistency': 0.08,
                'enf_anomaly': 0.02
            }
            
            overall_score = sum(detection_results[key] * weights[key] for key in weights.keys())
            detection_results['overall_score'] = overall_score
            
            # ENHANCED Detection Logic - Account for natural speech patterns
            # Look for specific tampering indicators with higher thresholds
            tampering_indicators = [
                detection_results['phase_discontinuity'] > 0.5,      # Raised: Very large phase spikes only
                detection_results['spectral_irregularity'] > 0.6,    # Raised: Only very irregular silence patterns
                detection_results['mfcc_anomaly'] > 0.4,             # Raised: Significant MFCC anomalies
                detection_results['amplitude_jumps'] > 0.3,          # Raised: Significant amplitude jumps
                detection_results['frequency_anomalies'] > 0.3,      # Raised: Significant frequency spikes
                detection_results['temporal_inconsistency'] > 0.4,   # Raised: Significant temporal issues
                detection_results['enf_anomaly'] > 0.4               # Raised: Significant ENF issues
            ]
            
            tampering_count = sum(tampering_indicators)
            
            # ENHANCED Decision Logic - More conservative for natural speech
            if tampering_count >= 3 or overall_score > 0.6:  # Raised thresholds
                # High confidence tampering
                confidence = min(0.7 + tampering_count * 0.1 + overall_score * 0.2, 1.0)
                is_tampered = True
            elif tampering_count >= 2 and overall_score > 0.5:  # Medium confidence
                # Medium confidence tampering
                confidence = min(0.5 + tampering_count * 0.1 + overall_score * 0.2, 0.8)
                is_tampered = True
            else:
                # Clean audio (natural speech patterns)
                confidence = max(0.1, 1.0 - overall_score * 0.3)  # More conservative confidence
                is_tampered = False
            
            _at_logging.info(f"Corrected detection results: {detection_results}")
            _at_logging.info(f"Tampering indicators: {tampering_indicators}")
            _at_logging.info(f"Tampering count: {tampering_count}, Overall score: {overall_score:.3f}")
            _at_logging.info(f"Final decision: {is_tampered}, Confidence: {confidence:.3f}")
            
            return bool(is_tampered), float(confidence)
            
        except Exception as e:
            _at_logging.error(f"Enhanced tampering detection failed: {e}")
            return False, 0.0

    def _at_detect_tampering(spectrogram, discontinuities, mfcc, enf_phase_discontinuity, model, feature_extractor, audio, sr):
        """Detect tampering with enhanced analysis methods"""
        if discontinuities is None or mfcc is None:
            _at_logging.warning("Invalid discontinuities or MFCC, returning no tampering")
            return False, 0.0
        
        # Use enhanced detection method
        is_tampered, enhanced_score = _at_enhanced_tampering_detection(
            spectrogram, discontinuities, mfcc, enf_phase_discontinuity, audio, sr
        )
        
        # Optional: Combine with Wav2Vec2.0 model if available
        model_score = 0.0
        if model is not None and feature_extractor is not None:
            try:
                model_score = _at_process_long_audio(audio, sr, feature_extractor, model)
                _at_logging.info(f"Wav2Vec2.0 confidence score: {model_score}")
            except Exception as e:
                _at_logging.error(f"Wav2Vec2.0 prediction failed: {e}")
                model_score = 0.0
        
        # Final decision: Enhanced analysis takes priority, model as secondary
        if enhanced_score > 0.4:  # High confidence from enhanced analysis
            final_score = enhanced_score
            final_decision = is_tampered
        else:  # Low confidence, use model as tie-breaker
            final_score = (enhanced_score * 0.7 + model_score * 0.3)
            final_decision = is_tampered or (model_score > 0.6)
        
        _at_logging.info(f"Final decision: Tampered={final_decision}, Score={final_score:.3f}")
        
        return bool(final_decision), float(final_score)

    def _at_generate_spectrogram_image(spectrogram, discontinuities, enf_phase_discontinuity, tampering_detected):
        """Generate spectrogram visualization and return as base64"""
        try:
            if spectrogram is None or discontinuities is None:
                return None
            
            # Set matplotlib backend to Agg (non-interactive) for server environments
            import matplotlib
            matplotlib.use('Agg')
            
            # Create figure with proper size
            fig, axes = _at_plt.subplots(3, 1, figsize=(12, 10))
            fig.suptitle('Audio Tampering Analysis', fontsize=16, fontweight='bold')
            
            # Spectrogram
            im1 = axes[0].imshow(spectrogram, aspect='auto', origin='lower', cmap='viridis')
            axes[0].set_title('Spectrogram (Tampering Suspected)' if tampering_detected else 'Spectrogram (Clean)')
            axes[0].set_xlabel('Time Frames')
            axes[0].set_ylabel('Frequency Bins')
            _at_plt.colorbar(im1, ax=axes[0], format='%+2.0f dB')
            
            # Phase discontinuities
            axes[1].plot(discontinuities, linewidth=1)
            if tampering_detected:
                threshold = _at_np.percentile(discontinuities, 95)
                axes[1].axhline(y=threshold, color='r', linestyle='--', label=f'Threshold: {threshold:.3f}')
                axes[1].legend()
            axes[1].set_title('Phase Discontinuities')
            axes[1].set_xlabel('Time Frames')
            axes[1].set_ylabel('Discontinuity Magnitude')
            axes[1].grid(True, alpha=0.3)
            
            # ENF analysis
            if enf_phase_discontinuity != -1.0:
                axes[2].axhline(y=enf_phase_discontinuity, color='b', linewidth=2, label=f'ENF: {enf_phase_discontinuity:.3f}')
                if tampering_detected:
                    axes[2].axhline(y=0.5, color='r', linestyle='--', label='Tampering Threshold: 0.5')
                axes[2].legend()
            else:
                axes[2].text(0.5, 0.5, 'ENF Signal Not Detected', ha='center', va='center', transform=axes[2].transAxes)
            axes[2].set_title('ENF Phase Analysis')
            axes[2].set_xlabel('Sample')
            axes[2].set_ylabel('Phase Discontinuity')
            axes[2].grid(True, alpha=0.3)
            
            # Adjust layout
            _at_plt.tight_layout()
            
            # Convert to base64
            buffer = _at_BytesIO()
            _at_plt.savefig(buffer, format='png', dpi=150, bbox_inches='tight', 
                          facecolor='white', edgecolor='none')
            buffer.seek(0)
            image_base64 = _at_base64.b64encode(buffer.getvalue()).decode()
            
            # Clean up
            _at_plt.close(fig)
            buffer.close()
            
            return f"data:image/png;base64,{image_base64}"
        except Exception as e:
            _at_logging.error(f"Error generating spectrogram: {e}")
            import traceback
            _at_logging.error(f"Traceback: {traceback.format_exc()}")
            return None

    def _at_hash_file(audio_path):
        """Compute SHA-256 hash of audio file"""
        try:
            with open(audio_path, 'rb') as f:
                return _at_hashlib.sha256(f.read()).hexdigest()
        except Exception as e:
            _at_logging.error(f"Error computing file hash: {e}")
            return "N/A"

    def _at_generate_report(filename, tampering_detected, tampering_score, enf_phase_discontinuity, file_hash):
        """Generate forensic report"""
        timestamp = _at_datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        
        report_content = f"""
Forensic Audio Analysis Report
============================
Date: {timestamp}
Audio File: {filename}
Tampering Detected: {'Yes' if tampering_detected else 'No'}
Tampering Confidence Score: {tampering_score:.2f}
ENF Phase Discontinuity: {enf_phase_discontinuity:.2f}

Analysis Method: Enhanced Multi-Method Detection
- Phase Discontinuity Analysis
- Spectral Irregularity Detection  
- MFCC Anomaly Detection
- Amplitude Jump Detection
- Frequency Domain Analysis
- Temporal Consistency Analysis
- ENF Signal Analysis

Detection Thresholds (Natural Speech Aware):
- Distinguishes natural speech pauses from audio tampering
- Detects very large phase discontinuities (>2.0 threshold)
- Identifies irregular silence patterns vs. natural speech gaps
- Requires 3+ indicators OR overall score > 0.6 for tampering
- Conservative approach to avoid false positives on clean speech

Analysis Details:
- Features: STFT, MFCC, Phase Discontinuities, ENF (60 Hz)
- Model: Pretrained Wav2Vec2.0 (facebook/wav2vec2-base-960h)
- Heuristics: Phase discontinuity (threshold: 1.8), MFCC variance (threshold: 13.0), ENF (threshold: 0.5)
- Validation: Test with 100+ samples (clean and tampered) to tune thresholds

Chain of Custody:
- File Hash (SHA-256): {file_hash}
"""
        return report_content

    @app.post("/api/audio-tampering-analyze")
    async def analyze_audio_tampering(file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
        """Analyze audio file for tampering using Wav2Vec2.0 and signal processing"""
        try:
            # Save uploaded file temporarily
            with _at_tempfile.NamedTemporaryFile(delete=False, suffix=f"_{file.filename}") as temp_file:
                content = await file.read()
                temp_file.write(content)
                temp_path = temp_file.name
            
            try:
                # Load models
                model, feature_extractor = _at_load_pretrained_model()
                
                # Extract features
                spectrogram, discontinuities, mfcc, enf_phase_discontinuity, y, sr = _at_extract_features(temp_path)
                
                if spectrogram is None:
                    raise HTTPException(status_code=400, detail="Failed to process audio file. Check file format or integrity.")
                
                # Detect tampering with enhanced analysis
                tampering_detected, tampering_score = _at_detect_tampering(
                    spectrogram, discontinuities, mfcc, enf_phase_discontinuity, 
                    model, feature_extractor, y, sr
                )
                
                # Get detailed detection results for reporting
                _, detailed_score = _at_enhanced_tampering_detection(
                    spectrogram, discontinuities, mfcc, enf_phase_discontinuity, y, sr
                )
                
                # Generate spectrogram image
                _at_logging.info("Generating spectrogram image...")
                spectrogram_image = None
                try:
                    spectrogram_image = _at_generate_spectrogram_image(
                        spectrogram, discontinuities, enf_phase_discontinuity, tampering_detected
                    )
                    _at_logging.info(f"Spectrogram image generated: {'Success' if spectrogram_image else 'Failed'}")
                except Exception as e:
                    _at_logging.error(f"Spectrogram generation failed: {e}")
                    spectrogram_image = None
                
                # Generate file hash
                file_hash = _at_hash_file(temp_path)
                
                # Generate report
                report = _at_generate_report(
                    file.filename, tampering_detected, tampering_score, 
                    enf_phase_discontinuity, file_hash
                )
                
                # Calculate additional metrics
                discontinuity_score = float(_at_np.percentile(discontinuities, 95)) if discontinuities is not None else 0.0
                mfcc_variance = float(_at_np.var(_at_np.diff(mfcc, axis=1))) if mfcc is not None else 0.0
                
                return {
                    "filename": str(file.filename),
                    "tampering_detected": bool(tampering_detected),
                    "confidence_score": round(float(tampering_score), 4),
                    "enf_phase_discontinuity": round(float(enf_phase_discontinuity), 4),
                    "discontinuity_score": round(float(discontinuity_score), 4),
                    "mfcc_variance": round(float(mfcc_variance), 4),
                    "file_hash": str(file_hash),
                    "analysis_date": _at_datetime.now().isoformat(),
                    "report": str(report),
                    "spectrogram_image": str(spectrogram_image) if spectrogram_image else None,
                    "model_used": "Enhanced Multi-Method Analysis",
                    "analysis_method": "Advanced Signal Processing + Wav2Vec2.0",
                    "enhanced_analysis": {
                        "detection_methods": [
                            "Phase Discontinuity Analysis",
                            "Spectral Irregularity Detection", 
                            "MFCC Anomaly Detection",
                            "Amplitude Jump Detection",
                            "Frequency Domain Analysis",
                            "Temporal Consistency Analysis",
                            "ENF Signal Analysis"
                        ],
                        "tampering_indicators": [
                            "Audio cuts and joins",
                            "Spectral energy drops",
                            "MFCC coefficient anomalies", 
                            "Amplitude level jumps",
                            "Frequency spikes",
                            "Temporal inconsistencies",
                            "ENF phase discontinuities"
                        ]
                    }
                }
                
            finally:
                # Clean up temporary file
                try:
                    _at_os.unlink(temp_path)
                except Exception:
                    pass
                    
        except Exception as e:
            _at_logging.error(f"Audio tampering analysis failed: {e}")
            raise HTTPException(status_code=500, detail=f"Audio tampering analysis failed: {str(e)}")

except Exception as _at_import_err:
    # Fallback endpoint if dependencies are missing
    @app.post("/api/audio-tampering-analyze")
    async def analyze_audio_tampering_unavailable(file: UploadFile = File(...)):
        raise HTTPException(status_code=503, detail=f"Audio tampering analysis dependencies not available: {_at_import_err}")

# =========================
# Voice Analysis (no Gradio)
# =========================
try:
    import warnings as _va_warnings
    _va_warnings.filterwarnings("ignore")

    import os as _va_os
    import shutil as _va_shutil
    import logging as _va_logging
    import numpy as _va_np
    import librosa as _va_librosa
    import noisereduce as _va_nr
    import whisper as _va_whisper
    from transformers import pipeline as _va_pipeline
    from fuzzywuzzy import fuzz as _va_fuzz

    _va_logging.basicConfig(level=_va_logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")

    # Initialize models (lazy init on first call)
    _va_models = {"nlp_classifier_en": None, "nlp_ner_en": None, "nlp_classifier_ta": None, "nlp_ner_ta": None, "audio_gender_cls": None}

    _VA_SAVE_DIR = _va_os.path.join(_va_os.path.dirname(__file__), "uploaded_audio")
    _va_os.makedirs(_VA_SAVE_DIR, exist_ok=True)

    _va_keyword_variants = {
        # Banking / Payments
        "account blocked": [
            "account blocked", "account block aayiduchu", "ungal account mudakapatathu",
            "ungal account mudakapatadhu", "account lock aayiduchu", "account disable panniduchu",
            "खाता ब्लॉक", "खाता बंद", "आपका खाता ब्लॉक हो गया है", "खाता लॉक", "खाता बंद कर दिया गया",
            "आपका अकाउंट ब्लॉक", "बैंक खाता बंद", "खाता सील", "खाता फ्रीज"
        ],
        "account suspended": [
            "account suspended", "account suspend panniduchu", "account suspend pannidum",
            "account suspend aayidum", "account suspend",
            "खाता निलंबित", "खाता सस्पेंड", "आपका खाता निलंबित कर दिया गया है", "खाता रोक",
            "अकाउंट सस्पेंड", "खाता बंद कर दिया", "खाता निलंबन", "खाता रोक दिया गया"
        ],
        "atm pin": [
            "atm pin", "atm number", "atm password", "pin kudunga", "atm pin kodunga",
            "atm pin number", "atm pin solunga",
            "एटीएम पिन", "पिन नंबर", "एटीएम कार्ड पिन", "पिन बताइए", "एटीएम पासवर्ड",
            "कार्ड पिन", "एटीएम नंबर", "पिन कोड", "एटीएम पिन नंबर", "पिन दीजिए"
        ],
        "otp": [
            "otp", "o t p", "otp kudunga", "otp kodunga", "otp solunga", "one time password",
            "one time pass code", "ot pee", "o t pee", "otp number",
            "ओटीपी", "वन टाइम पासवर्ड", "ओटीपी बताइए", "ओटीपी भेजें", "ओटीपी नंबर",
            "ओटीपी दीजिए", "ओटीपी भेज दीजिए", "ओटीपी सत्यापित", "ओटीपी वेरिफाई", "ओटीपी कन्फर्म"
        ],
        "upi id": [
            "upi id", "upi", "upi kudunga", "upi number", "upi la anuppunga",
            "upi transfer", "upi la send panunga",
            "यूपीआई आईडी", "यूपीआई", "यूपीआई नंबर", "यूपीआई ट्रांसफर", "यूपीआई आईडी बताइए",
            "यूपीआई दीजिए", "यूपीआई भेजें", "यूपीआई पेमेंट", "यूपीआई लिंक", "यूपीआई वेरिफाई"
        ],
        "bank details": [
            "bank details", "bank details kudunga", "bank la anuppunga", "vangi vivaram",
            "bank information", "bank account number", "account number kudunga",
            "बैंक विवरण", "बैंक अकाउंट नंबर", "बैंक की जानकारी", "खाता नंबर", "बैंक डिटेल्स",
            "बैंक अकाउंट", "बैंक की पूरी जानकारी", "खाता विवरण", "बैंक नंबर", "अकाउंट डिटेल्स"
        ],
        "credit card": [
            "credit card", "credit kaard", "credit card details", "credit card number",
            "credit card details solunga", "kredit kaard",
            "क्रेडिट कार्ड", "क्रेडिट कार्ड नंबर", "क्रेडिट कार्ड की जानकारी", "क्रेडिट कार्ड डिटेल्स",
            "क्रेडिट कार्ड बताइए", "क्रेडिट कार्ड नंबर दीजिए", "क्रेडिट कार्ड वेरिफाई", "क्रेडिट कार्ड सत्यापित",
            "क्रेडिट कॉड", "क्रेडिट कार्ड एक्सपाइर",  "क्रेडिट कार्ड एक्सपायर्ड"
        ],
        "debit card": [
            "debit card", "debit kaard", "debit card details", "debit card number",
            "debit card details solunga",
            "डेबिट कार्ड", "डेबिट कार्ड नंबर", "डेबिट कार्ड की जानकारी", "डेबिट कार्ड डिटेल्स",
            "डेबिट कार्ड बताइए", "डेबिट कार्ड नंबर दीजिए", "डेबिट कार्ड वेरिफाई", "डेबिट कार्ड सत्यापित"
        ],

        # Urgency / Threats
        "urgent": [
            "urgent", "avaram", "அவசரம்", "avery urgent",
            "thookam urgent", "too urgent",
            "जरूरी", "तुरंत", "अत्यावश्यक", "तत्काल", "अति आवश्यक", "बहुत जरूरी",
            "तुरंत कार्रवाई", "जल्दी", "शीघ्र", "तत्काल कार्रवाई", "अति महत्वपूर्ण"
        ],
        "immediately": [
            "immediately", "immediate", "udane", "உடனே", "udanadi", "udanadi nadavadikkai",
            "instant ah", "turant", "udan udan",
            "तुरंत", "अभी", "फौरन", "तत्काल", "इसी वक्त", "अभी इसी समय", "तुरंत ही",
            "फौरन ही", "इसी क्षण", "तत्काल ही", "अभी तुरंत"
        ],
        "final notice": [
            "final notice", "final notice vandiruchu", "final letter", "last notice",
            "kadaisi notice", "mudivu notice", "final warning",
            "अंतिम नोटिस", "फाइनल नोटिस", "आखिरी चेतावनी", "अंतिम चेतावनी", "फाइनल वार्निंग",
            "आखिरी नोटिस", "अंतिम सूचना", "फाइनल लेटर", "आखिरी सूचना", "अंतिम वार्निंग"
        ],
        "police case": [
            "police case", "police case panniduvom", "police case file panniduvom",
            "police vazhakku", "போலீஸ் வழக்கு", "police la complaint", "fir panniduvom",
            "पुलिस केस", "एफआईआर", "पुलिस में शिकायत", "कानूनी कार्रवाई", "पुलिस कार्रवाई",
            "पुलिस में केस", "एफआईआर दर्ज", "पुलिस शिकायत", "कानूनी मामला", "पुलिस मामला"
        ],
        "court summons": [
            "court summons", "court la azhippu", "summons notice", "court varavu",
            "சட்ட நடவடிக்கை", "legal notice", "court case vandiruchu",
            "कोर्ट समन", "कानूनी नोटिस", "अदालत का आदेश", "कोर्ट नोटिस", "कानूनी आदेश",
            "अदालत समन", "कोर्ट का आदेश", "कानूनी कार्रवाई", "अदालत नोटिस", "कोर्ट कार्रवाई"
        ],

        # Government / Tax
        "income tax": [
            "income tax", "income tax kudunga", "tax payment", "வருமான வரி",
            "tax kudunga", "gst payment", "tax settle pannunga",
            "आयकर", "टैक्स भुगतान", "जीएसटी", "कर भुगतान", "इनकम टैक्स", "टैक्स पेमेंट",
            "आयकर भुगतान", "टैक्स सेटल", "कर सेटलमेंट", "टैक्स बकाया", "आयकर बकाया", "जीएसटी भुगतान"
        ],
        "aadhaar": [
            "aadhaar", "aadhaar number kudunga", "aadhaar details", "aadhaar card",
            "aadhaar card number", "ஆதார்", "aadhar", "adhar",
            "आधार", "आधार नंबर", "आधार कार्ड", "आधार की जानकारी", "आधार नंबर बताइए",
            "आधार कार्ड नंबर", "आधार वेरिफाई", "आधार सत्यापित", "आधार नंबर दीजिए", "आधार डिटेल्स"
        ],
        "pan card": [
            "pan card", "pan card details kudunga", "pan number", "pan card number",
            "pan details", "பான் கார்டு", "pancard", "paand card",
            "पैन कार्ड", "पैन नंबर", "पैन की जानकारी", "पैन कार्ड नंबर", "पैन बताइए",
            "पैन नंबर दीजिए", "पैन वेरिफाई", "पैन सत्यापित", "पैन डिटेल्स", "पैन कार्ड डिटेल्स"
        ],
        "visa cancelled": [
            "visa cancelled", "visa cancel aagidum", "visa reject aagidum",
            "visa termination", "விசா ரத்து செய்யப்பட்டது",
            "वीजा रद्द", "वीजा कैंसल", "वीजा रद्द कर दिया गया", "वीजा रद्दीकरण",
            "वीजा रद्द हो गया", "वीजा कैंसल हो गया", "वीजा रद्द कर दिया", "वीजा रद्दीकरण नोटिस"
        ],

        # Delivery / Logistics
        "package held": [
            "package held", "package block aayiduchu", "parcel held", "parcel detained",
            "பேக்கேஜ் தடுக்கப்பட்டது", "courier block aayiduchu", "package stop panniduchu",
            "पैकेज रोक", "पार्सल रोक", "कूरियर रोक", "पैकेज रुका हुआ", "पैकेज ब्लॉक",
            "पार्सल ब्लॉक", "कूरियर ब्लॉक", "पैकेज रोक दिया गया", "पार्सल रोक दिया गया", "कूरियर रोक दिया गया"
        ],
        "delivery problem": [
            "delivery problem", "delivery issue", "delivery problem irukku", "delivery fail",
            "டெலிவரி சிக்கல்", "parcel problem", "delivery delay",
            "डिलीवरी समस्या", "पार्सल समस्या", "डिलीवरी में देरी", "डिलीवरी इश्यू",
            "पार्सल इश्यू", "डिलीवरी फेल", "पार्सल फेल", "डिलीवरी में समस्या", "पार्सल में समस्या"
        ],
        "customs clearance fee": [
            "customs clearance fee", "customs fee", "customs la stop aayiduchu",
            "customs clearance kudunga", "customs la irukku", "customs charge",
            "कस्टम फीस", "कस्टम क्लीयरेंस", "कस्टम चार्ज", "कस्टम फीस भुगतान",
            "कस्टम क्लीयरेंस फीस", "कस्टम चार्ज भुगतान", "कस्टम फीस दीजिए", "कस्टम क्लीयरेंस भुगतान"
        ],

        # Lottery / Loans
        "lottery winner": [
            "lottery winner", "lottery win panniduchu", "congratulations you won",
            "பரிசு வெற்றி", "jackpot win", "prize money win pannirukeenga",
            "लॉटरी विजेता", "लॉटरी जीत", "बधाई हो आप जीत गए", "पुरस्कार जीत", "लॉटरी विनर",
            "लॉटरी में जीत", "बधाई हो आप जीते", "पुरस्कार मिला", "लॉटरी में सफल", "जैकपॉट जीत"
        ],
        "loan approval": [
            "loan approval", "loan approve panniduchu", "loan approve pannidum",
            "loan sanction", "கடன் அனுமதி", "quick loan approve",
            "लोन स्वीकृति", "लोन मंजूर", "लोन अप्रूवल", "क्विक लोन", "लोन स्वीकृत",
            "लोन मंजूरी", "लोन अप्रूव", "लोन सैंक्शन", "लोन स्वीकृत हो गया", "लोन मंजूर हो गया"
        ],
        "instant loan": [
            "instant loan", "quick loan", "immediate loan", "உடனடி கடன்",
            "loan tharum", "loan instant ah kudupom",
            "तुरंत लोन", "क्विक लोन", "इंस्टेंट लोन", "फौरन लोन", "तत्काल लोन",
            "जल्दी लोन", "शीघ्र लोन", "तुरंत लोन मिलेगा", "क्विक लोन मिलेगा", "इंस्टेंट लोन मिलेगा"
        ],

        # Tech Support
        "microsoft support": [
            "microsoft support", "microsoft helpline", "windows license expired",
            "microsoft call center", "windows activation expired",
            "माइक्रोसॉफ्ट सपोर्ट", "विंडोज लाइसेंस", "माइक्रोसॉफ्ट हेल्पलाइन", "माइक्रोसॉफ्ट सहायता",
            "विंडोज लाइसेंस एक्सपायर", "माइक्रोसॉफ्ट कॉल सेंटर", "विंडोज एक्टिवेशन एक्सपायर", "माइक्रोसॉफ्ट सपोर्ट टीम"
        ],
        "your device is hacked": [
            "your device is hacked", "system hack aayiduchu", "ungal phone hack aayiduchu",
            "ungal device la virus", "உங்கள் சாதனம் ஹாக் செய்யப்பட்டது",
            "आपका डिवाइस हैक", "सिस्टम हैक", "फोन हैक", "वायरस", "आपका फोन हैक",
            "आपका कंप्यूटर हैक", "सिस्टम में वायरस", "फोन में वायरस", "डिवाइस में वायरस", "सिस्टम कंप्रोमाइज"
        ],
        "remote access": [
            "remote access", "teamviewer", "anydesk", "remote login",
            "connect pannunga", "screen share pannunga",
            "रिमोट एक्सेस", "टीम व्यूअर", "एनीडेस्क", "स्क्रीन शेयर", "रिमोट लॉगिन",
            "रिमोट कनेक्शन", "टीम व्यूअर कनेक्ट", "एनीडेस्क कनेक्ट", "स्क्रीन शेयर करें", "रिमोट एक्सेस दीजिए"
        ],

        # Charity / Donation
        "donation request": [
            "donation request", "ngo donation", "donation kudunga", "ngo fund kudunga",
            "charity fund", "relief fund", "sahayam kudunga", "kainkarya fund",
            "दान अनुरोध", "एनजीओ दान", "चैरिटी फंड", "राहत कोष", "दान का अनुरोध",
            "एनजीओ फंड", "चैरिटी फंड दान", "राहत कोष दान", "दान कीजिए", "फंड दीजिए", "सहायता दीजिए"
        ],

        # Extra Low Risk
        "verify your account": [
            "verify your account", "confirm your account", "validate your account details",
            "உங்கள் கணக்கை சரிபார்க்கவும்",
            "खाता सत्यापित", "खाता पुष्टि", "खाता वेरिफाई", "अकाउंट वेरिफाई",
            "खाता कन्फर्म", "अकाउंट कन्फर्म", "खाता वैलिडेट", "अकाउंट वैलिडेट", "खाता सत्यापन", "अकाउंट सत्यापन"
        ],

        # Additional Hindi scam keywords
        "expired": [
            "expired", "expire", "expiry", "expired aayiduchu", "expire aagidum",
            "एक्सपाइर", "एक्सपायर", "एक्सपायर्ड", "एक्सपायर हो गया", "एक्सपायर हो गया है",
            "एक्सपायर हो जाएगा", "एक्सपायर हो चुका", "एक्सपायर हो चुका है"
        ],
        "number": [
            "number", "numbar", "number kudunga", "number solunga",
            "नंबर", "नंबर बताइए", "नंबर दीजिए", "नंबर बोलूंगा", "नंबर बताओ", "नंबर दो"
        ],
        "rupees": [
            "rupees", "rupee", "rs", "rupai", "rupai kudunga",
            "रुपए", "रुपया", "रुपये", "रुपए दीजिए", "रुपया दीजिए", "रुपये दीजिए",
            "रुपए भेजें", "रुपया भेजें", "रुपये भेजें", "रुपए ट्रांसफर", "रुपया ट्रांसफर"
        ],
        "money": [
            "money", "money kudunga", "money solunga", "money transfer",
            "पैसा", "पैसे", "पैसा दीजिए", "पैसे दीजिए", "पैसा भेजें", "पैसे भेजें",
            "धन", "धन दीजिए", "धन भेजें", "राशि", "राशि दीजिए", "राशि भेजें"
        ],
        "quick": [
            "quick", "quickly", "jaldi", "turant", "turant ah",
            "जल्दी", "जल्दी से", "तुरंत", "फौरन", "शीघ्र", "तत्काल", "जल्दी करो", "जल्दी दो"
        ],
        "sell": [
            "sell", "sell pannu", "sell pannunga", "sell aagidum",
            "बेचिए", "बेचो", "बेच दीजिए", "बेच दो", "बेचना", "बेच देना", "बेच दीजिएगा"
        ]
    }

    def _va_get_language_name(lang_code: str) -> str:
        """Convert language code to full language name"""
        lang_map = {
            "en": "English",
            "hi": "Hindi", 
            "ta": "Tamil",
            "te": "Telugu",
            "bn": "Bengali",
            "mr": "Marathi",
            "gu": "Gujarati",
            "kn": "Kannada",
            "ml": "Malayalam",
            "pa": "Punjabi",
            "ur": "Urdu",
            "ar": "Arabic",
            "zh": "Chinese",
            "ja": "Japanese",
            "ko": "Korean",
            "fr": "French",
            "de": "German",
            "es": "Spanish",
            "it": "Italian",
            "pt": "Portuguese",
            "ru": "Russian"
        }
        return lang_map.get(lang_code, lang_code.title())

    _va_risk_weights = {
        "High": [
            "otp", "atm pin", "credit card", "debit card", "upi id",
            "account blocked", "account suspended", "loan approval",
            "lottery winner", "police case", "customs clearance fee",
            "aadhaar", "pan card", "visa cancelled", "bank details", "instant loan", "remote access",
            "expired", "rupees", "money"
        ],
        "Medium": [
            "urgent", "immediately", "delivery problem", "income tax",
            "package held", "donation request", "microsoft support",
            "your device is hacked", "court summons", "number", "quick", "sell"
        ],
        "Low": ["final notice", "verify your account"]
    }

    # Email Phishing Detection Keywords
    _email_phishing_keywords = {
        "high_risk": [
            "urgent", "immediate action", "verify your account", "password expired", "reset password",
            "update your details", "login now", "confirm your identity", "account suspended",
            "unusual activity", "unauthorized access", "security alert", "confidential",
            "wire transfer", "payment instruction", "invoice attached", "outstanding balance",
            "payment overdue", "final notice", "settlement required", "account locked",
            "risk of closure", "account verification", "login required", "claim your prize",
            "lottery winner", "free gift", "exclusive offer", "congratulations",
            "bank account details", "social security number", "urgent request", "click here",
            "act now", "limited time", "paypal", "zelle", "venmo", "tax refund",
            "final warning", "payment confirmation", "attached document"
        ],
        "medium_risk": [
            "settlement", "class action", "legal notice", "invoice", "quotation",
            "purchase order", "delivery pending", "tracking number", "fedex", "ups", "dhl",
            "shipment delay", "payroll update", "salary adjustment", "hr request",
            "benefits enrollment", "confidential report", "board meeting", "executive request",
            "it support", "system update", "compliance review", "business proposal",
            "procurement", "contract review", "vendor registration", "account update",
            "customer support", "dispute resolution", "loan approval", "credit score",
            "invoice reminder"
        ],
        "low_risk": [
            "special offer", "free trial", "subscribe now", "unsubscribe here", "newsletter",
            "promotion", "discount", "sale ends soon", "bonus", "earn money", "work from home",
            "weight loss", "miracle cure", "crypto investment", "nft offer", "forex trading",
            "casino", "gambling", "hot singles", "dating site", "adult content",
            "limited seats", "vip access", "marketing campaign", "partnership opportunity",
            "exclusive deal", "influencer program", "loyalty reward", "product review",
            "click to learn more"
        ]
    }

    def _va_detect_scams(text: str, threshold: int = 80):
        text = text.lower()
        matches = []
        total_score = 0
        for base_kw, variants in _va_keyword_variants.items():
            for v in variants:
                if v.lower() in text:
                    score = 100
                else:
                    score = _va_fuzz.partial_ratio(text, v.lower())
                if score >= threshold:
                    if base_kw in _va_risk_weights["High"]:
                        weight = 3
                    elif base_kw in _va_risk_weights["Medium"]:
                        weight = 2
                    else:
                        weight = 1
                    matches.append((base_kw, v, score, weight))
                    total_score += weight
        return matches, total_score

    def _email_detect_phishing(email_content: str):
        """Detect phishing attempts in email content using comprehensive keyword analysis"""
        email_lower = email_content.lower()
        
        # Initialize detection results
        phishing_results = {
            "high_risk_matches": [],
            "medium_risk_matches": [],
            "low_risk_matches": [],
            "total_risk_score": 0,
            "risk_level": "Low",
            "confidence": 0.0
        }
        
        # Check for high-risk keywords
        for keyword in _email_phishing_keywords["high_risk"]:
            if keyword in email_lower:
                phishing_results["high_risk_matches"].append(keyword)
        
        # Check for medium-risk keywords
        for keyword in _email_phishing_keywords["medium_risk"]:
            if keyword in email_lower:
                phishing_results["medium_risk_matches"].append(keyword)
        
        # Check for low-risk keywords
        for keyword in _email_phishing_keywords["low_risk"]:
            if keyword in email_lower:
                phishing_results["low_risk_matches"].append(keyword)
        
        # Calculate risk score (weighted)
        high_risk_score = len(phishing_results["high_risk_matches"]) * 10
        medium_risk_score = len(phishing_results["medium_risk_matches"]) * 5
        low_risk_score = len(phishing_results["low_risk_matches"]) * 2
        
        phishing_results["total_risk_score"] = high_risk_score + medium_risk_score + low_risk_score
        
        # Determine risk level and confidence
        if phishing_results["total_risk_score"] >= 20:
            phishing_results["risk_level"] = "High"
            phishing_results["confidence"] = min(0.9, 0.5 + (phishing_results["total_risk_score"] / 100))
        elif phishing_results["total_risk_score"] >= 10:
            phishing_results["risk_level"] = "Medium"
            phishing_results["confidence"] = min(0.7, 0.3 + (phishing_results["total_risk_score"] / 100))
        elif phishing_results["total_risk_score"] >= 5:
            phishing_results["risk_level"] = "Low"
            phishing_results["confidence"] = min(0.5, 0.1 + (phishing_results["total_risk_score"] / 100))
        else:
            phishing_results["risk_level"] = "Very Low"
            phishing_results["confidence"] = 0.1
        
        return phishing_results

    def _get_phishing_recommendations(risk_level: str, risk_score: int) -> str:
        """Generate specific recommendations based on phishing risk level"""
        if risk_level == "High":
            return """- 🚨 HIGH RISK: Do NOT click any links or download attachments
- Do NOT provide any personal or financial information
- Delete this email immediately
- Report to your IT security team
- Check your accounts for unauthorized activity"""
        elif risk_level == "Medium":
            return """- ⚠️ MEDIUM RISK: Exercise extreme caution
- Verify sender through official channels before responding
- Do NOT click suspicious links
- Contact the organization directly if legitimate
- Monitor your accounts for unusual activity"""
        elif risk_level == "Low":
            return """- ⚡ LOW RISK: Be cautious but may be legitimate
- Verify sender authenticity
- Check for spelling/grammar errors
- Look for suspicious URLs or attachments
- When in doubt, contact the sender directly"""
        else:
            return """- ✅ VERY LOW RISK: Email appears safe
- Standard email security practices apply
- Verify sender if unexpected
- Report any suspicious activity"""

    def _va_validate_audio_file(audio_file: str) -> bool:
        # Keep validation lightweight: just check existence; decoding will be handled with fallbacks
        return _va_os.path.exists(audio_file)

    def _va_convert_to_wav(input_path: str) -> str:
        """Convert arbitrary audio to WAV using ffmpeg if available. Returns new path or empty string on failure."""
        try:
            out_path = _va_os.path.join(_VA_SAVE_DIR, f"converted_{_va_os.path.basename(input_path)}.wav")
            import subprocess as _va_subprocess
            result = _va_subprocess.run([
                "ffmpeg", "-y", "-i", input_path, "-ar", "16000", "-ac", "1", out_path
            ], capture_output=True)
            if result.returncode == 0 and _va_os.path.exists(out_path):
                return out_path
            return ""
        except Exception:
            return ""

    def _va_save_uploaded_audio(temp_path: str) -> str:
        try:
            file_name = _va_os.path.basename(temp_path)
            new_path = _va_os.path.join(_VA_SAVE_DIR, file_name)
            _va_shutil.copy(temp_path, new_path)
            try:
                _va_os.chmod(new_path, 0o666)
            except Exception:
                pass
            return new_path
        except Exception:
            return ""

    def _va_preprocess_audio(audio_file: str):
        # Try direct decode
        try:
            y, sr = _va_librosa.load(audio_file, sr=16000)
            y_reduced = _va_nr.reduce_noise(y=y, sr=sr, prop_decrease=0.8)
            return y_reduced, sr
        except Exception:
            # Fallback: convert to wav via ffmpeg then decode
            converted = _va_convert_to_wav(audio_file)
            if not converted:
                return None, None
            try:
                y, sr = _va_librosa.load(converted, sr=16000)
                y_reduced = _va_nr.reduce_noise(y=y, sr=sr, prop_decrease=0.8)
                return y_reduced, sr
            except Exception:
                return None, None
            finally:
                try:
                    if _va_os.path.exists(converted):
                        _va_os.remove(converted)
                except Exception:
                    pass

    def _va_extract_audio_features(audio_file: str):
        y, sr = _va_preprocess_audio(audio_file)
        if y is None:
            return {"pitch_mean": 0, "energy_mean": 0, "pause_ratio": 0}
        pitches, magnitudes = _va_librosa.piptrack(y=y, sr=sr)
        pitch_mean = float(_va_np.mean(pitches[pitches > 0])) if _va_np.any(pitches > 0) else 0.0
        rms = _va_librosa.feature.rms(y=y)[0]
        energy_mean = float(_va_np.mean(rms))
        threshold = 0.02
        pauses = len([x for x in rms if x < threshold]) / len(rms)
        return {"pitch_mean": pitch_mean, "energy_mean": energy_mean, "pause_ratio": float(pauses)}

    def _va_estimate_gender_from_audio(y, sr):
        """Estimate speaker gender using fundamental frequency as a lightweight heuristic.

        Returns: (label: str, confidence: float)
        label in {"male", "female", "unknown"}; confidence in [0,1].
        """
        try:
            # Use librosa.pyin for more robust f0 when available (librosa>=0.8)
            f0, voiced_flag, voiced_probs = _va_librosa.pyin(
                y,
                fmin=50,
                fmax=400,
                sr=sr,
            )
            valid_f0 = f0[_va_np.isfinite(f0)]
            if valid_f0.size == 0:
                raise ValueError("no f0")
            median_f0 = float(_va_np.median(valid_f0))
        except Exception:
            # Fallback to piptrack median
            pitches, mags = _va_librosa.piptrack(y=y, sr=sr)
            voiced = pitches[pitches > 0]
            if voiced.size == 0:
                return "unknown", 0.0
            median_f0 = float(_va_np.median(voiced))

        # Typical f0 ranges (approx): male 85–180 Hz, female 165–255 Hz
        # We'll use a soft threshold around 165 Hz
        if median_f0 <= 0:
            return "unknown", 0.0
        # Compute distance from threshold to derive a soft confidence
        threshold_hz = 165.0
        max_delta = 120.0  # saturation ~120 Hz away from threshold
        delta = abs(median_f0 - threshold_hz)
        confidence = max(0.0, min(1.0, delta / max_delta))
        label = "female" if median_f0 > threshold_hz else "male"
        return label, float(confidence)

    def _va_transcribe_audio(audio_file: str, language: str = "auto"):
        try:
            model = _va_whisper.load_model("large")
            transcribe_kwargs = {"language": language if language != "auto" else None}
            result = model.transcribe(audio_file, **transcribe_kwargs)
            detected_lang = result.get("language", "unknown")
            confidence = _va_np.mean([s.get("avg_logprob", 0.0) for s in result.get("segments", [])]) if result.get("segments") else 0.0
            return {"success": True, "text": result.get("text", "").lower(), "language": detected_lang, "confidence": float(confidence)}
        except Exception as e:
            return {"success": False, "message": f"Whisper transcription failed: {str(e)}"}

    def _va_analyze_text(text: str):
        # Lazy initialize NLP pipelines
        if _va_models["nlp_classifier_en"] is None:
            _va_models["nlp_classifier_en"] = _va_pipeline("text-classification", model="distilbert-base-uncased-finetuned-sst-2-english")
        if _va_models["nlp_ner_en"] is None:
            _va_models["nlp_ner_en"] = _va_pipeline("ner", model="dslim/bert-base-NER")
        if _va_models["nlp_classifier_ta"] is None:
            _va_models["nlp_classifier_ta"] = _va_pipeline("text-classification", model="Vasanth/tamil-sentiment-distilbert")
        if _va_models["nlp_ner_ta"] is None:
            # Prefer env-configured model/token; fall back to a public multilingual NER
            _ta_ner_model = _va_os.environ.get("TA_NER_MODEL", "ai4bharat/IndicNER")
            _hf_token = _va_os.environ.get("HF_TOKEN")
            try:
                if _hf_token:
                    _va_models["nlp_ner_ta"] = _va_pipeline("ner", model=_ta_ner_model, token=_hf_token)
                else:
                    _va_models["nlp_ner_ta"] = _va_pipeline("ner", model=_ta_ner_model)
            except Exception as _e:
                _va_logging.warning(f"Tamil NER model '{_ta_ner_model}' unavailable ({_e}). Falling back to public multilingual NER.")
                _va_models["nlp_ner_ta"] = _va_pipeline("ner", model="Babelscape/wikineural-multilingual-ner")
        # Skip Hindi NLP models for now - rely on keyword detection only
        _va_models["nlp_classifier_hi"] = None
        _va_models["nlp_ner_hi"] = None

        results = {}
        en_sent = _va_models["nlp_classifier_en"](text, truncation=True, max_length=512)
        en_score = en_sent[0]["score"] if en_sent[0]["label"] == "NEGATIVE" else 1 - en_sent[0]["score"]
        en_entities = _va_models["nlp_ner_en"](text)

        ta_sent = _va_models["nlp_classifier_ta"](text, truncation=True, max_length=512)
        ta_negative = next((s["score"] for s in ta_sent if s["label"] == "LABEL_1"), 0.0)
        ta_entities = _va_models["nlp_ner_ta"](text)

        # Hindi analysis - rely on keyword detection only
        hi_negative = 0.0
        hi_entities = []

        matches, scam_score = _va_detect_scams(text, threshold=80)
        keyword_score = min(scam_score / 10, 1.0)
        sentiment_score = max(en_score, ta_negative, hi_negative)
        sensitive_entities = len(en_entities) + len(ta_entities) + len(hi_entities)

        results["sentiment_score"] = float(sentiment_score)
        results["sensitive_entities"] = int(sensitive_entities)
        results["keyword_score"] = float(keyword_score)
        results["matched_keywords"] = matches
        return results

    def _va_predict_gender_pretrained(audio_file: str):
        """Predict gender using a pretrained audio classification model (AST on AudioSet).

        Maps AudioSet labels 'Female speech, woman speaking' and 'Male speech, man speaking' to gender.
        Returns: {"gender": str, "gender_confidence": float}
        """
        try:
            if _va_models["audio_gender_cls"] is None:
                # Lazy init HF audio-classification pipeline
                _va_models["audio_gender_cls"] = _va_pipeline(
                    task="audio-classification",
                    model="MIT/ast-finetuned-audioset-10-10-0.4593"
                )
            clf = _va_models["audio_gender_cls"]
            outputs = clf(audio_file)
            # outputs: list of dicts with 'label' and 'score'
            male_score = 0.0
            female_score = 0.0
            for item in outputs:
                label = item.get("label", "").lower()
                score = float(item.get("score", 0.0))
                if "male speech" in label or "man speaking" in label:
                    male_score = max(male_score, score)
                if "female speech" in label or "woman speaking" in label:
                    female_score = max(female_score, score)
            if male_score == 0.0 and female_score == 0.0:
                return {"gender": "unknown", "gender_confidence": 0.0}
            if male_score > female_score:
                conf = male_score / max(1e-6, (male_score + female_score))
                return {"gender": "male", "gender_confidence": float(conf)}
            else:
                conf = female_score / max(1e-6, (male_score + female_score))
                return {"gender": "female", "gender_confidence": float(conf)}
        except Exception:
            return {"gender": "unknown", "gender_confidence": 0.0}

    def _va_simple_vad(y, sr):
        """Return voiced samples using simple energy gating (no external deps)."""
        try:
            frame_length = int(0.025 * sr)
            hop_length = int(0.010 * sr)
            if frame_length <= 0 or hop_length <= 0:
                return y
            rms = _va_librosa.feature.rms(y=y, frame_length=frame_length, hop_length=hop_length)[0]
            if rms.size == 0:
                return y
            thresh = float(_va_np.median(rms)) * 0.6
            voiced_frames = _va_np.where(rms > thresh)[0]
            if voiced_frames.size == 0:
                return y
            mask = _va_np.zeros_like(y, dtype=bool)
            for idx in voiced_frames:
                s = idx * hop_length
                e = min(len(y), s + frame_length)
                mask[s:e] = True
            return y[mask] if _va_np.any(mask) else y
        except Exception:
            return y

    def _va_gender_from_spectral(y, sr):
        """Rule-based spectral proxy: higher centroid / zcr leans female; lower leans male."""
        try:
            centroid = _va_librosa.feature.spectral_centroid(y=y, sr=sr)[0]
            zcr = _va_librosa.feature.zero_crossing_rate(y)[0]
            if centroid.size == 0 or zcr.size == 0:
                return "unknown", 0.0
            c_med = float(_va_np.median(centroid))  # Hz
            z_med = float(_va_np.median(zcr))
            # Heuristic thresholds tuned for 16kHz; centroid often 1500-3500 Hz
            female_score = 0.0
            male_score = 0.0
            if c_med > 2000:
                female_score += 0.6
            else:
                male_score += 0.6
            if z_med > 0.07:
                female_score += 0.4
            else:
                male_score += 0.4
            total = female_score + male_score
            if total <= 0:
                return "unknown", 0.0
            if female_score > male_score:
                return "female", float(female_score / total)
            if male_score > female_score:
                return "male", float(male_score / total)
            return "unknown", 0.0
        except Exception:
            return "unknown", 0.0

    def _va_gender_ensemble(audio_file: str, y_wave, sr_wave):
        """Ensemble: pretrained AST + f0 heuristic + spectral proxy + VAD filtering for mimicry robustness."""
        # 1) Pretrained classifier on file
        ast_pred = _va_predict_gender_pretrained(audio_file)
        ast_label = ast_pred.get("gender", "unknown")
        ast_conf = float(ast_pred.get("gender_confidence", 0.0))

        # 2) VAD + f0 heuristic and spectral proxy on voiced signal
        f0_label = "unknown"
        f0_conf = 0.0
        spec_label = "unknown"
        spec_conf = 0.0
        if y_wave is not None and sr_wave:
            y_voiced = _va_simple_vad(y_wave, sr_wave)
            if y_voiced is not None and y_voiced.size >= int(0.8 * sr_wave):  # require ~0.8s voiced
                f0_label, f0_conf = _va_estimate_gender_from_audio(y_voiced, sr_wave)
                spec_label, spec_conf = _va_gender_from_spectral(y_voiced, sr_wave)

        # Voting & confidence blending
        votes = [lab for lab in [ast_label, f0_label, spec_label] if lab in ("male", "female")]
        if not votes:
            return {"gender": ast_label, "gender_confidence": ast_conf}
        male_votes = votes.count("male")
        female_votes = votes.count("female")
        # Female-tilt override: if AST says male with low confidence but both f0/spectral lean female with decent confidence, prefer female
        if (ast_label == "male" and ast_conf < 0.7) and (
            (f0_label == "female" and f0_conf >= 0.6) or (spec_label == "female" and spec_conf >= 0.6)
        ):
            final_label = "female"
            confs = []
            if f0_label == "female":
                confs.append(f0_conf)
            if spec_label == "female":
                confs.append(spec_conf)
            # blend with (1-ast_conf) to counteract low AST confidence
            confs.append(max(0.0, 1.0 - ast_conf) * 0.5)
            final_conf = float(_va_np.mean(confs)) if confs else 0.6
            return {"gender": final_label, "gender_confidence": max(0.0, min(1.0, final_conf))}

        if male_votes == female_votes:
            # Disagreement → unknown with lowered confidence to avoid mimicry errors
            return {"gender": "unknown", "gender_confidence": max(ast_conf, f0_conf, spec_conf) * 0.5}
        final_label = "male" if male_votes > female_votes else "female"
        # Confidence: average of contributors supporting final_label
        confs = []
        if ast_label == final_label:
            confs.append(ast_conf)
        if f0_label == final_label:
            confs.append(f0_conf)
        if spec_label == final_label:
            confs.append(spec_conf)
        final_conf = float(_va_np.mean(confs)) if confs else ast_conf
        # Calibrate: penalize if any strong disagreement exists
        if (ast_label != final_label and ast_conf > 0.6) or (f0_label != final_label and f0_conf > 0.6) or (spec_label != final_label and spec_conf > 0.6):
            final_conf *= 0.75
        return {"gender": final_label, "gender_confidence": max(0.0, min(1.0, final_conf))}

    def _va_calculate_risk_score(audio_features, text_analysis, transcription_confidence: float) -> float:
        pitch_score = min(audio_features["pitch_mean"] / 500.0, 1.0)
        energy_score = min(audio_features["energy_mean"] / 0.1, 1.0)
        pause_score = float(audio_features["pause_ratio"]) if audio_features else 0.0
        audio_risk = 0.4 * pitch_score + 0.3 * energy_score + 0.3 * pause_score
        text_risk = (0.5 * text_analysis["sentiment_score"] +
                     0.4 * text_analysis["keyword_score"] +
                     0.1 * (text_analysis["sensitive_entities"] / max(1, text_analysis["sensitive_entities"])))
        confidence_weight = min(max((transcription_confidence + 4) / 4, 0), 1)
        final_risk = (0.3 * audio_risk + 0.7 * text_risk) * confidence_weight
        return float(final_risk)

    def _va_process_audio_file(audio_path: str, user_corrected_text: str | None = None):
        # Work directly on uploaded temp file to avoid copy issues on Windows
        exists = _va_validate_audio_file(audio_path)
        if not exists:
            try:
                size = _va_os.path.getsize(audio_path)
            except Exception:
                size = -1
            return {"risk_score": 0.0, "message": f"Invalid or inaccessible audio file (path='{audio_path}', exists={exists}, size={size})."}
        audio_features = _va_extract_audio_features(audio_path)
        # Ensemble gender prediction (pretrained + heuristics + spectral)
        y_wave, sr_wave = _va_preprocess_audio(audio_path)
        gender_pred = _va_gender_ensemble(audio_path, y_wave, sr_wave)
        transcription = _va_transcribe_audio(audio_path, language="auto")
        if not transcription.get("success"):
            # Even on transcription failure, try to return gender when possible
            gender_obj = dict(gender_pred)
            base = {"risk_score": 0.0, "message": transcription.get("message", "Transcription failed"), "audio_features": audio_features}
            base.update(gender_obj)
            return base
        text_to_analyze = (user_corrected_text or transcription.get("text", "")).lower()
        text_analysis = _va_analyze_text(text_to_analyze)
        risk_score = _va_calculate_risk_score(audio_features, text_analysis, float(transcription.get("confidence", 0.0)))
        result = {
            "risk_score": risk_score,
            "audio_features": audio_features,
            "text": text_to_analyze,
            "language": transcription.get("language", "unknown"),
            "text_analysis": text_analysis,
            "transcription_confidence": float(transcription.get("confidence", 0.0))
        }
        # Attach ensemble gender result
        result["gender"] = gender_pred.get("gender", "unknown")
        result["gender_confidence"] = float(gender_pred.get("gender_confidence", 0.0))
        return result

    @app.post("/api/voice-analyze")
    async def voice_analyze(file: UploadFile = File(...), corrected_text: str | None = Form(None), current_user: dict = Depends(get_current_user)):
        try:
            # Save uploaded temp file
            tmp_path = os.path.join(_VA_SAVE_DIR, f"_tmp_{int(time.time())}_{file.filename}")
            with open(tmp_path, "wb") as f:
                f.write(await file.read())

            result = _va_process_audio_file(tmp_path, corrected_text)

            # Build simplified alert message similar to Gradio UI
            if "message" in result:
                alert = result["message"]
                if alert.startswith("Invalid"):
                    alert += "\nSuggestion: Convert to WAV using FFmpeg: 'ffmpeg -i yourfile.mp3 yourfile_converted.wav'"
            else:
                alert = "Alert: Potential vishing call detected!" if result.get("risk_score", 0) > 0.5 else "No significant vishing indicators detected."

            matched = result.get("text_analysis", {}).get("matched_keywords", [])
            matched_keywords = [
                {"base": base, "variant": variant, "score": score, "weight": weight}
                for base, variant, score, weight in matched
            ]

            # Convert matched keywords to string for database storage
            detected_keywords_str = ", ".join([f"{kw['base']} ({kw['variant']})" for kw in matched_keywords])

            # Save to database
            save_voice_analysis_results(
                filename=file.filename,
                alert_message=alert,
                risk_score=float(result.get("risk_score", 0.0)),
                transcribed_text=result.get("text", ""),
                language_info=_va_get_language_name(result.get("language", "unknown")),
                detected_keywords=detected_keywords_str,
                user_email=current_user["email"]
            )

            response = {
                "risk_score": round(float(result.get("risk_score", 0.0)), 4),
                "alert_message": alert,
                "transcribed_text": result.get("text", ""),
                "language_info": _va_get_language_name(result.get("language", "unknown")),
                "audio_features": result.get("audio_features", {}),
                "text_analysis": {k: v for k, v in result.get("text_analysis", {}).items() if k != "matched_keywords"},
                "transcription_confidence": round(float(result.get("transcription_confidence", 0.0)), 4),
                "matched_keywords": matched_keywords
            }
            # Include gender when available
            if "gender" in result:
                response["gender"] = result.get("gender")
            if "gender_confidence" in result:
                response["gender_confidence"] = round(float(result.get("gender_confidence", 0.0)), 4)
            return response
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Voice analysis failed: {str(e)}")
        finally:
            try:
                if 'tmp_path' in locals() and os.path.exists(tmp_path):
                    os.remove(tmp_path)
            except Exception:
                pass
except Exception as _va_import_err:
    # Expose endpoint that returns an informative error if dependencies are missing
    @app.post("/api/voice-analyze")
    async def voice_analyze_unavailable(file: UploadFile = File(...), corrected_text: str | None = Form(None)):
        raise HTTPException(status_code=503, detail=f"Voice analysis dependencies not available: {_va_import_err}")
    
    @app.get("/api/voice-analysis/history")
    async def get_voice_analysis_history_unavailable(current_user: dict = Depends(get_current_user)):
        raise HTTPException(status_code=503, detail=f"Voice analysis history not available: {_va_import_err}")

@app.get("/api/voice-analysis/history")
async def get_voice_analysis_history(current_user: dict = Depends(get_current_user)):
    """Get voice analysis history for the current user"""
    try:
        df = pd.read_sql("""
            SELECT 
                id,
                analysis_date,
                filename,
                alert_message,
                risk_assessment_score,
                transcribed_text,
                language_info,
                detected_keywords
            FROM voice_analysis 
            WHERE user_email = %s
            ORDER BY analysis_date DESC 
            LIMIT 100
        """, engine, params=(current_user["email"],))
        
        return df.to_dict('records')
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error loading voice analysis history: {str(e)}")

@app.get("/api/dashboard/stats")
async def get_dashboard_stats(current_user: dict = Depends(get_current_user)):
    """Get dashboard statistics from all analysis tables"""
    try:
        # Guard helpers for None/NaN coming from SQL aggregates
        def _safe_int(value):
            try:
                if value is None:
                    return 0
                if isinstance(value, float) and value != value:  # NaN
                    return 0
                return int(value)
            except Exception:
                return 0

        def _safe_float(value, default: float = 0.0):
            try:
                if value is None:
                    return default
                if isinstance(value, float) and value != value:  # NaN
                    return default
                return float(value)
            except Exception:
                return default
        # Get enhanced email analysis stats (safe fallback)
        try:
            email_stats = pd.read_sql("""
                SELECT 
                    COUNT(*) as total_emails,
                    COUNT(CASE WHEN system_verdict = 'Suspicious' OR system_verdict = 'Malicious' THEN 1 END) as suspicious_emails,
                    COUNT(CASE WHEN system_verdict = 'Safe' THEN 1 END) as safe_emails
                FROM enhanced_email_analysis 
                WHERE user_email = %s
            """, engine, params=(current_user["email"],))
        except Exception:
            # Table missing or DB unavailable – return zeros
            email_stats = pd.DataFrame([
                {"total_emails": 0, "suspicious_emails": 0, "safe_emails": 0}
            ])
        
        # Get scan summary stats (safe fallback)
        try:
            scan_stats = pd.read_sql("""
                SELECT 
                    COUNT(*) as total_scans,
                    SUM(critical + high + medium + low + informational) as total_vulnerabilities,
                    SUM(critical) as critical_vulns,
                    SUM(high) as high_vulns,
                    SUM(medium) as medium_vulns,
                    SUM(low) as low_vulns,
                    SUM(informational) as info_vulns
                FROM scan_summary 
                WHERE user_email = %s
            """, engine, params=(current_user["email"],))
        except Exception:
            scan_stats = pd.DataFrame([
                {
                    "total_scans": 0,
                    "total_vulnerabilities": 0,
                    "critical_vulns": 0,
                    "high_vulns": 0,
                    "medium_vulns": 0,
                    "low_vulns": 0,
                    "informational": 0,
                    "info_vulns": 0,
                }
            ])
        
        # Get voice analysis stats (safe fallback)
        try:
            voice_stats = pd.read_sql("""
                SELECT 
                    COUNT(*) as total_voice_analyses,
                    COUNT(CASE WHEN risk_assessment_score >= 0.7 THEN 1 END) as high_risk_voice,
                    COUNT(CASE WHEN risk_assessment_score >= 0.4 AND risk_assessment_score < 0.7 THEN 1 END) as medium_risk_voice,
                    COUNT(CASE WHEN risk_assessment_score < 0.4 THEN 1 END) as low_risk_voice,
                    AVG(risk_assessment_score) as avg_risk_score
                FROM voice_analysis 
                WHERE user_email = %s
            """, engine, params=(current_user["email"],))
        except Exception:
            voice_stats = pd.DataFrame([
                {
                    "total_voice_analyses": 0,
                    "high_risk_voice": 0,
                    "medium_risk_voice": 0,
                    "low_risk_voice": 0,
                    "avg_risk_score": 0.0,
                }
            ])
        
        # Get recent activities (last 7 days) (safe fallback)
        try:
            recent_activities = pd.read_sql("""
                SELECT 
                    'email' as type,
                    filename as title,
                    system_verdict as status,
                    analysis_date as date
                FROM enhanced_email_analysis 
                WHERE user_email = %s AND analysis_date >= NOW() - INTERVAL '7 days'
                UNION ALL
                SELECT 
                    'scan' as type,
                    title,
                    CASE 
                        WHEN critical > 0 OR high > 0 THEN 'High Risk'
                        WHEN medium > 0 THEN 'Medium Risk'
                        ELSE 'Low Risk'
                    END as status,
                    scan_date as date
                FROM scan_summary 
                WHERE user_email = %s AND scan_date >= NOW() - INTERVAL '7 days'
                UNION ALL
                SELECT 
                    'voice' as type,
                    filename as title,
                    CASE 
                        WHEN risk_assessment_score >= 0.7 THEN 'High Risk'
                        WHEN risk_assessment_score >= 0.4 THEN 'Medium Risk'
                        ELSE 'Low Risk'
                    END as status,
                    analysis_date as date
                FROM voice_analysis 
                WHERE user_email = %s AND analysis_date >= NOW() - INTERVAL '7 days'
                ORDER BY date DESC
                LIMIT 10
            """, engine, params=(current_user["email"], current_user["email"], current_user["email"]))
        except Exception:
            recent_activities = pd.DataFrame([])
        
        # Calculate percentages and trends
        email_data = email_stats.iloc[0] if not email_stats.empty else pd.Series({'total_emails': 0, 'suspicious_emails': 0, 'safe_emails': 0})
        scan_data = scan_stats.iloc[0] if not scan_stats.empty else pd.Series({'total_scans': 0, 'total_vulnerabilities': 0, 'critical_vulns': 0, 'high_vulns': 0, 'medium_vulns': 0, 'low_vulns': 0, 'info_vulns': 0})
        voice_data = voice_stats.iloc[0] if not voice_stats.empty else pd.Series({'total_voice_analyses': 0, 'high_risk_voice': 0, 'medium_risk_voice': 0, 'low_risk_voice': 0, 'avg_risk_score': 0})
        
        return {
            "email_analysis": {
                "total_emails": _safe_int(email_data.get('total_emails')),
                "suspicious_emails": _safe_int(email_data.get('suspicious_emails')),
                "safe_emails": _safe_int(email_data.get('safe_emails')),
                "suspicious_rate": round((
                    (_safe_int(email_data.get('suspicious_emails')) / max(_safe_int(email_data.get('total_emails')), 1)) * 100
                ), 1)
            },
            "scan_summary": {
                "total_scans": _safe_int(scan_data.get('total_scans')),
                "total_vulnerabilities": _safe_int(scan_data.get('total_vulnerabilities')),
                "critical_vulns": _safe_int(scan_data.get('critical_vulns')),
                "high_vulns": _safe_int(scan_data.get('high_vulns')),
                "medium_vulns": _safe_int(scan_data.get('medium_vulns')),
                "low_vulns": _safe_int(scan_data.get('low_vulns')),
                "info_vulns": _safe_int(scan_data.get('info_vulns'))
            },
            "voice_analysis": {
                "total_analyses": _safe_int(voice_data.get('total_voice_analyses')),
                "high_risk": _safe_int(voice_data.get('high_risk_voice')),
                "medium_risk": _safe_int(voice_data.get('medium_risk_voice')),
                "low_risk": _safe_int(voice_data.get('low_risk_voice')),
                "avg_risk_score": round(_safe_float(voice_data.get('avg_risk_score')), 2)
            },
            "recent_activities": recent_activities.to_dict('records') if not recent_activities.empty else []
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error loading dashboard statistics: {str(e)}")

@app.get("/api/dashboard/vulnerability-trends")
async def get_vulnerability_trends(current_user: dict = Depends(get_current_user)):
    """Get vulnerability trends over time for the area chart"""
    try:
        # Get vulnerability data grouped by date (last 30 days)
        vulnerability_trends = pd.read_sql("""
            SELECT 
                DATE(scan_date) as date,
                SUM(critical) as critical,
                SUM(high) as high,
                SUM(medium) as medium,
                SUM(low) as low,
                SUM(informational) as informational
            FROM scan_summary 
            WHERE user_email = %s 
            AND scan_date >= NOW() - INTERVAL '30 days'
            GROUP BY DATE(scan_date)
            ORDER BY date ASC
        """, engine, params=(current_user["email"],))
        
        # Convert to list of dictionaries for JSON response
        trends_data = []
        for _, row in vulnerability_trends.iterrows():
            trends_data.append({
                "date": row['date'].strftime('%Y-%m-%d'),
                "Critical": int(row['critical']),
                "High": int(row['high']),
                "Medium": int(row['medium']),
                "Low": int(row['low']),
                "Info": int(row['informational'])
            })
        
        return {"vulnerability_trends": trends_data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error loading vulnerability trends: {str(e)}")

@app.post("/api/email-analyze")
async def email_analyze(file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    """Analyze email file for security threats"""
    try:
        # Read the email file content
        email_content = await file.read()
        email_text = email_content.decode('utf-8', errors='ignore')
        
        # Basic email parsing (you can enhance this with proper email libraries)
        lines = email_text.split('\n')
        
        # Extract basic email information
        sender_domain = "Unknown"
        origin_ip = "Unknown"
        delivered_to = "Unknown"
        system_verdict = "Unknown"
        
        for line in lines:
            line_lower = line.lower()
            if line_lower.startswith('from:'):
                # Extract domain from email address
                email_match = re.search(r'@([^\s>]+)', line)
                if email_match:
                    sender_domain = email_match.group(1)
            elif line_lower.startswith('received:'):
                # Extract IP from received header
                ip_match = re.search(r'from\s+([^\s]+)', line)
                if ip_match:
                    origin_ip = ip_match.group(1)
            elif line_lower.startswith('to:'):
                # Extract recipient
                email_match = re.search(r'([^\s<]+@[^\s>]+)', line)
                if email_match:
                    delivered_to = email_match.group(1)
        
        # Enhanced phishing detection
        phishing_results = _email_detect_phishing(email_text)
        
        # Basic threat analysis
        threat_indicators = []
        
        # Add phishing detection results
        if phishing_results["risk_level"] == "High":
            threat_indicators.append(f"High-risk phishing detected (Score: {phishing_results['total_risk_score']})")
        elif phishing_results["risk_level"] == "Medium":
            threat_indicators.append(f"Medium-risk phishing detected (Score: {phishing_results['total_risk_score']})")
        elif phishing_results["risk_level"] == "Low":
            threat_indicators.append(f"Low-risk phishing indicators (Score: {phishing_results['total_risk_score']})")
        
        # Add specific keyword matches
        if phishing_results["high_risk_matches"]:
            threat_indicators.append(f"High-risk keywords: {', '.join(phishing_results['high_risk_matches'][:3])}")
        if phishing_results["medium_risk_matches"]:
            threat_indicators.append(f"Medium-risk keywords: {', '.join(phishing_results['medium_risk_matches'][:3])}")
        
        # Check for suspicious sender domain
        if any(domain in sender_domain.lower() for domain in ['suspicious', 'fake', 'phishing']):
            threat_indicators.append("Suspicious sender domain")
        
        # Determine system verdict based on phishing results
        if phishing_results["risk_level"] in ["High", "Medium"]:
            system_verdict = "Suspicious"
        elif phishing_results["risk_level"] == "Low":
            system_verdict = "Caution"
        else:
            system_verdict = "Clean"
        
        # Generate enhanced AI report with phishing analysis
        ai_report = f"""
Email Security Analysis Report

File: {file.filename}
Sender Domain: {sender_domain}
Origin IP: {origin_ip}
Delivered To: {delivered_to}
System Verdict: {system_verdict}

PHISHING DETECTION ANALYSIS:
- Risk Level: {phishing_results['risk_level']}
- Risk Score: {phishing_results['total_risk_score']}/100
- Confidence: {phishing_results['confidence']:.1%}

High-Risk Keywords Found: {len(phishing_results['high_risk_matches'])}
{', '.join(phishing_results['high_risk_matches'][:5]) if phishing_results['high_risk_matches'] else 'None'}

Medium-Risk Keywords Found: {len(phishing_results['medium_risk_matches'])}
{', '.join(phishing_results['medium_risk_matches'][:5]) if phishing_results['medium_risk_matches'] else 'None'}

Low-Risk Keywords Found: {len(phishing_results['low_risk_matches'])}
{', '.join(phishing_results['low_risk_matches'][:5]) if phishing_results['low_risk_matches'] else 'None'}

THREAT INDICATORS:
- Total Indicators: {len(threat_indicators)}
- Detected Issues: {', '.join(threat_indicators) if threat_indicators else 'None detected'}

RECOMMENDATIONS:
{_get_phishing_recommendations(phishing_results['risk_level'], phishing_results['total_risk_score'])}
- Verify sender authenticity
- Check for suspicious links or attachments
- Report if suspicious activity is detected
        """.strip()
        
        # Save to database
        save_email_analysis_results(
            filename=file.filename,
            sender_domain=sender_domain,
            origin_ip=origin_ip,
            delivered_to=delivered_to,
            system_verdict=system_verdict,
            ai_report=ai_report,
            user_email=current_user["email"]
        )
        
        return {
            "filename": file.filename,
            "sender_domain": sender_domain,
            "origin_ip": origin_ip,
            "delivered_to": delivered_to,
            "system_verdict": system_verdict,
            "ai_report": ai_report,
            "threat_indicators": threat_indicators,
            "phishing_analysis": {
                "risk_level": phishing_results["risk_level"],
                "risk_score": phishing_results["total_risk_score"],
                "confidence": round(phishing_results["confidence"] * 100, 1),
                "high_risk_keywords": phishing_results["high_risk_matches"],
                "medium_risk_keywords": phishing_results["medium_risk_matches"],
                "low_risk_keywords": phishing_results["low_risk_matches"]
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Email analysis failed: {str(e)}")

@app.post("/api/email-phishing-analysis")
async def email_phishing_analysis(request: dict, current_user: dict = Depends(get_current_user)):
    """Analyze email content for phishing attempts"""
    try:
        email_content = request.get('content', '')
        if not email_content or not email_content.strip():
            raise HTTPException(status_code=400, detail="Email content is required")
        
        # Perform phishing detection
        phishing_results = _email_detect_phishing(email_content)
        
        return {
            "phishing_analysis": {
                "risk_level": phishing_results["risk_level"],
                "risk_score": phishing_results["total_risk_score"],
                "confidence": round(phishing_results["confidence"] * 100, 1),
                "high_risk_keywords": phishing_results["high_risk_matches"],
                "medium_risk_keywords": phishing_results["medium_risk_matches"],
                "low_risk_keywords": phishing_results["low_risk_matches"]
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Phishing analysis failed: {str(e)}")

@app.post("/api/email-analyze-raw")
async def email_analyze_raw(request: EmailAnalysisRequest, current_user: dict = Depends(get_current_user)):
    """Analyze raw email content for security threats"""
    try:
        if not request.content or not request.content.strip():
            raise HTTPException(status_code=400, detail="Email content is required")
        
        email_text = request.content.strip()
        
        # Enhanced email parsing using regex patterns
        lines = email_text.split('\n')
        
        # Extract basic email information with better patterns
        sender_domain = "Unknown"
        origin_ip = "Unknown"
        delivered_to = "Unknown"
        system_verdict = "Unknown"
        
        # Extract sender domain from From header
        for line in lines:
            line_lower = line.lower()
            if line_lower.startswith('from:'):
                # Extract domain from email address
                email_match = re.search(r'@([^\s>]+)', line)
                if email_match:
                    sender_domain = email_match.group(1)
                break
        
        # Extract origin IP from Received headers
        for line in lines:
            line_lower = line.lower()
            if line_lower.startswith('received:'):
                # Look for IP patterns in received headers
                ip_patterns = [
                    r'from\s+([0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3})',
                    r'\[([0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3})\]',
                    r'by\s+([0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3})'
                ]
                for pattern in ip_patterns:
                    ip_match = re.search(pattern, line)
                    if ip_match:
                        origin_ip = ip_match.group(1)
                        break
                if origin_ip != "Unknown":
                    break
        
        # Extract delivered to from To header
        for line in lines:
            line_lower = line.lower()
            if line_lower.startswith('to:'):
                # Extract recipient email
                email_match = re.search(r'([^\s<]+@[^\s>]+)', line)
                if email_match:
                    delivered_to = email_match.group(1)
                break
        
        # Enhanced phishing detection
        phishing_results = _email_detect_phishing(email_text)
        
        # Enhanced threat analysis
        threat_indicators = []
        
        # Add phishing detection results
        if phishing_results["risk_level"] == "High":
            threat_indicators.append(f"High-risk phishing detected (Score: {phishing_results['total_risk_score']})")
        elif phishing_results["risk_level"] == "Medium":
            threat_indicators.append(f"Medium-risk phishing detected (Score: {phishing_results['total_risk_score']})")
        elif phishing_results["risk_level"] == "Low":
            threat_indicators.append(f"Low-risk phishing indicators (Score: {phishing_results['total_risk_score']})")
        
        # Add specific keyword matches
        if phishing_results["high_risk_matches"]:
            threat_indicators.append(f"High-risk keywords: {', '.join(phishing_results['high_risk_matches'][:3])}")
        if phishing_results["medium_risk_matches"]:
            threat_indicators.append(f"Medium-risk keywords: {', '.join(phishing_results['medium_risk_matches'][:3])}")
        
        # Check for suspicious domains
        suspicious_domains = ['suspicious', 'fake', 'phishing', 'scam']
        if any(domain in sender_domain.lower() for domain in suspicious_domains):
            threat_indicators.append("Suspicious sender domain")
        
        # Check for multiple exclamation marks (common in spam)
        if email_text.count('!') > 5:
            threat_indicators.append("Excessive exclamation marks")
        
        # Check for urgency indicators
        urgency_words = ['urgent', 'immediate', 'now', 'today', 'asap']
        if any(word in email_text.lower() for word in urgency_words):
            threat_indicators.append("Urgency indicators detected")
        
        # Check for financial requests
        financial_words = ['bank', 'account', 'money', 'transfer', 'payment']
        if any(word in email_text.lower() for word in financial_words):
            threat_indicators.append("Financial request indicators")
        
        # Determine system verdict based on phishing results
        if phishing_results["risk_level"] in ["High", "Medium"]:
            system_verdict = "Suspicious"
        elif phishing_results["risk_level"] == "Low":
            system_verdict = "Caution"
        else:
            system_verdict = "Clean"
        
        # Generate comprehensive AI report with phishing analysis
        ai_report = f"""
Email Security Analysis Report

File: {request.filename or 'raw_email_content.txt'}
Analysis Date: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}

Basic Information:
- Sender Domain: {sender_domain}
- Origin IP: {origin_ip}
- Delivered To: {delivered_to}
- System Verdict: {system_verdict}

PHISHING DETECTION ANALYSIS:
- Risk Level: {phishing_results['risk_level']}
- Risk Score: {phishing_results['total_risk_score']}/100
- Confidence: {phishing_results['confidence']:.1%}

High-Risk Keywords Found: {len(phishing_results['high_risk_matches'])}
{', '.join(phishing_results['high_risk_matches'][:5]) if phishing_results['high_risk_matches'] else 'None'}

Medium-Risk Keywords Found: {len(phishing_results['medium_risk_matches'])}
{', '.join(phishing_results['medium_risk_matches'][:5]) if phishing_results['medium_risk_matches'] else 'None'}

Low-Risk Keywords Found: {len(phishing_results['low_risk_matches'])}
{', '.join(phishing_results['low_risk_matches'][:5]) if phishing_results['low_risk_matches'] else 'None'}

Security Analysis:
- Threat Indicators Found: {len(threat_indicators)}
- Detected Issues: {', '.join(threat_indicators) if threat_indicators else 'None detected'}

Detailed Findings:
{chr(10).join([f"• {indicator}" for indicator in threat_indicators]) if threat_indicators else "• No security issues detected"}

Risk Assessment:
- Overall Risk Level: {system_verdict}
- Phishing Risk Level: {phishing_results['risk_level']}
- Confidence: {phishing_results['confidence']:.1%}

RECOMMENDATIONS:
{_get_phishing_recommendations(phishing_results['risk_level'], phishing_results['total_risk_score'])}
- Verify sender authenticity through alternative means
- Check for suspicious links or attachments
- Do not provide personal or financial information
- Report suspicious activity to your IT security team
- Consider blocking sender if confirmed malicious

Technical Notes:
- Analysis performed using comprehensive phishing keyword detection
- Results based on high/medium/low risk keyword categories
- Manual verification recommended for critical communications
        """.strip()
        
        # Save to database
        save_email_analysis_results(
            filename=request.filename or 'raw_email_content.txt',
            sender_domain=sender_domain,
            origin_ip=origin_ip,
            delivered_to=delivered_to,
            system_verdict=system_verdict,
            ai_report=ai_report,
            user_email=current_user["email"]
        )
        
        return {
            "filename": request.filename or 'raw_email_content.txt',
            "sender_domain": sender_domain,
            "origin_ip": origin_ip,
            "delivered_to": delivered_to,
            "system_verdict": system_verdict,
            "ai_report": ai_report,
            "threat_indicators": threat_indicators,
            "phishing_analysis": {
                "risk_level": phishing_results["risk_level"],
                "risk_score": phishing_results["total_risk_score"],
                "confidence": round(phishing_results["confidence"] * 100, 1),
                "high_risk_keywords": phishing_results["high_risk_matches"],
                "medium_risk_keywords": phishing_results["medium_risk_matches"],
                "low_risk_keywords": phishing_results["low_risk_matches"]
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Email analysis failed: {str(e)}")

@app.post("/api/email-analyze-enhanced")
async def email_analyze_enhanced(request: dict, current_user: dict = Depends(get_current_user)):
    """Save enhanced email analysis results with Ollama AI report"""
    try:
        # Extract data from the request
        filename = request.get('filename', 'unknown.eml')
        sender_domain = request.get('sender_domain', 'unknown')
        origin_ip = request.get('origin_ip', 'unknown')
        spf_result = request.get('spf_result', 'unknown')
        dkim_result = request.get('dkim_result', 'unknown')
        dmarc_result = request.get('dmarc_result', 'unknown')
        system_verdict = request.get('system_verdict', 'unknown')
        ai_report = request.get('ai_report', '')
        ai_report_status = request.get('ai_report_status', 'unknown')
        ai_model = request.get('ai_model', 'unknown')
        short_summary = request.get('short_summary', '')
        anomalies = request.get('anomalies', [])
        links_count = request.get('links_count', 0)
        attachments_count = request.get('attachments_count', 0)
        route_hops = request.get('route_hops', 0)
        
        # Extract phishing analysis data
        phishing_risk_level = request.get('phishing_risk_level')
        phishing_risk_score = request.get('phishing_risk_score', 0)
        phishing_confidence = request.get('phishing_confidence', 0.0)
        phishing_high_risk_keywords = request.get('phishing_high_risk_keywords', [])
        phishing_medium_risk_keywords = request.get('phishing_medium_risk_keywords', [])
        phishing_low_risk_keywords = request.get('phishing_low_risk_keywords', [])
        
        # Save to enhanced email analysis database
        success = save_enhanced_email_analysis_results(
            filename=filename,
            sender_domain=sender_domain,
            origin_ip=origin_ip,
            spf_result=spf_result,
            dkim_result=dkim_result,
            dmarc_result=dmarc_result,
            system_verdict=system_verdict,
            ai_report=ai_report,
            ai_report_status=ai_report_status,
            ai_model=ai_model,
            short_summary=short_summary,
            anomalies=anomalies,
            links_count=links_count,
            attachments_count=attachments_count,
            route_hops=route_hops,
            user_email=current_user["email"],
            phishing_risk_level=phishing_risk_level,
            phishing_risk_score=phishing_risk_score,
            phishing_confidence=phishing_confidence,
            phishing_high_risk_keywords=phishing_high_risk_keywords,
            phishing_medium_risk_keywords=phishing_medium_risk_keywords,
            phishing_low_risk_keywords=phishing_low_risk_keywords
        )
        
        if success:
            return {
                "status": "success",
                "message": "Enhanced email analysis saved to database",
                "analysis_id": "saved"
            }
        else:
            raise HTTPException(status_code=500, detail="Failed to save enhanced email analysis")
            
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Enhanced email analysis save failed: {str(e)}")

@app.get("/api/phishing-risk-stats")
async def get_phishing_risk_stats(current_user: dict = Depends(get_current_user)):
    """Get phishing risk statistics for pie chart visualization"""
    try:
        conn = get_db_connection()
        if not conn:
            raise HTTPException(status_code=500, detail="Database connection failed")
        
        with conn.cursor() as cur:
            # Get risk level distribution
            cur.execute("""
                SELECT 
                    COALESCE(phishing_risk_level, 'Unknown') as risk_level,
                    COUNT(*) as count
                FROM enhanced_email_analysis 
                WHERE user_email = %s
                GROUP BY phishing_risk_level
                ORDER BY 
                    CASE phishing_risk_level
                        WHEN 'High' THEN 1
                        WHEN 'Medium' THEN 2
                        WHEN 'Low' THEN 3
                        WHEN 'Very Low' THEN 4
                        ELSE 5
                    END
            """, (current_user["email"],))
            
            risk_levels = cur.fetchall()
            
            # Get average risk score
            cur.execute("""
                SELECT 
                    AVG(phishing_risk_score) as avg_score,
                    COUNT(*) as total_emails
                FROM enhanced_email_analysis 
                WHERE user_email = %s AND phishing_risk_score > 0
            """, (current_user["email"],))
            
            avg_stats = cur.fetchone()
            
            # Get recent trends (last 30 days)
            cur.execute("""
                SELECT 
                    DATE(analysis_date) as date,
                    AVG(phishing_risk_score) as avg_score,
                    COUNT(*) as email_count
                FROM enhanced_email_analysis 
                WHERE user_email = %s 
                AND analysis_date >= NOW() - INTERVAL '30 days'
                AND phishing_risk_score > 0
                GROUP BY DATE(analysis_date)
                ORDER BY date DESC
                LIMIT 30
            """, (current_user["email"],))
            
            trends = cur.fetchall()
            
        conn.close()
        
        return {
            "risk_levels": [{"level": row[0], "count": row[1]} for row in risk_levels],
            "average_score": float(avg_stats[0]) if avg_stats[0] else 0,
            "total_emails": avg_stats[1] if avg_stats[1] else 0,
            "trends": [{"date": str(row[0]), "avg_score": float(row[1]), "count": row[2]} for row in trends]
        }
        
    except Exception as e:
        print(f"Error fetching phishing risk stats: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch phishing risk statistics: {str(e)}")

@app.get("/api/email-analysis/history")
async def get_email_analysis_history(current_user: dict = Depends(get_current_user)):
    """Get email analysis history for the current user"""
    try:
        df = pd.read_sql("""
            SELECT 
                id,
                analysis_date,
                filename,
                sender_domain,
                origin_ip,
                delivered_to,
                system_verdict,
                ai_report
            FROM email_analysis 
            WHERE user_email = %s
            ORDER BY analysis_date DESC 
            LIMIT 100
        """, engine, params=(current_user["email"],))
        
        return df.to_dict('records')
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error loading email analysis history: {str(e)}")

@app.get("/api/enhanced-email-analysis/history")
async def get_enhanced_email_analysis_history(current_user: dict = Depends(get_current_user)):
    """Get enhanced email analysis history for the current user"""
    try:
        base_select = """
            SELECT 
                id,
                analysis_date,
                filename,
                sender_domain,
                origin_ip,
                spf_result,
                dkim_result,
                dmarc_result,
                system_verdict,
                ai_report,
                ai_report_status,
                ai_model,
                anomalies,
                links_count,
                attachments_count,
                route_hops,
                phishing_risk_level,
                phishing_risk_score,
                phishing_confidence,
                phishing_high_risk_keywords,
                phishing_medium_risk_keywords,
                phishing_low_risk_keywords
        """
        tail_clause = """
            FROM enhanced_email_analysis 
            WHERE user_email = %s
            ORDER BY analysis_date DESC 
            LIMIT 100
        """

        # Try COALESCE(ai_short_summary, short_summary)
        try:
            df = pd.read_sql(base_select + ", COALESCE(ai_short_summary, short_summary) AS ai_short_summary\n" + tail_clause, engine, params=(current_user["email"],))
        except Exception:
            # Try ai_short_summary only
            try:
                df = pd.read_sql(base_select + ", ai_short_summary\n" + tail_clause, engine, params=(current_user["email"],))
                df = df.rename(columns={"ai_short_summary": "ai_short_summary"})
            except Exception:
                # Try short_summary only
                try:
                    df = pd.read_sql(base_select + ", short_summary AS ai_short_summary\n" + tail_clause, engine, params=(current_user["email"],))
                except Exception:
                    # Fallback: no summary column
                    df = pd.read_sql(base_select + "\n" + tail_clause, engine, params=(current_user["email"],))
                    df["ai_short_summary"] = None
        
        return df.to_dict('records')
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error loading enhanced email analysis history: {str(e)}")

@app.post("/api/analyze-url")
async def analyze_url(request: LinkAnalysisRequest):
    """Analyze a single URL with VirusTotal and URLScan.io"""
    try:
        vt_result = analyze_url_virustotal(request.url)
        urlscan_result = analyze_url_urlscan(request.url)
        
        return {
            "url": request.url,
            "virustotal": vt_result,
            "urlscan": urlscan_result
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"URL analysis failed: {str(e)}")

@app.post("/api/geolocate-ip")
async def geolocate_ip(ip: str):
    """Get geolocation information for an IP address"""
    try:
        result = get_ip_geolocation(ip)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"IP geolocation failed: {str(e)}")

@app.get("/api/test-keys")
async def test_api_keys():
    """Test external API keys"""
    results = {}
    
    # Test VirusTotal
    if VIRUSTOTAL_API_KEY:
        try:
            headers = {"x-apikey": VIRUSTOTAL_API_KEY}
            response = requests.get("https://www.virustotal.com/api/v3/users/current", headers=headers, timeout=10)
            if response.status_code == 200:
                results["virustotal"] = {"status": "working", "quota": response.json().get('data', {}).get('attributes', {}).get('quotas', {})}
            else:
                results["virustotal"] = {"status": "error", "code": response.status_code}
        except Exception as e:
            results["virustotal"] = {"status": "error", "message": str(e)}
    else:
        results["virustotal"] = {"status": "not_configured"}
    
    # Test URLScan
    if URLSCAN_API_KEY:
        try:
            headers = {"API-Key": URLSCAN_API_KEY}
            response = requests.get("https://urlscan.io/user/quotas/", headers=headers, timeout=10)
            if response.status_code == 200:
                results["urlscan"] = {"status": "working", "quota": response.json()}
            else:
                results["urlscan"] = {"status": "error", "code": response.status_code}
        except Exception as e:
            results["urlscan"] = {"status": "error", "message": str(e)}
    else:
        results["urlscan"] = {"status": "not_configured"}
    
    return results

@app.post("/scan/start")
async def start_scan(scan_request: ScanRequest, background_tasks: BackgroundTasks, current_user: dict = Depends(get_current_user)):
    scan_id = f"scan_{int(time.time())}"
    
    # Initialize scan status
    scan_status[scan_id] = {
        "status": "starting",
        "progress": 0,
        "message": "Initializing scan...",
        "results": None
    }
    
    # Start background scan with user email
    background_tasks.add_task(
        perform_vulnerability_scan_with_user,
        scan_id,
        scan_request.target,
        scan_request.title,
        scan_request.scan_type,
        current_user["email"]
    )
    
    return {"scan_id": scan_id, "message": "Scan started"}

@app.get("/scan/status/{scan_id}")
async def get_scan_status(scan_id: str):
    if scan_id not in scan_status:
        raise HTTPException(status_code=404, detail="Scan not found")
    
    return scan_status[scan_id]

@app.get("/scan/history")
async def get_scan_history(current_user: dict = Depends(get_current_user)):
    try:
        # Get scans for current user
        df_user = pd.read_sql("""
            SELECT 
                id,
                scan_date,
                title,
                critical,
                high,
                medium,
                low,
                informational,
                report,
                user_email,
                CASE WHEN user_email = %s THEN true ELSE false END as is_owned_by_user
            FROM scan_summary 
            WHERE user_email = %s
            ORDER BY scan_date DESC 
            LIMIT 50
        """, engine, params=(current_user["email"], current_user["email"]))
        
        # Get historical scans (without user_email) - limit to recent ones
        df_historical = pd.read_sql("""
            SELECT 
                id,
                scan_date,
                title,
                critical,
                high,
                medium,
                low,
                informational,
                report,
                user_email,
                false as is_owned_by_user
            FROM scan_summary 
            WHERE user_email IS NULL
            ORDER BY scan_date DESC 
            LIMIT 20
        """, engine)
        
        # Combine results
        if not df_user.empty and not df_historical.empty:
            df_combined = pd.concat([df_user, df_historical], ignore_index=True)
        elif not df_user.empty:
            df_combined = df_user
        elif not df_historical.empty:
            df_combined = df_historical
        else:
            df_combined = pd.DataFrame()
        
        # Sort by scan_date descending
        if not df_combined.empty:
            df_combined = df_combined.sort_values('scan_date', ascending=False)
        
        return df_combined.to_dict('records')
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error loading scan history: {str(e)}")

@app.get("/scan/report/{scan_id}")
async def get_scan_report(scan_id: int, current_user: dict = Depends(get_current_user)):
    try:
        df = pd.read_sql("SELECT report FROM scan_summary WHERE id = %s AND user_email = %s", engine, params=(scan_id, current_user["email"]))
        if df.empty:
            raise HTTPException(status_code=404, detail="Report not found")
        return {"report": df.iloc[0]['report']}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error loading report: {str(e)}")

@app.get("/scan/vulnerabilities/{scan_title}")
async def get_scan_vulnerabilities(scan_title: str, current_user: dict = Depends(get_current_user)):
    try:
        df = pd.read_sql(
            "SELECT * FROM scan_results WHERE title = %s AND user_email = %s ORDER BY risk_level, vulnerability", 
            engine, 
            params=(scan_title, current_user["email"])
        )
        if df.empty:
            return []
        return df.to_dict('records')
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error loading vulnerabilities: {str(e)}")

@app.get("/scan/history/grouped")
async def get_scan_history_grouped(current_user: dict = Depends(get_current_user)):
    try:
        # Get grouped data for current user's scans
        df_user = pd.read_sql("""
            SELECT 
                DATE(scan_date) as scan_date,
                COUNT(*) as frequency,
                SUM(critical) as critical_count,
                SUM(high) as high_count,
                SUM(medium) as medium_count,
                SUM(low) as low_count,
                SUM(informational) as informational_count
            FROM scan_summary 
            WHERE user_email = %s
            GROUP BY DATE(scan_date)
            ORDER BY DATE(scan_date) DESC 
            LIMIT 30
        """, engine, params=(current_user["email"],))
        
        # Get grouped data for historical scans
        df_historical = pd.read_sql("""
            SELECT 
                DATE(scan_date) as scan_date,
                COUNT(*) as frequency,
                SUM(critical) as critical_count,
                SUM(high) as high_count,
                SUM(medium) as medium_count,
                SUM(low) as low_count,
                SUM(informational) as informational_count
            FROM scan_summary 
            WHERE user_email IS NULL
            GROUP BY DATE(scan_date)
            ORDER BY DATE(scan_date) DESC 
            LIMIT 30
        """, engine)
        
        # Combine and aggregate results
        if not df_user.empty and not df_historical.empty:
            df_combined = pd.concat([df_user, df_historical], ignore_index=True)
            # Group by date and sum the frequencies and counts
            df_combined = df_combined.groupby('scan_date').agg({
                'frequency': 'sum',
                'critical_count': 'sum',
                'high_count': 'sum',
                'medium_count': 'sum',
                'low_count': 'sum',
                'informational_count': 'sum'
            }).reset_index()
        elif not df_user.empty:
            df_combined = df_user
        elif not df_historical.empty:
            df_combined = df_historical
        else:
            df_combined = pd.DataFrame()
        
        if df_combined.empty:
            return []
        
        # Sort by date descending
        df_combined = df_combined.sort_values('scan_date', ascending=False)
        
        # Convert to list of dictionaries and format dates
        result = []
        for _, row in df_combined.iterrows():
            # Handle date conversion from timestamp format
            date_value = row['scan_date']
            
            # If it's already a date object, format it
            if hasattr(date_value, 'strftime'):
                date_str = date_value.strftime('%Y-%m-%d')
            else:
                # If it's a string timestamp like '2025-08-20 14:15:43', extract date part
                date_str = str(date_value)
                if ' ' in date_str:
                    date_str = date_str.split(' ')[0]  # Take only the date part
            
            result.append({
                "date": date_str,
                "frequency": int(row['frequency']),
                "critical_count": int(row['critical_count'] or 0),
                "high_count": int(row['high_count'] or 0),
                "medium_count": int(row['medium_count'] or 0),
                "low_count": int(row['low_count'] or 0),
                "informational_count": int(row['informational_count'] or 0)
            })
        
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error loading scan history: {str(e)}")

@app.get("/scan/pdf/{scan_id}")
async def download_scan_pdf(scan_id: int, current_user: dict = Depends(get_current_user)):
    try:
        df = pd.read_sql("SELECT title, report FROM scan_summary WHERE id = %s AND user_email = %s", engine, params=(scan_id, current_user["email"]))
        
        if df.empty:
            raise HTTPException(status_code=404, detail="Scan not found")
        
        title = df.iloc[0]['title']
        report_text = df.iloc[0]['report']
        
        if not report_text or report_text.strip() == "":
            raise HTTPException(status_code=404, detail="No report content available for this scan")
        
        print(f"Generating PDF for scan {scan_id}: {title}")
        print(f"Report text length: {len(report_text) if report_text else 0}")
        
        pdf_bytes = build_pdf_from_report(report_text, title)
        
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename=Vulnerability_Report_{scan_id}.pdf"}
        )
    except Exception as e:
        print(f"Error generating PDF: {e}")
        raise HTTPException(status_code=500, detail=f"Error generating PDF: {str(e)}")

class AIReportRequest(BaseModel):
    report: str
    title: str
    scan_date: str

@app.post("/scan/ai-report-pdf")
async def download_ai_report_pdf(request: AIReportRequest):
    try:
        if not request.report or request.report.strip() == "":
            raise HTTPException(status_code=400, detail="No report content provided")
        
        print(f"Generating AI report PDF: {request.title}")
        print(f"Report text length: {len(request.report)}")
        
        pdf_bytes = build_ai_pdf_report(request.report, request.title, request.scan_date)
        
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename=AI_Report_{request.title.replace(' ', '_')}.pdf"}
        )
    except Exception as e:
        print(f"Error generating AI report PDF: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Error generating PDF: {str(e)}")

@app.get("/api/dashboard/top-sender-domains")
async def get_top_sender_domains(current_user: dict = Depends(get_current_user)):
    """Get top sender domains from email analysis - only suspicious emails"""
    try:
        # Get top sender domains with only suspicious email counts
        top_domains = pd.read_sql("""
            SELECT 
                sender_domain,
                COUNT(CASE WHEN system_verdict = 'Suspicious' OR system_verdict = 'Malicious' THEN 1 END) as suspicious_count
            FROM enhanced_email_analysis 
            WHERE user_email = %s 
            AND sender_domain IS NOT NULL 
            AND sender_domain != 'Unknown'
            AND (system_verdict = 'Suspicious' OR system_verdict = 'Malicious')
            GROUP BY sender_domain
            ORDER BY suspicious_count DESC
            LIMIT 10
        """, engine, params=(current_user["email"],))
        
        # Convert to list of dictionaries for JSON response
        domains_data = []
        for _, row in top_domains.iterrows():
            domains_data.append({
                "domain": row['sender_domain'],
                "suspicious_count": int(row['suspicious_count'])
            })
        
        return {"top_sender_domains": domains_data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error loading top sender domains: {str(e)}")

@app.delete("/scan/{scan_id}")
async def cancel_scan(scan_id: str):
    if scan_id in scan_status:
        scan_status[scan_id]["status"] = "cancelled"
        return {"message": "Scan cancelled"}
    raise HTTPException(status_code=404, detail="Scan not found")

# Email Account Integration Endpoints

# Email provider configurations
EMAIL_PROVIDERS = {
    "gmail": {
        "name": "Gmail",
        "server": "imap.gmail.com",
        "port": 993,
        "auth_type": "app_password",
        "description": "Gmail with app-specific password (requires 2FA enabled)",
        "setup_instructions": "Enable 2FA in Google Account settings, then generate an app-specific password"
    },
    "outlook": {
        "name": "Outlook/Hotmail",
        "server": "outlook.office365.com",
        "port": 993,
        "auth_type": "password_or_oauth",
        "description": "Outlook, Hotmail, or Microsoft 365 accounts",
        "setup_instructions": "Use your regular password or enable app passwords if 2FA is enabled"
    },
    "yahoo": {
        "name": "Yahoo Mail",
        "server": "imap.mail.yahoo.com",
        "port": 993,
        "auth_type": "app_password",
        "description": "Yahoo Mail with app-specific password",
        "setup_instructions": "Enable 2FA and generate an app-specific password in Yahoo Account Security"
    },
    "zoho": {
        "name": "Zoho Mail",
        "server": "imap.zoho.com",
        "port": 993,
        "auth_type": "password",
        "description": "Zoho Mail accounts",
        "setup_instructions": "Use your regular Zoho Mail password"
    },
    "icloud": {
        "name": "iCloud Mail",
        "server": "imap.mail.me.com",
        "port": 993,
        "auth_type": "app_password",
        "description": "iCloud Mail with app-specific password",
        "setup_instructions": "Enable 2FA and generate an app-specific password in Apple ID settings"
    },
    "aol": {
        "name": "AOL Mail",
        "server": "imap.aol.com",
        "port": 993,
        "auth_type": "app_password",
        "description": "AOL Mail with app-specific password",
        "setup_instructions": "Enable 2FA and generate an app-specific password in AOL Account Security"
    },
    "protonmail": {
        "name": "ProtonMail",
        "server": "imap.protonmail.com",
        "port": 993,
        "auth_type": "password",
        "description": "ProtonMail accounts",
        "setup_instructions": "Enable IMAP access in ProtonMail settings and use your ProtonMail password"
    },
    "fastmail": {
        "name": "Fastmail",
        "server": "imap.fastmail.com",
        "port": 993,
        "auth_type": "password",
        "description": "Fastmail accounts",
        "setup_instructions": "Use your Fastmail username and password"
    },
    "custom": {
        "name": "Custom IMAP",
        "server": "",
        "port": 993,
        "auth_type": "password",
        "description": "Custom IMAP server configuration",
        "setup_instructions": "Enter your custom IMAP server details"
    }
}

@app.get("/api/email/providers")
async def get_email_providers(current_user: dict = Depends(get_current_user)):
    """Get list of supported email providers with their configurations"""
    return {
        "status": "success",
        "providers": EMAIL_PROVIDERS
    }

@app.post("/api/email/connect-gmail")
async def connect_gmail_account(request: dict, current_user: dict = Depends(get_current_user)):
    """Connect to Gmail using IMAP with app-specific password"""
    try:
        from imapclient import IMAPClient
        import ssl
        
        email = request.get('email')
        password = request.get('password')  # This should be an app-specific password
        
        if not email or not password:
            raise HTTPException(status_code=400, detail="Gmail email and app-specific password required")
        
        # Gmail IMAP settings
        server = 'imap.gmail.com'
        port = 993
        
        # Connect to Gmail IMAP server
        context = ssl.create_default_context()
        with IMAPClient(server, port=port, ssl_context=context) as client:
            client.login(email, password)
            
            # Test connection
            client.select_folder('INBOX')
            messages = client.search(['UNSEEN'])
            
            return {
                "status": "success",
                "message": "Gmail IMAP connection successful",
                "unread_count": len(messages)
            }
            
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error connecting to Gmail: {str(e)}")

@app.post("/api/email/fetch-gmail")
async def fetch_gmail_emails(request: dict, current_user: dict = Depends(get_current_user)):
    """Fetch emails from Gmail using IMAP"""
    try:
        from imapclient import IMAPClient
        import email
        import ssl
        
        email_addr = request.get('email')
        password = request.get('password')
        limit = request.get('limit', 10)
        
        if not email_addr or not password:
            raise HTTPException(status_code=400, detail="Gmail email and app-specific password required")
        
        # Gmail IMAP settings
        server = 'imap.gmail.com'
        port = 993
        
        emails = []
        context = ssl.create_default_context()
        
        with IMAPClient(server, port=port, ssl_context=context) as client:
            client.login(email_addr, password)
            client.select_folder('INBOX')
            
            # Search for recent emails
            messages = client.search(['ALL'])
            recent_messages = messages[-limit:] if len(messages) > limit else messages
            
            for msg_id in recent_messages:
                raw_message = client.fetch([msg_id], ['RFC822'])[msg_id][b'RFC822']
                
                # Parse email using Python's built-in email module
                msg = email.message_from_bytes(raw_message)
                
                # Extract email information
                from_addr = msg.get('From', '')
                to_addr = msg.get('To', '')
                subject = msg.get('Subject', '')
                date = msg.get('Date', '')
                
                # Extract body text
                body = ""
                if msg.is_multipart():
                    for part in msg.walk():
                        if part.get_content_type() == "text/plain":
                            body = part.get_payload(decode=True).decode('utf-8', errors='ignore')
                            break
                else:
                    body = msg.get_payload(decode=True).decode('utf-8', errors='ignore')
                
                emails.append({
                    'id': str(msg_id),
                    'from': from_addr,
                    'to': to_addr,
                    'subject': subject,
                    'date': date,
                    'body': body[:500] + '...' if len(body) > 500 else body,
                    'snippet': body[:100] + '...' if len(body) > 100 else body,
                    'raw': raw_message.decode('utf-8', errors='ignore')
                })
        
        return {
            "status": "success",
            "emails": emails,
            "count": len(emails)
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching Gmail emails: {str(e)}")

@app.post("/api/email/connect-imap")
@app.post("/api/email/connect-imap/")
async def connect_imap_account(request: dict, current_user: dict = Depends(get_current_user)):
    """Connect to IMAP email account with support for multiple providers and robust fallbacks."""
    try:
        from imapclient import IMAPClient
        from imapclient.exceptions import LoginError
        import ssl

        email_addr = request.get('email')
        password = request.get('password')
        provider = request.get('provider', 'custom')
        requested_server = request.get('server')
        requested_port = request.get('port')

        if not email_addr or not password:
            raise HTTPException(status_code=400, detail="Email and password required")

        # Get server configuration based on provider
        servers = []
        port = 993
        
        if provider in EMAIL_PROVIDERS and provider != 'custom':
            # Use predefined provider configuration
            provider_config = EMAIL_PROVIDERS[provider]
            servers.append(provider_config['server'])
            port = provider_config['port']
        elif requested_server:
            # Use custom server configuration
            servers.append(str(requested_server))
            try:
                port = int(requested_port) if requested_port is not None else 993
            except Exception:
                port = 993
        else:
            # Fallback to common servers based on email domain
            domain = email_addr.split('@')[1].lower() if '@' in email_addr else ''
            
            if 'outlook.com' in domain or 'hotmail.com' in domain or 'live.com' in domain:
                servers = ['outlook.office365.com', 'imap-mail.outlook.com']
            elif 'yahoo.com' in domain or 'ymail.com' in domain:
                servers = ['imap.mail.yahoo.com']
            elif 'zoho.com' in domain:
                servers = ['imap.zoho.com']
            elif 'icloud.com' in domain or 'me.com' in domain or 'mac.com' in domain:
                servers = ['imap.mail.me.com']
            elif 'aol.com' in domain:
                servers = ['imap.aol.com']
            elif 'protonmail.com' in domain or 'proton.me' in domain:
                servers = ['imap.protonmail.com']
            elif 'fastmail.com' in domain:
                servers = ['imap.fastmail.com']
            else:
                # Generic fallback servers
                servers = ['outlook.office365.com', 'imap.mail.yahoo.com']

        context = ssl.create_default_context()
        last_error = None
        
        for srv in servers:
            try:
                with IMAPClient(srv, port=port, ssl_context=context, timeout=20) as client:
                    client.login(email_addr, password)
                    client.select_folder('INBOX')
                    unread = client.search(['UNSEEN'])
                    return {
                        "status": "success",
                        "message": f"IMAP connection successful ({srv}:{port})",
                        "server": srv,
                        "port": port,
                        "provider": provider,
                        "unread_count": len(unread)
                    }
            except LoginError as e:
                # Authentication failed: provide specific guidance based on error
                error_msg = f"IMAP authentication failed on {srv}:{port}"
                error_str = str(e).lower()
                
                if 'imap' in error_str and 'enable' in error_str and 'zoho' in srv.lower():
                    error_msg += ". IMAP is not enabled for your Zoho Mail account. Please enable IMAP in Zoho Mail settings (Settings → Mail → IMAP/POP) or contact your administrator."
                elif provider == 'outlook':
                    error_msg += ". Outlook/Microsoft 365 may require OAuth (modern auth) and block basic auth."
                elif provider in ['gmail', 'yahoo', 'icloud', 'aol']:
                    error_msg += ". This provider may require an app-specific password instead of your regular password."
                elif provider == 'zoho':
                    error_msg += ". Please ensure IMAP is enabled in your Zoho Mail settings."
                else:
                    error_msg += f" Original error: {e}"
                raise HTTPException(status_code=401, detail=error_msg)
            except Exception as e:
                last_error = f"{type(e).__name__}: {e}"
                continue

        raise HTTPException(status_code=502, detail=f"Unable to connect to IMAP. Tried {', '.join(servers)} on port {port}. Last error: {last_error}")

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error connecting to IMAP: {str(e)}")

@app.post("/api/email/fetch-imap")
@app.post("/api/email/fetch-imap/")
async def fetch_imap_emails(request: dict, current_user: dict = Depends(get_current_user)):
    """Fetch emails from IMAP account with support for multiple providers"""
    try:
        from imapclient import IMAPClient
        import email
        import ssl
        
        email_addr = request.get('email')
        password = request.get('password')
        provider = request.get('provider', 'custom')
        server = request.get('server')
        port = request.get('port', 993)
        limit = request.get('limit', 10)
        
        if not email_addr or not password:
            raise HTTPException(status_code=400, detail="Email and password required")

        # Get server configuration based on provider
        if provider in EMAIL_PROVIDERS and provider != 'custom':
            provider_config = EMAIL_PROVIDERS[provider]
            server = provider_config['server']
            port = provider_config['port']
        elif not server:
            # Fallback to common servers based on email domain
            domain = email_addr.split('@')[1].lower() if '@' in email_addr else ''
            
            if 'outlook.com' in domain or 'hotmail.com' in domain or 'live.com' in domain:
                server = 'outlook.office365.com'
            elif 'yahoo.com' in domain or 'ymail.com' in domain:
                server = 'imap.mail.yahoo.com'
            elif 'zoho.com' in domain:
                server = 'imap.zoho.com'
            elif 'icloud.com' in domain or 'me.com' in domain or 'mac.com' in domain:
                server = 'imap.mail.me.com'
            elif 'aol.com' in domain:
                server = 'imap.aol.com'
            elif 'protonmail.com' in domain or 'proton.me' in domain:
                server = 'imap.protonmail.com'
            elif 'fastmail.com' in domain:
                server = 'imap.fastmail.com'
            else:
                server = 'outlook.office365.com'  # Default fallback
        
        emails = []
        context = ssl.create_default_context()
        
        with IMAPClient(server, port=port, ssl_context=context) as client:
            client.login(email_addr, password)
            client.select_folder('INBOX')
            
            # Search for recent emails
            messages = client.search(['ALL'])
            recent_messages = messages[-limit:] if len(messages) > limit else messages
            
            for msg_id in recent_messages:
                raw_message = client.fetch([msg_id], ['RFC822'])[msg_id][b'RFC822']
                
                # Parse email using Python's built-in email module
                msg = email.message_from_bytes(raw_message)
                
                # Extract email information
                from_addr = msg.get('From', '')
                to_addr = msg.get('To', '')
                subject = msg.get('Subject', '')
                date = msg.get('Date', '')
                
                # Extract body text
                body = ""
                if msg.is_multipart():
                    for part in msg.walk():
                        if part.get_content_type() == "text/plain":
                            body = part.get_payload(decode=True).decode('utf-8', errors='ignore')
                            break
                else:
                    body = msg.get_payload(decode=True).decode('utf-8', errors='ignore')
                
                emails.append({
                    'id': str(msg_id),
                    'from': from_addr,
                    'to': to_addr,
                    'subject': subject,
                    'date': date,
                    'body': body[:500] + '...' if len(body) > 500 else body,
                    'snippet': body[:100] + '...' if len(body) > 100 else body,
                    'raw': raw_message.decode('utf-8', errors='ignore')
                })
        
        return {
            "status": "success",
            "emails": emails,
            "count": len(emails)
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching IMAP emails: {str(e)}")

@app.post("/api/email/analyze-fetched")
async def analyze_fetched_email(request: dict, current_user: dict = Depends(get_current_user)):
    """Analyze a fetched email for security threats"""
    try:
        email_content = request.get('email_content')
        email_id = request.get('email_id', 'fetched-email')
        
        if not email_content:
            raise HTTPException(status_code=400, detail="Email content required")
        
        # Use the existing email analysis logic from the backend
        lines = email_content.split('\n')
        
        # Extract basic email information
        sender_domain = "Unknown"
        origin_ip = "Unknown"
        delivered_to = "Unknown"
        system_verdict = "Unknown"
        
        for line in lines:
            line_lower = line.lower()
            if line_lower.startswith('from:'):
                # Extract domain from email address
                email_match = re.search(r'@([^\s>]+)', line)
                if email_match:
                    sender_domain = email_match.group(1)
            elif line_lower.startswith('received:'):
                # Extract IP from received header
                ip_match = re.search(r'from\s+([^\s]+)', line)
                if ip_match:
                    origin_ip = ip_match.group(1)
            elif line_lower.startswith('to:'):
                # Extract recipient
                email_match = re.search(r'([^\s<]+@[^\s>]+)', line)
                if email_match:
                    delivered_to = email_match.group(1)
        
        # Robust header collection for auth checks
        auth_results, received_spf, arc_auth_results = _collect_auth_headers_from_message(raw=email_content)

        # SPF/DKIM/DMARC
        spf_result = _check_spf_from_headers(auth_results, received_spf)
        dkim_result = _check_dkim_from_headers(auth_results)
        dmarc_result = _check_dmarc_from_headers(auth_results, arc_auth_results)

        # Enhanced phishing detection
        phishing_results = _email_detect_phishing(email_content)
        # Extract keyword lists for saving
        high_risk_keywords = phishing_results.get('high_risk_matches', [])
        medium_risk_keywords = phishing_results.get('medium_risk_matches', [])
        low_risk_keywords = phishing_results.get('low_risk_matches', [])
        
        # Basic threat analysis
        threat_indicators = []
        
        # Add phishing detection results
        if phishing_results["risk_level"] == "High":
            threat_indicators.append(f"High-risk phishing detected (Score: {phishing_results['total_risk_score']})")
        elif phishing_results["risk_level"] == "Medium":
            threat_indicators.append(f"Medium-risk phishing detected (Score: {phishing_results['total_risk_score']})")
        elif phishing_results["risk_level"] == "Low":
            threat_indicators.append(f"Low-risk phishing indicators (Score: {phishing_results['total_risk_score']})")
        
        # Create analysis result
        analysis_result = {
            'filename': f"{email_id}.eml",
            'sender_domain': sender_domain,
            'origin_ip': origin_ip,
            'delivered_to': delivered_to,
            'system_verdict': system_verdict,
            'threat_indicators': threat_indicators,
            'phishing_results': phishing_results
        }
        
        # Generate composed-body short summary
        try:
            subj, body_text = _extract_email_subject_body(email_content)
            body_summary = generate_body_summary(subj, body_text)
        except Exception:
            body_summary = ''

        # Save to database using existing function
        try:
            save_enhanced_email_analysis_results(
                filename=analysis_result['filename'],
                sender_domain=analysis_result['sender_domain'],
                origin_ip=analysis_result['origin_ip'],
                spf_result=spf_result,
                dkim_result=dkim_result,
                dmarc_result=dmarc_result,
                system_verdict=analysis_result['system_verdict'],
                ai_report='',  # No AI report for now
                ai_report_status='unknown',
                ai_model='unknown',
                short_summary=body_summary,
                anomalies=threat_indicators,
                links_count=0,
                attachments_count=0,
                route_hops=0,
                phishing_risk_level=phishing_results.get('risk_level'),
                phishing_risk_score=phishing_results.get('total_risk_score', 0),
                phishing_confidence=phishing_results.get('confidence', 0.0),
                phishing_high_risk_keywords=high_risk_keywords,
                phishing_medium_risk_keywords=medium_risk_keywords,
                phishing_low_risk_keywords=low_risk_keywords,
                user_email=current_user.get('email', '')
            )
        except Exception as dbError:
            print(f"Database save error: {dbError}")
        
        return {
            "status": "success",
            "analysis": analysis_result
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error analyzing fetched email: {str(e)}")

# ------------------------------------------------------------
# Automatic sequential analysis and alerting
# ------------------------------------------------------------

def _send_alert_email(subject: str, body: str, to_email: str):
    smtp_host = os.getenv('SMTP_HOST', 'smtp.gmail.com')
    smtp_port = int(os.getenv('SMTP_PORT', '587'))
    smtp_user = os.getenv('SMTP_USER', '125150054@sastra.ac.in')
    smtp_pass = os.getenv('SMTP_PASS', 'ksdd eqpj rtqv ytfz')
    smtp_from = os.getenv('SMTP_FROM', smtp_user)

    if not (smtp_host and smtp_port and smtp_user and smtp_pass and smtp_from and to_email):
        raise RuntimeError('SMTP configuration missing or invalid')

    msg = EmailMessage()
    msg['Subject'] = subject
    msg['From'] = smtp_from
    msg['To'] = to_email
    msg.set_content(body)

    context = _ssl.create_default_context()
    with smtplib.SMTP(smtp_host, smtp_port) as server:
        server.starttls(context=context)
        server.login(smtp_user, smtp_pass)
        server.send_message(msg)


@app.post("/api/email/auto-analyze")
async def auto_analyze_emails(request: dict, current_user: dict = Depends(get_current_user)):
    """Fetch emails sequentially, analyze each, and send alert if risk score > 70.

    Request body fields:
    - provider: 'gmail' | 'imap'
    - email, password (for IMAP login; Gmail uses app password)
    - server, port (required for provider=='imap')
    - limit (optional, default 10)
    - notify_email (optional; defaults to current_user email)
    - threshold (optional; default 70)
    """
    try:
        provider = (request.get('provider') or 'gmail').lower()
        email_addr = request.get('email')
        password = request.get('password')
        limit = int(request.get('limit', 10))
        notify_email = request.get('notify_email') or current_user.get('email')
        threshold = int(request.get('threshold', 70))

        if not email_addr or not password:
            raise HTTPException(status_code=400, detail="Email and password are required")

        # Resolve IMAP settings
        if provider == 'gmail':
            imap_server = 'imap.gmail.com'
            imap_port = 993
        elif provider in EMAIL_PROVIDERS:
            provider_config = EMAIL_PROVIDERS[provider]
            imap_server = provider_config['server']
            imap_port = provider_config['port']
        elif provider == 'imap' or provider == 'custom':
            imap_server = request.get('server')
            imap_port = int(request.get('port', 993))
            if not imap_server:
                raise HTTPException(status_code=400, detail="IMAP server is required for custom provider")
        else:
            # Auto-detect based on email domain
            domain = email_addr.split('@')[1].lower() if '@' in email_addr else ''
            
            if 'outlook.com' in domain or 'hotmail.com' in domain or 'live.com' in domain:
                imap_server = 'outlook.office365.com'
                imap_port = 993
            elif 'yahoo.com' in domain or 'ymail.com' in domain:
                imap_server = 'imap.mail.yahoo.com'
                imap_port = 993
            elif 'zoho.com' in domain:
                imap_server = 'imap.zoho.com'
                imap_port = 993
            elif 'icloud.com' in domain or 'me.com' in domain or 'mac.com' in domain:
                imap_server = 'imap.mail.me.com'
                imap_port = 993
            elif 'aol.com' in domain:
                imap_server = 'imap.aol.com'
                imap_port = 993
            elif 'protonmail.com' in domain or 'proton.me' in domain:
                imap_server = 'imap.protonmail.com'
                imap_port = 993
            elif 'fastmail.com' in domain:
                imap_server = 'imap.fastmail.com'
                imap_port = 993
            else:
                raise HTTPException(status_code=400, detail=f"Unsupported provider '{provider}'. Use a supported provider or provide custom server details.")

        from imapclient import IMAPClient
        import email as _py_email
        context = _ssl.create_default_context()

        analyzed = 0
        alerts_sent = 0
        flagged = []

        with IMAPClient(imap_server, port=imap_port, ssl_context=context) as client:
            client.login(email_addr, password)
            client.select_folder('INBOX')
            message_ids = client.search(['ALL'])
            target_ids = message_ids[-limit:] if len(message_ids) > limit else message_ids

            for msg_id in target_ids:
                raw_message = client.fetch([msg_id], ['RFC822'])[msg_id][b'RFC822']
                msg = _py_email.message_from_bytes(raw_message)

                from_addr = msg.get('From', '')
                to_addr = msg.get('To', '')
                subject = msg.get('Subject', '')
                date = msg.get('Date', '')
                auth_results = msg.get('Authentication-Results', '')
                arc_auth_results = msg.get('ARC-Authentication-Results', '')

                body = ""
                if msg.is_multipart():
                    for part in msg.walk():
                        if part.get_content_type() == 'text/plain':
                            payload = part.get_payload(decode=True)
                            if payload:
                                body = payload.decode('utf-8', errors='ignore')
                                break
                else:
                    payload = msg.get_payload(decode=True)
                    if payload:
                        body = payload.decode('utf-8', errors='ignore')

                # Build raw-like content for analyzer
                header_block = (
                    f"From: {from_addr}\n"
                    f"To: {to_addr}\n"
                    f"Subject: {subject}\n"
                    f"Date: {date}\n"
                    f"Authentication-Results: {auth_results}\n"
                    f"ARC-Authentication-Results: {arc_auth_results}\n"
                )
                email_content = f"{header_block}\n{body}"

                # Reuse analyzer logic
                lines = email_content.split('\n')
                sender_domain = "Unknown"
                origin_ip = "Unknown"
                delivered_to = "Unknown"
                system_verdict = "Unknown"
                for line in lines:
                    line_lower = line.lower()
                    if line_lower.startswith('from:'):
                        m = re.search(r'@([^\s>]+)', line)
                        if m:
                            sender_domain = m.group(1)
                    elif line_lower.startswith('received:'):
                        m = re.search(r'from\s+([^\s]+)', line)
                        if m:
                            origin_ip = m.group(1)
                    elif line_lower.startswith('to:'):
                        m = re.search(r'([^\s<]+@[^\s>]+)', line)
                        if m:
                            delivered_to = m.group(1)

                phishing_results = _email_detect_phishing(email_content)
                risk_score = int(phishing_results.get('total_risk_score', 0))

                # SPF/DKIM/DMARC quick checks from Authentication-Results headers
                ar_combined = f"{auth_results} {arc_auth_results}".lower()
                spf_result = 'pass' if 'spf=pass' in ar_combined else ('fail' if 'spf=fail' in ar_combined else 'unknown')
                dkim_result = 'pass' if 'dkim=pass' in ar_combined else ('fail' if 'dkim=fail' in ar_combined else 'unknown')
                dmarc_result = 'pass' if 'dmarc=pass' in ar_combined else ('fail' if 'dmarc=fail' in ar_combined else 'unknown')

                # Extract links from body
                link_regex = re.compile(r"https?://[^\s<>'\"]+", re.IGNORECASE)
                links = link_regex.findall(body or '')
                links = list(dict.fromkeys(links))  # de-dup

                # Enrich with VirusTotal and URLScan if keys configured (best-effort)
                vt_hits = 0
                urlscan_hits = 0
                vt_summaries = []
                urlscan_summaries = []
                try:
                    if links:
                        sample_links = links[:5]
                        for url in sample_links:
                            try:
                                vt = analyze_url_virustotal(url)
                                vt_summaries.append(vt)
                                if isinstance(vt, dict) and vt.get('status') == 'success':
                                    last = vt.get('last_analysis_stats') or {}
                                    if (last.get('malicious') or 0) > 0:
                                        vt_hits += 1
                            except Exception:
                                pass
                            try:
                                us = analyze_url_urlscan(url)
                                urlscan_summaries.append(us)
                                if isinstance(us, dict) and us.get('status') == 'success':
                                    # if result present, count as hit
                                    urlscan_hits += 1
                            except Exception:
                                pass
                except Exception:
                    pass

                # Adjust risk score with external signals
                risk_score = min(100, risk_score + vt_hits * 10 + urlscan_hits * 5)

                # Optional AI summary via Ollama (best-effort)
                ai_report = ''
                ai_model = 'unknown'
                body_summary = ''
                try:
                    ai_model = 'ollama llama3:8b'
                    alerts = [
                        f"SPF:{spf_result}",
                        f"DKIM:{dkim_result}",
                        f"DMARC:{dmarc_result}",
                        f"RISK_SCORE:{risk_score}",
                        f"RISK_LEVEL:{phishing_results.get('risk_level')}",
                        f"Links:{len(links)}",
                        f"VT_hits:{vt_hits}",
                        f"URLScan_hits:{urlscan_hits}",
                        f"From:{from_addr}",
                        f"To:{to_addr}",
                        f"Subject:{subject}",
                        f"TopLinks:{' | '.join(links[:5]) if links else 'none'}",
                        f"BodySnippet:{(body or '')[:240]}"
                    ]
                    counts = {
                        'links': len(links),
                        'vt_hits': vt_hits,
                        'urlscan_hits': urlscan_hits,
                        'risk_score': risk_score,
                        'risk_level': phishing_results.get('risk_level'),
                        'sender_domain': sender_domain
                    }
                    ai_report = generate_email_ai_report(alerts, counts, subject or 'Email Analysis', date or '')
                    # Body-only short summary
                    try:
                        body_summary = generate_body_summary(subject, body)
                    except Exception:
                        body_summary = ''
                except Exception:
                    ai_report = ''

                analyzed += 1

                # Compute system verdict and save summary record
                if risk_score >= 80:
                    system_verdict = 'Malicious'
                elif risk_score >= 60:
                    system_verdict = 'Suspicious'
                else:
                    system_verdict = 'Safe'
                try:
                    # Try to parse minimal headers inside body (best-effort) to infer auth results
                    auth_results = ''
                    received_spf = ''
                    arc_auth_results = ''
                    try:
                        auth_results, received_spf, arc_auth_results = _collect_auth_headers_from_message(msg=msg)
                    except Exception:
                        auth_results = received_spf = arc_auth_results = ''
                    spf_result = _check_spf_from_headers(auth_results, received_spf)
                    dkim_result = _check_dkim_from_headers(auth_results)
                    dmarc_result = _check_dmarc_from_headers(auth_results, arc_auth_results)

                    # Compute phishing keyword lists again to persist them
                    high_risk_keywords = phishing_results.get('high_risk_matches', [])
                    medium_risk_keywords = phishing_results.get('medium_risk_matches', [])
                    low_risk_keywords = phishing_results.get('low_risk_matches', [])

                    save_enhanced_email_analysis_results(
                        filename=f"auto-{msg_id}.eml",
                        sender_domain=sender_domain,
                        origin_ip=origin_ip,
                        spf_result=spf_result,
                        dkim_result=dkim_result,
                        dmarc_result=dmarc_result,
                        system_verdict=system_verdict,
                        ai_report=ai_report,
                        ai_report_status='success' if ai_report else 'unknown',
                        ai_model=ai_model,
                        short_summary=body_summary,
                        anomalies=[],
                        links_count=len(links),
                        attachments_count=0,
                        route_hops=0,
                        phishing_risk_level=phishing_results.get('risk_level'),
                        phishing_risk_score=risk_score,
                        phishing_confidence=phishing_results.get('confidence', 0.0),
                        phishing_high_risk_keywords=high_risk_keywords,
                        phishing_medium_risk_keywords=medium_risk_keywords,
                        phishing_low_risk_keywords=low_risk_keywords,
                        user_email=current_user.get('email', '')
                    )
                except Exception as _e:
                    print(f"Auto save error for {msg_id}: {_e}")

                if risk_score >= threshold and notify_email:
                    try:
                        alert_subject = f"Suspicious Email Detected (Risk {risk_score})"
                        alert_body = (
                            f"A suspicious email was detected during automatic analysis.\n\n"
                            f"From: {from_addr}\n"
                            f"To: {to_addr}\n"
                            f"Subject: {subject}\n"
                            f"Date: {date}\n"
                            f"Sender Domain: {sender_domain}\n"
                            f"Origin IP: {origin_ip}\n"
                            f"Risk Score: {risk_score}\n"
                            f"Risk Level: {phishing_results.get('risk_level')}\n\n"
                            f"Snippet:\n{(body or '')[:400]}"
                        )
                        _send_alert_email(alert_subject, alert_body, notify_email)
                        alerts_sent += 1
                        flagged.append({
                            'id': str(msg_id),
                            'subject': subject,
                            'risk_score': risk_score,
                            'from': from_addr,
                            'date': date
                        })
                    except Exception as _e:
                        print(f"Alert send failed for {msg_id}: {_e}")

        return {
            'status': 'success',
            'analyzed': analyzed,
            'alerts_sent': alerts_sent,
            'flagged': flagged,
            'threshold': threshold,
            'provider': provider
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Auto-analyze failed: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    init_db()
    uvicorn.run(app, host="0.0.0.0", port=8000)
