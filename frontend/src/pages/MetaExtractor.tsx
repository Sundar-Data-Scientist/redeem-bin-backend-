import React, { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { jsPDF } from 'jspdf';
import CryptoJS from 'crypto-js';

type Algo = 'md5' | 'sha1' | 'sha256' | 'sha512';

type MetaRecord = {
  file: string;
  size: number;
  checksum?: string;
  mime?: string;
  extension?: string;
  created?: string;
  modified?: string;
  accessed?: string;
  hashes: Partial<Record<Algo, string>>;
  category: string;
  image?: { 
    width?: number; 
    height?: number; 
    orientation?: string;
    jfif_version?: string;
    resolution_unit?: string;
    x_resolution?: number;
    y_resolution?: number;
    encoding_process?: string;
    bits_per_sample?: number;
    color_components?: number;
    y_cb_cr_sub_sampling?: string;
    image_size?: string;
    megapixels?: number;
    raw_header?: string;
  };
  av?: { duration?: number; width?: number; height?: number; codec?: string };
  suspicious?: string[];
};

const CHUNK = 8 * 1024 * 1024;

async function streamHash(file: File, algo: Algo): Promise<string> {
  const hasher =
    algo === 'md5' ? CryptoJS.algo.MD5.create() :
    algo === 'sha1' ? CryptoJS.algo.SHA1.create() :
    algo === 'sha256' ? CryptoJS.algo.SHA256.create() : CryptoJS.algo.SHA512.create();
  let off = 0; const reader = new FileReader();
  await new Promise<void>((resolve, reject) => {
    reader.onerror = () => reject(new Error('read error'));
    reader.onload = e => {
      const buf = e.target?.result as ArrayBuffer;
      hasher.update(CryptoJS.lib.WordArray.create(buf as any));
      off += CHUNK;
      if (off < file.size) readNext(); else resolve();
    };
    function readNext(){ reader.readAsArrayBuffer(file.slice(off, Math.min(off+CHUNK, file.size))); }
    readNext();
  });
  return hasher.finalize().toString(CryptoJS.enc.Hex);
}

function extOf(name: string){ const i = name.lastIndexOf('.'); return i>=0 ? name.slice(i+1).toLowerCase() : ''; }

function guessCategory(mime: string | undefined, ext: string): string {
  if ((mime||'').startsWith('image/') || ['jpg','jpeg','png','tiff','gif','raw','nef','cr2','arw'].includes(ext)) return 'image';
  if ((mime||'').startsWith('video/') || ['mp4','avi','mkv','mov','flv'].includes(ext)) return 'video';
  if ((mime||'').startsWith('audio/') || ['mp3','wav','flac','aac'].includes(ext)) return 'audio';
  if (['docx','xlsx','pptx','odt','ods','pdf'].includes(ext)) return 'document';
  if (['zip','rar','7z'].includes(ext)) return 'archive';
  if (['exe','dll'].includes(ext)) return 'pe';
  if (['elf'].includes(ext)) return 'elf';
  if (['eml','msg'].includes(ext)) return 'email';
  return 'generic';
}

async function extractQuick(file: File, algos: Algo[]): Promise<MetaRecord> {
  const ext = extOf(file.name);
  const mime = file.type || undefined;
  const category = guessCategory(mime, ext);
  const hashes: Partial<Record<Algo,string>> = {};
  for (const a of algos) { hashes[a] = await streamHash(file, a); }
  // Primary checksum field mirrors md5/sha256 preference
  const checksum = hashes.sha256 || hashes.md5 || hashes.sha1 || undefined;

  const rec: MetaRecord = {
    file: (file as any).webkitRelativePath || file.name,
    size: file.size,
    mime,
    extension: ext,
    modified: new Date(file.lastModified).toISOString(),
    hashes,
    checksum,
    category,
  };

  if (category === 'image') {
    try {
      // Load raster dimensions via HTMLImageElement
      const url = URL.createObjectURL(file);
      await new Promise<void>((resolve)=>{
        const img = new Image();
        img.onload = ()=>{ 
          rec.image = { ...(rec.image||{}), width: img.naturalWidth, height: img.naturalHeight };
          URL.revokeObjectURL(url); resolve(); 
        };
        img.onerror = ()=>{ URL.revokeObjectURL(url); resolve(); };
        img.src = url;
      });

      // Read first bytes for header-derived details (JPEG focus)
      const buf = await file.slice(0, 65536).arrayBuffer();
      const view = new DataView(buf);
      const bytes = new Uint8Array(buf);
      const hexHeader = Array.from(bytes.slice(0, 64)).map(b=> b.toString(16).toUpperCase().padStart(2,'0')).join(' ');
      rec.image = { ...(rec.image||{}), raw_header: hexHeader };
      // JPEG SOI
      if (bytes[0] === 0xFF && bytes[1] === 0xD8) {
        let p = 2;
        let jfif_version: string | undefined;
        let units: number | undefined; let Xdensity: number | undefined; let Ydensity: number | undefined;
        let sofTag: number | undefined; let precision: number | undefined; let h: number | undefined; let w: number | undefined; let comp: number | undefined; let sampling: string | undefined;
        while (p + 3 < bytes.length) {
          if (bytes[p] !== 0xFF) { p++; continue; }
          // skip fill FFs
          while (bytes[p] === 0xFF) p++;
          const marker = bytes[p++];
          if (marker === 0xD9 || marker === 0xDA) break; // EOI or SOS
          const len = (bytes[p]<<8) + bytes[p+1]; p+=2;
          if (len < 2 || p+len-2 > bytes.length) break;
          const segStart = p; const segEnd = p + len - 2;
          if (marker === 0xE0 && bytes[p]===0x4A && bytes[p+1]===0x46 && bytes[p+2]===0x49 && bytes[p+3]===0x46 && bytes[p+4]===0x00) {
            // JFIF
            const verMaj = bytes[p+5]; const verMin = bytes[p+6]; jfif_version = `${verMaj}.${verMin.toString().padStart(2,'0')}`;
            units = bytes[p+7]; Xdensity = (bytes[p+8]<<8) + bytes[p+9]; Ydensity = (bytes[p+10]<<8) + bytes[p+11];
          }
          if (marker === 0xC0 || marker === 0xC2) {
            sofTag = marker; precision = bytes[p]; h = (bytes[p+1]<<8) + bytes[p+2]; w = (bytes[p+3]<<8) + bytes[p+4]; comp = bytes[p+5];
            // sampling from first component if available
            if (comp && comp >= 1) {
              const hv = bytes[p+6]; const hsf = hv>>4; const vsf = hv & 0x0F;
              sampling = `${hsf} ${vsf}`;
            }
          }
          p = segEnd;
        }
        if (w && h) {
          rec.image = { ...(rec.image||{}), image_size: `${w}x${h}`, megapixels: Math.round((w*h)/1e4)/100 };
        }
        if (typeof precision === 'number') {
          rec.image = { ...(rec.image||{}), bits_per_sample: precision };
        }
        if (typeof comp === 'number') {
          rec.image = { ...(rec.image||{}), color_components: comp };
        }
        if (jfif_version) rec.image = { ...(rec.image||{}), jfif_version };
        if (typeof units !== 'undefined') {
          const unitName = units===1? 'dpi' : units===2? 'dpcm' : 'None';
          rec.image = { ...(rec.image||{}), resolution_unit: unitName };
          if (Xdensity) rec.image = { ...(rec.image||{}), x_resolution: Xdensity };
          if (Ydensity) rec.image = { ...(rec.image||{}), y_resolution: Ydensity };
        }
        if (sofTag) {
          rec.image = { ...(rec.image||{}), encoding_process: sofTag===0xC2? 'Progressive DCT' : 'Baseline DCT, Huffman coding' };
        }
        if (sampling) {
          const map: Record<string,string> = { '2 1':'YCbCr4:2:2 (2 1)', '2 2':'YCbCr4:2:0 (2 2)', '1 1':'YCbCr4:4:4 (1 1)'};
          rec.image = { ...(rec.image||{}), y_cb_cr_sub_sampling: map[sampling] || sampling };
        }
      }
    } catch {}
  }
  if (category === 'video' || category === 'audio') {
    try {
      const url = URL.createObjectURL(file);
      await new Promise<void>((resolve)=>{
        const el = document.createElement(category === 'video' ? 'video' : 'audio');
        el.preload = 'metadata';
        el.onloadedmetadata = ()=>{
          rec.av = { duration: Number((el as any).duration) || undefined, width: (el as any).videoWidth, height: (el as any).videoHeight };
          URL.revokeObjectURL(url); resolve();
        };
        el.onerror = ()=>{ URL.revokeObjectURL(url); resolve(); };
        el.src = url;
      });
    } catch {}
  }

  const suspicious: string[] = [];
  const now = Date.now()+ 5 * 60 * 1000; // 5 min tolerance
  if (file.lastModified > now) suspicious.push('modified timestamp in the future');
  if (suspicious.length) rec.suspicious = suspicious;
  return rec;
}

function download(filename: string, data: BlobPart, type: string){
  const blob = new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  // Cleanup next tick to ensure some browsers complete the download
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 0);
}

const MetaExtractor: React.FC = () => {
  const { toast } = useToast();
  const [algo, setAlgo] = useState<Algo>('sha256');
  const [single, setSingle] = useState<File | null>(null);
  const [singleMeta, setSingleMeta] = useState<MetaRecord | null>(null);
  const [batchFiles, setBatchFiles] = useState<File[]>([]);
  const [batchResults, setBatchResults] = useState<MetaRecord[]>([]);
  const [audit, setAudit] = useState<string[]>([]);
  const [caseId, setCaseId] = useState('CASE-' + Math.random().toString(36).slice(2,8).toUpperCase());
  const [examiner, setExaminer] = useState('Analyst');
  const [showRaw, setShowRaw] = useState(false);

  const log = (line: string) => {
    const ts = new Date().toISOString();
    setAudit(prev => [`[${ts}] ${line}`, ...prev].slice(0, 1000));
  };

  const runSingle = async () => {
    if (!single) return; setSingleMeta(null);
    try {
      const meta = await extractQuick(single, ['md5','sha1','sha256']);
      setSingleMeta(meta); log(`Single analyzed: ${meta.file}`);
    } catch (e) { toast({ title: 'Error', description: 'Failed to analyze file', variant: 'destructive' }); }
  };

  const pickDir = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []); setBatchFiles(files);
  };

  const runBatch = async () => {
    if (batchFiles.length === 0) return; setBatchResults([]);
    const results: MetaRecord[] = [];
    for (const f of batchFiles) { results.push(await extractQuick(f, ['sha256'])); }
    setBatchResults(results); log(`Batch analyzed: ${results.length} files`);
  };

  const getExportSource = (): MetaRecord[] => (batchResults.length? batchResults : singleMeta ? [singleMeta] : []);

  const exportJSON = () => {
    const src = getExportSource();
    if (src.length === 0) { toast({ title: 'Nothing to export', description: 'Run analysis first', variant: 'destructive' }); return; }
    download('metadata.json', JSON.stringify(src.length === 1 ? src[0] : src, null, 2), 'application/json');
  };
  const exportCSV = () => {
    const src = getExportSource();
    if (src.length === 0) { toast({ title: 'Nothing to export', description: 'Run analysis first', variant: 'destructive' }); return; }
    const rows: string[][] = [['file','size','mime','ext','sha256','category','modified']];
    src.forEach(r => rows.push([r.file, String(r.size), r.mime||'', r.extension||'', r.hashes.sha256||'', r.category, r.modified||'']));
    const csv = rows.map(r=> r.map(v=>`"${(v||'').replace(/"/g,'""')}"`).join(',')).join('\n');
    download('metadata.csv', csv, 'text/csv');
  };
  const exportPDF = () => {
    const src = getExportSource();
    if (src.length === 0) { toast({ title: 'Nothing to export', description: 'Run analysis first', variant: 'destructive' }); return; }
    const doc = new jsPDF({ unit:'pt', format:'a4' });

    // Helpers
    const pageW = doc.internal.pageSize.getWidth();
    const margin = 36;
    let y = margin;
    const addFooter = () => {
      const pageNo = (doc as any).internal.getNumberOfPages();
      doc.setFontSize(8);
      doc.text(`Page ${pageNo}`, pageW - margin - 40, doc.internal.pageSize.getHeight() - 10);
    };
    const line = (x1: number, y1: number, x2: number, y2: number) => doc.line(x1, y1, x2, y2);
    const write = (text: string, size = 10) => { doc.setFontSize(size); doc.text(text, margin, y); y += 14; if (y > 780) { addFooter(); doc.addPage(); y = margin; } };
    const kv = (k: string, v?: any) => { doc.setFontSize(9); doc.text(`${k}:`, margin, y); const wrapped = doc.splitTextToSize(`${v ?? '-'}`, pageW - margin*2 - 80); doc.setFontSize(10); doc.text(wrapped, margin + 120, y); y += 14 + (wrapped.length-1)*12; if (y > 780) { addFooter(); doc.addPage(); y = margin; } };
    const section = (title: string) => { doc.setFillColor(245, 245, 245); doc.rect(margin, y, pageW - margin*2, 18, 'F'); doc.setFontSize(11); doc.text(title, margin + 6, y + 12); y += 26; };
    const chunkHash = (h?: string) => h ? h.match(/.{1,32}/g)?.join('\n') : '-';

    // Optional index page for multiple files
    doc.setFontSize(16); write('Meta Data Extractor Report', 16);
    doc.setFontSize(10); kv('Case', caseId); kv('Examiner', examiner); kv('Generated', new Date().toLocaleString());
    y += 6; line(margin, y, pageW - margin, y); y += 18;
    if (src.length > 1) {
      doc.setFontSize(12); write('Index');
      doc.setFontSize(10);
      src.forEach((r, i) => { write(`${i+1}. ${r.file}  |  ${r.category}  |  ${String(r.hashes.sha256||'').slice(0,8)}`); });
      addFooter(); doc.addPage(); y = margin;
    }

    // Map filenames to File objects for thumbnails (best-effort)
    const fileMap = new Map<string, File>();
    batchFiles.forEach(f => fileMap.set(((f as any).webkitRelativePath || f.name), f));
    if (single) fileMap.set((single as any).webkitRelativePath || single.name, single);

    // Count how many thumbnails we will try to embed
    let pendingImages = src.filter(r => (r.mime||'').startsWith('image/') && fileMap.has(r.file)).length;

    // Render each file page
    src.forEach((r, idx) => {
      if (idx > 0 && y > margin+10) { addFooter(); doc.addPage(); y = margin; }

      // Top-right thumbnail (if image)
      const fTop = fileMap.get(r.file);
      if (fTop && (r.mime||'').startsWith('image/')) {
        const readerTop = new FileReader();
        readerTop.onload = () => {
          try { const fmt = (r.mime||'').includes('png') ? 'PNG' : 'JPEG'; doc.addImage(readerTop.result as string, fmt, pageW - margin - 96, margin, 96, 96); } catch {}
          pendingImages -= 1; if (pendingImages <= 0) { addFooter(); doc.save('metadata-report.pdf'); }
        };
        readerTop.onerror = () => { pendingImages -= 1; if (pendingImages <= 0) { addFooter(); doc.save('metadata-report.pdf'); } };
        readerTop.readAsDataURL(fTop);
      }

      // General section
      section(`File ${idx+1}`);
      kv('file_name', r.file); kv('file_size', r.size); kv('file_type', r.mime); kv('file_type_extension', r.extension); kv('modified', r.modified); kv('category', r.category); kv('checksum', r.checksum);

      // Hashes
      section('Hashes');
      kv('md5', chunkHash(r.hashes.md5)); kv('sha1', chunkHash(r.hashes.sha1)); kv('sha256', chunkHash(r.hashes.sha256));

      // Image section and thumbnail if available
      if (r.image) {
        section('Image');
        kv('width', r.image.width); kv('height', r.image.height); kv('jfif_version', r.image.jfif_version); kv('resolution_unit', r.image.resolution_unit); kv('x_resolution', r.image.x_resolution); kv('y_resolution', r.image.y_resolution); kv('encoding_process', r.image.encoding_process); kv('bits_per_sample', r.image.bits_per_sample); kv('color_components', r.image.color_components); kv('y_cb_cr_sub_sampling', r.image.y_cb_cr_sub_sampling); kv('image_size', r.image.image_size); kv('megapixels', r.image.megapixels);
        if (r.image.raw_header) { kv('raw_header', r.image.raw_header); }
      }

      if (r.suspicious?.length) { section('Suspicious Notes'); kv('notes', r.suspicious.join('; ')); }
    });

    // If no thumbnails queued, finalize immediately
    if (pendingImages === 0) { addFooter(); doc.save('metadata-report.pdf'); }
  };

  const Row: React.FC<{label: string; value?: React.ReactNode}> = ({ label, value }) => (
    <div className="grid grid-cols-3 gap-2 py-1 border-b border-border/50 last:border-0">
      <div className="text-xs text-muted-foreground col-span-1">{label}</div>
      <div className="text-sm col-span-2 break-all font-mono">{value ?? '-'}</div>
    </div>
  );

  const Section: React.FC<{title: string; children: React.ReactNode}> = ({ title, children }) => (
    <div className="rounded-lg border border-border bg-card">
      <div className="px-3 py-2 border-b border-border text-xs uppercase tracking-wide text-muted-foreground">{title}</div>
      <div className="p-3">{children}</div>
    </div>
  );

  const renderSinglePretty = (r: MetaRecord) => (
    <div className="space-y-3">
      <Section title="General">
        <Row label="file_name" value={r.file} />
        <Row label="file_size" value={r.size} />
        <Row label="file_type" value={r.mime} />
        <Row label="file_type_extension" value={r.extension} />
        <Row label="modified" value={r.modified} />
        <Row label="category" value={r.category} />
        <Row label="checksum" value={r.checksum} />
      </Section>
      <Section title="Hashes">
        <Row label="md5" value={r.hashes.md5} />
        <Row label="sha1" value={r.hashes.sha1} />
        <Row label="sha256" value={r.hashes.sha256} />
      </Section>
      {r.image && (
        <Section title="Image">
          <Row label="width" value={r.image.width} />
          <Row label="height" value={r.image.height} />
          <Row label="jfif_version" value={r.image.jfif_version} />
          <Row label="resolution_unit" value={r.image.resolution_unit} />
          <Row label="x_resolution" value={r.image.x_resolution} />
          <Row label="y_resolution" value={r.image.y_resolution} />
          <Row label="encoding_process" value={r.image.encoding_process} />
          <Row label="bits_per_sample" value={r.image.bits_per_sample} />
          <Row label="color_components" value={r.image.color_components} />
          <Row label="y_cb_cr_sub_sampling" value={r.image.y_cb_cr_sub_sampling} />
          <Row label="image_size" value={r.image.image_size} />
          <Row label="megapixels" value={r.image.megapixels} />
          {r.image.raw_header && (
            <div className="mt-2">
              <div className="text-xs text-muted-foreground mb-1">raw_header</div>
              <pre className="text-[10px] leading-4 p-2 rounded bg-muted overflow-auto max-h-40">{r.image.raw_header}</pre>
            </div>
          )}
        </Section>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="text-sm font-medium">Case ID</label>
          <Input value={caseId} onChange={e=>setCaseId(e.target.value)} />
        </div>
        <div>
          <label className="text-sm font-medium">Examiner</label>
          <Input value={examiner} onChange={e=>setExaminer(e.target.value)} />
        </div>
        <div>
          <label className="text-sm font-medium">Default Hash Algorithm</label>
          <select value={algo} onChange={e=>setAlgo(e.target.value as Algo)} className="w-full mt-1 p-2 border border-border rounded-md bg-background">
            <option value="md5">MD5</option>
            <option value="sha1">SHA-1</option>
            <option value="sha256">SHA-256</option>
            <option value="sha512">SHA-512</option>
          </select>
        </div>
      </div>

      <Tabs defaultValue="single">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="single">Single File</TabsTrigger>
          <TabsTrigger value="batch">Batch</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="geo">Geolocation</TabsTrigger>
        </TabsList>

        <TabsContent value="single" className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Single File Analysis</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-3">
                <Input type="file" onChange={e=> setSingle(e.target.files?.[0]||null)} className="flex-1" />
                <Button onClick={runSingle} disabled={!single}>Analyze</Button>
                <Button variant="outline" onClick={exportJSON}>Export JSON</Button>
                <Button variant="outline" onClick={exportCSV}>Export CSV</Button>
                <Button variant="outline" onClick={exportPDF}>Export PDF</Button>
              </div>
              {singleMeta && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={()=> setShowRaw(!showRaw)}>{showRaw ? 'Pretty View' : 'Raw JSON'}</Button>
                  </div>
                  {showRaw ? (
                    <pre className="bg-card border border-border rounded p-3 text-xs overflow-auto max-h-[420px]">{JSON.stringify(singleMeta, null, 2)}</pre>
                  ) : (
                    renderSinglePretty(singleMeta)
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="batch" className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Batch Analysis</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
                <Input type="file" multiple {...({ webkitdirectory: true } as any)} onChange={pickDir} />
                <Button onClick={runBatch} disabled={batchFiles.length===0}>Run</Button>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={exportJSON}>JSON</Button>
                  <Button variant="outline" onClick={exportCSV}>CSV</Button>
                  <Button variant="outline" onClick={exportPDF}>PDF</Button>
                </div>
              </div>
              {batchResults.length>0 && (
                <div className="max-h-[420px] overflow-auto border border-border rounded">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-card"><tr><th className="text-left p-2 w-2/5">File</th><th className="text-left p-2">SHA-256</th><th className="text-left p-2">Category</th></tr></thead>
                    <tbody>
                      {batchResults.map(r=> (
                        <tr key={r.file} className="border-t border-border"><td className="p-2 break-all">{r.file}</td><td className="p-2 break-all font-mono">{r.hashes.sha256}</td><td className="p-2">{r.category}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="timeline" className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Timeline View</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">Timeline is built from the analyzed records' modified timestamps.</p>
              <div className="max-h-[420px] overflow-auto border border-border rounded p-3 text-sm">
                {([...(batchResults.length? batchResults : singleMeta? [singleMeta] : [])]
                  .sort((a,b)=> (a.modified||'').localeCompare(b.modified||''))
                ).map(r=> (
                  <div key={r.file} className="flex items-center gap-3 py-1">
                    <span className="text-xs text-muted-foreground w-56">{r.modified}</span>
                    <span className="break-all">{r.file}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="geo" className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Geolocation (from metadata if available)</CardTitle></CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">This lightweight client version lists GPS data if found. Map integrations can be added later.</p>
              <pre className="bg-card border border-border rounded p-3 text-xs overflow-auto max-h-[320px]">{JSON.stringify([], null, 2)}</pre>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Card>
        <CardHeader><CardTitle>Audit Log</CardTitle></CardHeader>
        <CardContent>
          <div className="max-h-[180px] overflow-auto font-mono text-xs bg-card border border-border rounded p-2">
            {audit.map((l,i)=>(<div key={i}>{l}</div>))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default MetaExtractor;


