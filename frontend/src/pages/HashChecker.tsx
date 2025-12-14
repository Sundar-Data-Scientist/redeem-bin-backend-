import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, FileCode, FileJson, FileText, Hash, ShieldAlert, Upload, XCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { jsPDF } from 'jspdf';
import CryptoJS from 'crypto-js';

type Algo = 'MD5' | 'SHA1' | 'SHA256' | 'SHA512';

const CHUNK_SIZE = 8 * 1024 * 1024; // 8 MB

function readFileInChunks(file: File, onChunk: (wa: CryptoJS.lib.WordArray) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    let offset = 0;
    const reader = new FileReader();

    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onabort = () => reject(new Error('Read aborted'));
    reader.onload = (e) => {
      const result = e.target?.result;
      if (!(result instanceof ArrayBuffer)) return reject(new Error('Unexpected read result'));
      const wordArray = CryptoJS.lib.WordArray.create(result as any);
      onChunk(wordArray);
      offset += CHUNK_SIZE;
      if (offset < file.size) {
        readNext();
      } else {
        resolve();
      }
    };

    function readNext() {
      const slice = file.slice(offset, Math.min(offset + CHUNK_SIZE, file.size));
      reader.readAsArrayBuffer(slice);
    }

    readNext();
  });
}

async function computeHash(file: File, algo: Algo): Promise<string> {
  const hasher =
    algo === 'MD5' ? CryptoJS.algo.MD5.create() :
    algo === 'SHA1' ? CryptoJS.algo.SHA1.create() :
    algo === 'SHA256' ? CryptoJS.algo.SHA256.create() :
    CryptoJS.algo.SHA512.create();

  await readFileInChunks(file, (wa) => hasher.update(wa));
  const digest = hasher.finalize();
  return digest.toString(CryptoJS.enc.Hex);
}

async function verifyFile(file: File, expected: string, algo: Algo): Promise<boolean> {
  const got = await computeHash(file, algo);
  return got.toLowerCase() === expected.trim().toLowerCase();
}

async function hashDirectory(files: File[], algo: Algo, recursive: boolean, onProgress?: (done: number, total: number) => void): Promise<Record<string, string>> {
  const results: Record<string, string> = {};
  const total = files.length;
  let done = 0;
  const CONCURRENCY = 3;
  const queue = files.slice();

  async function worker() {
    while (queue.length) {
      const f = queue.shift() as File;
      const hash = await computeHash(f, algo);
      results[(f as any).webkitRelativePath || f.name] = hash;
      done += 1;
      onProgress?.(done, total);
    }
  }
  const workers = Array.from({ length: Math.min(CONCURRENCY, total) }, () => worker());
  await Promise.all(workers);
  return results;
}

function downloadBlob(data: BlobPart, filename: string, type: string) {
  const blob = new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

const HashChecker: React.FC = () => {
  const { toast } = useToast();
  const [algo, setAlgo] = useState<Algo>('SHA256');
  const [singleFile, setSingleFile] = useState<File | null>(null);
  const [singleHashes, setSingleHashes] = useState<Record<Algo, string> | null>(null);
  const [verFile, setVerFile] = useState<File | null>(null);
  const [verAlgo, setVerAlgo] = useState<Algo>('SHA256');
  const [verExpected, setVerExpected] = useState('');
  const [verResult, setVerResult] = useState<null | boolean>(null);
  const [dirFiles, setDirFiles] = useState<File[]>([]);
  const [dirAlgo, setDirAlgo] = useState<Algo>('SHA256');
  const [dirProgress, setDirProgress] = useState<string>('');
  const [dirResults, setDirResults] = useState<Record<string, string>>({});
  const [audit, setAudit] = useState<string[]>([]);
  const [manifest, setManifest] = useState<Record<string, string>>({});
  const [checkResults, setCheckResults] = useState<Array<{ file: string; status: 'OK'|'MISSING'|'MISMATCH'; expected?: string; got?: string }>>([]);

  const log = useCallback((line: string) => {
    const ts = new Date().toISOString();
    setAudit((prev) => [(`[${ts}] ${line}`), ...prev].slice(0, 1000));
  }, []);

  const computeAllForSingle = async () => {
    if (!singleFile) return;
    setSingleHashes(null);
    try {
      const entries: [Algo, string][] = [];
      for (const a of ['MD5', 'SHA1', 'SHA256', 'SHA512'] as Algo[]) {
        const h = await computeHash(singleFile, a);
        entries.push([a, h]);
      }
      const out = Object.fromEntries(entries) as Record<Algo, string>;
      setSingleHashes(out);
      log(`Hashed file '${singleFile.name}' (all algos)`);
    } catch (e) {
      toast({ title: 'Error', description: 'Failed hashing file', variant: 'destructive' });
      log(`ERROR hashing single file: ${(e as Error).message}`);
    }
  };

  const handleVerify = async () => {
    if (!verFile || !verExpected.trim()) return;
    try {
      const ok = await verifyFile(verFile, verExpected, verAlgo);
      setVerResult(ok);
      log(`Verify '${verFile.name}' with ${verAlgo}: ${ok ? 'MATCH' : 'MISMATCH'}`);
    } catch (e) {
      toast({ title: 'Error', description: 'Verification failed', variant: 'destructive' });
      log(`ERROR verify: ${(e as Error).message}`);
    }
  };

  const pickDirectory = (evt: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(evt.target.files || []);
    setDirFiles(files);
    setDirResults({});
  };

  const runDirHash = async () => {
    if (dirFiles.length === 0) return;
    setDirResults({});
    setDirProgress('Starting...');
    try {
      const res = await hashDirectory(dirFiles, dirAlgo, true, (done, total) => setDirProgress(`${done}/${total}`));
      setDirResults(res);
      log(`Directory hashed (${Object.keys(res).length} files) with ${dirAlgo}`);
    } catch (e) {
      toast({ title: 'Error', description: 'Batch hashing failed', variant: 'destructive' });
      log(`ERROR dir hash: ${(e as Error).message}`);
    } finally {
      setDirProgress('');
    }
  };

  const exportJSON = () => downloadBlob(JSON.stringify(dirResults, null, 2), 'hashes.json', 'application/json');
  const exportCSV = () => {
    const rows = [['File', 'Hash']].concat(Object.entries(dirResults));
    const csv = rows.map(r => r.map(v => `"${(v ?? '').toString().replace(/"/g,'""')}"`).join(',')).join('\n');
    downloadBlob(csv, 'hashes.csv', 'text/csv');
  };
  const exportPDF = () => {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    doc.setFontSize(14);
    doc.text('Forensic Hash Report', 40, 40);
    doc.setFontSize(10);
    const now = new Date().toLocaleString();
    doc.text(`Generated: ${now}`, 40, 60);
    let y = 90;
    for (const [file, hash] of Object.entries(dirResults)) {
      const wrapped = doc.splitTextToSize(`${file}: ${hash}`, 520);
      wrapped.forEach((line: string) => { doc.text(line, 40, y); y += 14; if (y > 760) { doc.addPage(); y = 40; } });
    }
    doc.save('hash-report.pdf');
  };

  const createManifest = () => {
    setManifest(dirResults);
    toast({ title: 'Manifest created', description: `${Object.keys(dirResults).length} entries` });
  };
  const saveManifestJSON = () => downloadBlob(JSON.stringify(manifest, null, 2), 'manifest.json', 'application/json');
  const saveManifestCSV = () => {
    const rows = [['File', 'Hash']].concat(Object.entries(manifest));
    const csv = rows.map(r => r.join(',')).join('\n');
    downloadBlob(csv, 'manifest.csv', 'text/csv');
  };

  const loadManifest = (evt: React.ChangeEvent<HTMLInputElement>) => {
    const f = evt.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result || '{}')) as Record<string, string>;
        setManifest(data);
        toast({ title: 'Manifest loaded', description: `${Object.keys(data).length} entries` });
      } catch {
        toast({ title: 'Invalid manifest', variant: 'destructive' });
      }
    };
    reader.readAsText(f);
  };

  const checkManifest = async (files: File[]) => {
    if (Object.keys(manifest).length === 0) return;
    const map = new Map<string, File>();
    for (const f of files) map.set((f as any).webkitRelativePath || f.name, f);
    const results: Array<{ file: string; status: 'OK'|'MISSING'|'MISMATCH'; expected?: string; got?: string }> = [];
    for (const [path, expected] of Object.entries(manifest)) {
      const f = map.get(path);
      if (!f) { results.push({ file: path, status: 'MISSING' }); continue; }
      const got = await computeHash(f, 'SHA256');
      if (got.toLowerCase() === expected.toLowerCase()) results.push({ file: path, status: 'OK' });
      else results.push({ file: path, status: 'MISMATCH', expected, got });
    }
    setCheckResults(results);
    log(`Manifest checked: OK=${results.filter(r=>r.status==='OK').length}, MISSING=${results.filter(r=>r.status==='MISSING').length}, MISMATCH=${results.filter(r=>r.status==='MISMATCH').length}`);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card shadow-card">
        <div className="container mx-auto px-4 py-6 flex items-center gap-3">
          <div className="flex items-center gap-3 ml-2">
            <Hash className="w-7 h-7 text-cyber-teal" />
            <h1 className="text-2xl font-bold">Forensic Hash Checker</h1>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <Tabs defaultValue="single">
          <TabsList className="grid w-full grid-cols-4 mb-6">
            <TabsTrigger value="single">Single File</TabsTrigger>
            <TabsTrigger value="batch">Batch</TabsTrigger>
            <TabsTrigger value="verify">Verification</TabsTrigger>
            <TabsTrigger value="manifest">Manifest</TabsTrigger>
          </TabsList>

          {/* Single File */}
          <TabsContent value="single" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Single File Hashing</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-3">
                  <Input type="file" onChange={(e)=> setSingleFile(e.target.files?.[0] || null)} className="flex-1" />
                  <Button onClick={computeAllForSingle} disabled={!singleFile}>Compute</Button>
                </div>
                {singleHashes && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {(['MD5','SHA1','SHA256','SHA512'] as Algo[]).map((a)=> (
                      <div key={a} className="p-3 rounded border border-border bg-card flex items-center justify-between gap-3">
                        <div>
                          <div className="text-xs text-muted-foreground">{a}</div>
                          <div className="font-mono text-sm break-all">{singleHashes[a]}</div>
                        </div>
                        <Button variant="outline" size="sm" onClick={()=> navigator.clipboard.writeText(singleHashes[a])}>Copy</Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Batch */}
          <TabsContent value="batch" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Batch Hashing (Directory)</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
                  <div className="flex items-center gap-2">
                    <span className="text-sm">Algorithm</span>
                    <select value={dirAlgo} onChange={(e)=> setDirAlgo(e.target.value as Algo)} className="p-2 rounded border border-border bg-background">
                      <option>MD5</option><option>SHA1</option><option>SHA256</option><option>SHA512</option>
                    </select>
                  </div>
                  <input type="file" multiple onChange={pickDirectory} {...({ webkitdirectory: true } as any)} className="block w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-secondary file:text-foreground" />
                  <Button onClick={runDirHash} disabled={dirFiles.length===0}>Hash Directory</Button>
                </div>
                {dirProgress && <div className="text-sm text-muted-foreground">Progress: {dirProgress}</div>}
                {Object.keys(dirResults).length>0 && (
                  <div className="space-y-3">
                    <div className="flex gap-2 flex-wrap">
                      <Button variant="outline" onClick={exportCSV}><FileText className="w-4 h-4 mr-1"/>CSV</Button>
                      <Button variant="outline" onClick={exportJSON}><FileJson className="w-4 h-4 mr-1"/>JSON</Button>
                      <Button variant="outline" onClick={exportPDF}><FileCode className="w-4 h-4 mr-1"/>PDF</Button>
                      <Button onClick={createManifest}>Create Manifest</Button>
                    </div>
                    <div className="max-h-[360px] overflow-auto border border-border rounded">
                      <table className="w-full text-sm">
                        <thead className="sticky top-0 bg-card">
                          <tr><th className="text-left p-2 w-2/5">File</th><th className="text-left p-2">Hash ({dirAlgo})</th></tr>
                        </thead>
                        <tbody>
                          {Object.entries(dirResults).map(([f,h])=> (
                            <tr key={f} className="border-t border-border"><td className="p-2 break-all">{f}</td><td className="p-2 break-all font-mono">{h}</td></tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Verification */}
          <TabsContent value="verify" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Verification</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
                  <Input type="file" onChange={(e)=> setVerFile(e.target.files?.[0] || null)} />
                  <select value={verAlgo} onChange={(e)=> setVerAlgo(e.target.value as Algo)} className="p-2 rounded border border-border bg-background">
                    <option>MD5</option><option>SHA1</option><option>SHA256</option><option>SHA512</option>
                  </select>
                  <Input placeholder="Known hash" value={verExpected} onChange={(e)=> setVerExpected(e.target.value)} />
                </div>
                <div className="flex gap-2">
                  <Button onClick={handleVerify} disabled={!verFile || !verExpected.trim()}>Verify</Button>
                  {verResult !== null && (
                    <div className={`flex items-center gap-2 px-3 py-2 rounded border ${verResult ? 'border-green-600 text-green-500' : 'border-red-600 text-red-500'}`}>
                      {verResult ? <CheckCircle2 className="w-4 h-4"/> : <XCircle className="w-4 h-4"/>}
                      {verResult ? 'Match' : 'Mismatch'}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Manifest */}
          <TabsContent value="manifest" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Manifest Management</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-2 flex-wrap">
                  <Button variant="outline" onClick={saveManifestJSON}>Save Manifest JSON</Button>
                  <Button variant="outline" onClick={saveManifestCSV}>Save Manifest CSV</Button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
                  <div className="space-y-2">
                    <div className="text-sm">Load Manifest (JSON)</div>
                    <Input type="file" accept="application/json" onChange={loadManifest} />
                  </div>
                  <div className="space-y-2">
                    <div className="text-sm">Pick Directory to Check</div>
                    <input type="file" multiple onChange={(e)=> checkManifest(Array.from(e.target.files||[]))} {...({ webkitdirectory: true } as any)} className="block w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-secondary file:text-foreground" />
                  </div>
                </div>
                {checkResults.length>0 && (
                  <div className="max-h-[360px] overflow-auto border border-border rounded">
                    <table className="w-full text-sm">
                      <thead className="sticky top-0 bg-card"><tr><th className="text-left p-2 w-2/5">File</th><th className="text-left p-2">Status</th><th className="text-left p-2">Details</th></tr></thead>
                      <tbody>
                        {checkResults.map((r)=> (
                          <tr key={r.file} className="border-t border-border">
                            <td className="p-2 break-all">{r.file}</td>
                            <td className={`p-2 ${r.status==='OK'?'text-green-500': r.status==='MISSING'?'text-yellow-500':'text-red-500'}`}>{r.status}</td>
                            <td className="p-2 break-all font-mono">{r.status==='MISMATCH' ? `expected=${r.expected} got=${r.got}` : ''}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Audit Log</CardTitle></CardHeader>
              <CardContent>
                <div className="max-h-[200px] overflow-auto font-mono text-xs bg-card border border-border rounded p-2">
                  {audit.map((l,idx)=> (<div key={idx}>{l}</div>))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default HashChecker;


