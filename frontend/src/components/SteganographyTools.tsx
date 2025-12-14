import React, { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Upload, 
  Download, 
  Eye, 
  EyeOff, 
  FileImage, 
  Lock, 
  Unlock, 
  Image as ImageIcon,
  FileText,
  CheckCircle,
  AlertTriangle,
  Info,
  Settings,
  X
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';

const SteganographyTools = () => {
  const [activeTab, setActiveTab] = useState('encode');
  const [coverImage, setCoverImage] = useState<File | null>(null);
  const [coverImagePreview, setCoverImagePreview] = useState<string | null>(null);
  const [secretMessage, setSecretMessage] = useState('');
  const [encodedImage, setEncodedImage] = useState<string | null>(null);
  const [decodedMessage, setDecodedMessage] = useState('');
  const [stegoImage, setStegoImage] = useState<File | null>(null);
  const [stegoImagePreview, setStegoImagePreview] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [algorithm, setAlgorithm] = useState('lsb');
  const [bitDepth, setBitDepth] = useState(1);
  const [encodeMode, setEncodeMode] = useState<'text' | 'file' | 'image'>('text');
  const [payloadFile, setPayloadFile] = useState<File | null>(null);
  const [decodedFile, setDecodedFile] = useState<{ blob: Blob; name: string; mime?: string } | null>(null);
  const [decodedPreviewUrl, setDecodedPreviewUrl] = useState<string | null>(null);
  
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const payloadFileInputRef = useRef<HTMLInputElement>(null);

  // Helper functions for file embedding
  const asciiToBytes = (str: string): number[] => str.split('').map(c => c.charCodeAt(0) & 0xff);
  const utf8Encode = (str: string): Uint8Array => new TextEncoder().encode(str);
  const toUint32BE = (num: number): number[] => [ (num >>> 24) & 0xff, (num >>> 16) & 0xff, (num >>> 8) & 0xff, num & 0xff ];
  const bytesToBits = (arr: Uint8Array | number[]): string => Array.from(arr).map(b => (b & 0xff).toString(2).padStart(8, '0')).join('');
  const fromBitsToBytes = (bits: string): Uint8Array => {
    const len = Math.floor(bits.length / 8);
    const out = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      out[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
    }
    return out;
  };

  // Handle cover image upload for encoding
  const handleCoverImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      setCoverImage(file);
      const reader = new FileReader();
      reader.onload = (e) => {
        setCoverImagePreview(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      toast({
        title: "Invalid File",
        description: "Please select a valid image file",
        variant: "destructive",
      });
    }
  };

  // Handle stego image upload for decoding
  const handleStegoImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      setStegoImage(file);
      const reader = new FileReader();
      reader.onload = (e) => {
        setStegoImagePreview(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      toast({
        title: "Invalid File",
        description: "Please select a valid image file",
        variant: "destructive",
      });
    }
  };

  // Encode secret message or file into cover image
  const encodeMessage = async () => {
    if (!coverImage || (encodeMode === 'text' ? !secretMessage.trim() : !payloadFile)) {
      toast({
        title: "Missing Input",
        description: encodeMode === 'text' ? "Please select a cover image and enter a secret message" : "Please select a cover image and choose a file to hide",
        variant: "destructive",
      });
      return;
    }

    setIsProcessing(true);
    
    try {
      // Create canvas for image processing
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();
      
      img.onload = async () => {
        canvas.width = img.width;
        canvas.height = img.height;
        ctx?.drawImage(img, 0, 0);
        
        const imageData = ctx?.getImageData(0, 0, canvas.width, canvas.height);
        if (!imageData) return;
        
        // Build payload bits (text or file with header)
        let payloadBits = '';
        if (encodeMode === 'file') {
          const fileArrayBuffer = await payloadFile!.arrayBuffer();
          const fileBytes = new Uint8Array(fileArrayBuffer);
          const mimeStr = payloadFile!.type || 'application/octet-stream';
          const nameStr = payloadFile!.name || 'payload.bin';
          const magic = asciiToBytes('STEGF');
          const version = [1];
          const mimeBytes = Array.from(utf8Encode(mimeStr));
          const nameBytes = Array.from(utf8Encode(nameStr));
          const sizeBytes = toUint32BE(fileBytes.length);
          const lengths = [mimeBytes.length & 0xff, nameBytes.length & 0xff];
          const header = new Uint8Array([...magic, ...version, ...lengths, ...sizeBytes, ...mimeBytes, ...nameBytes]);
          const combined = new Uint8Array(header.length + fileBytes.length);
          combined.set(header, 0);
          combined.set(fileBytes, header.length);
          payloadBits = bytesToBits(combined);
        } else {
          const message = secretMessage + '\0';
          payloadBits = message.split('').map(char => char.charCodeAt(0).toString(2).padStart(8, '0')).join('');
        }
        
        // Check if image can hold the message (RGB channels only)
        const channelsAvailable = Math.floor(imageData.data.length / 4) * 3;
        const maxBits = channelsAvailable * bitDepth;
        if (payloadBits.length > maxBits) {
          toast({
            title: "Message Too Long",
            description: `Payload requires ${payloadBits.length} bits but image can only hold ${maxBits} bits`,
            variant: "destructive",
          });
          setIsProcessing(false);
          return;
        }
        
        // Encode message using LSB steganography honoring bitDepth
        let bitIndex = 0;
        const mask = ~((1 << bitDepth) - 1);
        for (let i = 0; i < imageData.data.length && bitIndex < payloadBits.length; i += 4) {
          for (let j = 0; j < 3 && bitIndex < payloadBits.length; j++) { // RGB channels only
            // Take next bitDepth bits from payloadBits
            const slice = payloadBits.slice(bitIndex, bitIndex + bitDepth);
            const val = parseInt(slice.padEnd(bitDepth, '0'), 2);
            const chanIndex = i + j;
            imageData.data[chanIndex] = (imageData.data[chanIndex] & mask) | val;
            bitIndex += bitDepth;
          }
        }
        
        // Put modified image data back to canvas
        ctx?.putImageData(imageData, 0, 0);
        
        // Convert to blob and create download link
        canvas.toBlob((blob) => {
          if (blob) {
            const url = URL.createObjectURL(blob);
            setEncodedImage(url);
            toast({
              title: "Encoding Complete",
              description: encodeMode === 'file' ? 'File has been embedded into the image' : 'Secret message has been encoded into the image',
            });
          }
        }, 'image/png');
        
        setIsProcessing(false);
      };
      
      img.src = coverImagePreview!;
      
    } catch (error) {
      console.error('Encoding error:', error);
      toast({
        title: "Encoding Failed",
        description: "Failed to encode the secret message",
        variant: "destructive",
      });
      setIsProcessing(false);
    }
  };

  // Decode secret message from stego image
  const decodeMessage = async () => {
    if (!stegoImage) {
      toast({
        title: "Missing Input",
        description: "Please select a stego image to decode",
        variant: "destructive",
      });
      return;
    }

    setIsProcessing(true);
    
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();
      
      img.onload = () => {
        canvas.width = img.width;
        canvas.height = img.height;
        ctx?.drawImage(img, 0, 0);
        
        const imageData = ctx?.getImageData(0, 0, canvas.width, canvas.height);
        if (!imageData) return;
        
        // Collect bits honoring bitDepth
        let bits = '';
        const mask = (1 << bitDepth) - 1;
        for (let i = 0; i < imageData.data.length; i += 4) {
          for (let j = 0; j < 3; j++) {
            const chanIndex = i + j;
            const lsbGroup = imageData.data[chanIndex] & mask;
            bits += lsbGroup.toString(2).padStart(bitDepth, '0');
          }
        }

        // Try parse file header "STEGF"
        const probe = fromBitsToBytes(bits.slice(0, 8 * 64));
        const probeStr = new TextDecoder().decode(probe);
        if (probeStr.startsWith('STEGF')) {
          const allBytes = fromBitsToBytes(bits);
          let p = 0;
          const read = (n: number) => { const out = allBytes.slice(p, p + n); p += n; return out; };
          const readU8 = () => allBytes[p++];
          const readU32 = () => { const b = read(4); return (b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]; };
          const magic = new TextDecoder().decode(read(5));
          if (magic !== 'STEGF') throw new Error('Invalid header');
          readU8(); // version
          const mimeLen = readU8();
          const nameLen = readU8();
          const size = readU32();
          const mime = new TextDecoder().decode(read(mimeLen));
          const name = new TextDecoder().decode(read(nameLen));
          const fileBytes = read(size);
          const blob = new Blob([fileBytes], { type: mime || 'application/octet-stream' });
          setDecodedMessage('');
          setDecodedFile({ blob, name: name || 'extracted.bin', mime });
          if (mime && mime.startsWith('image/')) {
            const url = URL.createObjectURL(blob);
            setDecodedPreviewUrl(url);
          } else {
            if (decodedPreviewUrl) {
              URL.revokeObjectURL(decodedPreviewUrl);
              setDecodedPreviewUrl(null);
            }
          }
          toast({ title: 'Decoding Complete', description: `Embedded file extracted (${name})` });
          setIsProcessing(false);
          return;
        }

        // Fallback: decode as null-terminated text
        let message = '';
        for (let i = 0; i + 8 <= bits.length; i += 8) {
          const byte = bits.slice(i, i + 8);
          const c = parseInt(byte, 2);
          if (c === 0) {
            setDecodedFile(null);
            setDecodedMessage(message);
            toast({ title: 'Decoding Complete', description: 'Secret message has been decoded successfully' });
            setIsProcessing(false);
            return;
          }
          message += String.fromCharCode(c);
        }
        setDecodedFile(null);
        setDecodedMessage(message);
        toast({ title: 'Decoding Complete', description: 'Message decoded (may be incomplete)' });
        setIsProcessing(false);
      };
      
      img.src = stegoImagePreview!;
      
    } catch (error) {
      console.error('Decoding error:', error);
      toast({
        title: "Decoding Failed",
        description: "Failed to decode the secret message",
        variant: "destructive",
      });
      setIsProcessing(false);
    }
  };

  // Download encoded image
  const downloadEncodedImage = () => {
    if (encodedImage) {
      const link = document.createElement('a');
      link.href = encodedImage;
      link.download = 'stego-image.png';
      link.click();
    }
  };

  // Clear all data
  const clearData = () => {
    setCoverImage(null);
    setCoverImagePreview(null);
    setSecretMessage('');
    setEncodedImage(null);
    setDecodedMessage('');
    setDecodedFile(null);
    if (decodedPreviewUrl) {
      URL.revokeObjectURL(decodedPreviewUrl);
      setDecodedPreviewUrl(null);
    }
    setStegoImage(null);
    setStegoImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (payloadFileInputRef.current) {
      payloadFileInputRef.current.value = '';
    }
    setPayloadFile(null);
    setEncodeMode('text');
  };

  return (
    <div className="space-y-6">
      <div className="text-center mb-8">
        <div className="flex items-center justify-center gap-3 mb-4">
          <Lock className="w-8 h-8 text-cyber-teal" />
          <h1 className="text-3xl font-bold">Steganography Tools</h1>
          <Unlock className="w-8 h-8 text-cyber-teal" />
        </div>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          Hide secret messages within images using advanced steganographic techniques. 
          Encode confidential information or decode hidden messages from suspicious images.
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="encode" className="flex items-center gap-2">
            <Lock className="w-4 h-4" />
            Encode Message
          </TabsTrigger>
          <TabsTrigger value="decode" className="flex items-center gap-2">
            <Unlock className="w-4 h-4" />
            Decode Message
          </TabsTrigger>
        </TabsList>

        {/* Encode Tab */}
        <TabsContent value="encode" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileImage className="w-5 h-5" />
                Cover Image Selection
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <Input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleCoverImageUpload}
                  className="flex-1"
                />
                <Button
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2"
                >
                  <Upload className="w-4 h-4" />
                  Browse
                </Button>
              </div>
              
              {coverImagePreview && (
                <div className="text-center">
                  <img 
                    src={coverImagePreview} 
                    alt="Cover" 
                    className="max-w-xs mx-auto rounded-lg border border-border"
                  />
                  <p className="text-sm text-muted-foreground mt-2">
                    {coverImage?.name} ({(coverImage?.size / 1024).toFixed(1)} KB)
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Payload
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Mode</label>
                  <select
                    value={encodeMode}
                    onChange={(e) => setEncodeMode(e.target.value as 'text' | 'file' | 'image')}
                    className="w-full mt-1 p-2 border border-border rounded-md bg-background"
                  >
                    <option value="text">Text</option>
                    <option value="file">File (PDF or any type)</option>
                    <option value="image">Image</option>
                  </select>
                </div>
              </div>

              {encodeMode === 'text' ? (
                <>
                  <Textarea
                    placeholder="Enter your secret message here..."
                    value={secretMessage}
                    onChange={(e) => setSecretMessage(e.target.value)}
                    rows={4}
                    className="resize-none"
                  />
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span>Characters: {secretMessage.length}</span>
                    <span>Bytes: {new Blob([secretMessage]).size}</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-4">
                    <Input
                      ref={payloadFileInputRef}
                      type="file"
                      accept={encodeMode === 'image' ? 'image/*' : '*/*'}
                      onChange={(e) => setPayloadFile(e.target.files?.[0] || null)}
                      className="flex-1"
                    />
                    <Button
                      variant="outline"
                      onClick={() => payloadFileInputRef.current?.click()}
                      className="flex items-center gap-2"
                    >
                      <Upload className="w-4 h-4" />
                      Choose File
                    </Button>
                  </div>
                  {payloadFile && (
                    <p className="text-sm text-muted-foreground">
                      Selected: {payloadFile.name} ({(payloadFile.size / 1024).toFixed(1)} KB, {payloadFile.type || 'application/octet-stream'})
                    </p>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="w-5 h-5" />
                Encoding Options
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Algorithm</label>
                  <select
                    value={algorithm}
                    onChange={(e) => setAlgorithm(e.target.value)}
                    className="w-full mt-1 p-2 border border-border rounded-md bg-background"
                  >
                    <option value="lsb">LSB (Least Significant Bit)</option>
                    <option value="dct">DCT (Discrete Cosine Transform)</option>
                    <option value="dwt">DWT (Discrete Wavelet Transform)</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium">Bit Depth</label>
                  <select
                    value={bitDepth}
                    onChange={(e) => setBitDepth(Number(e.target.value))}
                    className="w-full mt-1 p-2 border border-border rounded-md bg-background"
                  >
                    <option value={1}>1 bit</option>
                    <option value={2}>2 bits</option>
                    <option value={4}>4 bits</option>
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-4">
            <Button
              onClick={encodeMessage}
              disabled={!coverImage || (encodeMode === 'text' ? !secretMessage.trim() : !payloadFile) || isProcessing}
              className="flex-1 flex items-center gap-2"
            >
              {isProcessing ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  Encoding...
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  {encodeMode === 'file' ? 'Encode File' : 'Encode Message'}
                </>
              )}
            </Button>
            <Button
              variant="outline"
              onClick={clearData}
              className="flex items-center gap-2"
            >
              <X className="w-4 h-4" />
              Clear
            </Button>
          </div>

          {encodedImage && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-500" />
                  Encoded Image
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-center">
                  <img 
                    src={encodedImage} 
                    alt="Encoded" 
                    className="max-w-xs mx-auto rounded-lg border border-border"
                  />
                  <p className="text-sm text-muted-foreground mt-2">
                    Stego image ready for download
                  </p>
                </div>
                <Button
                  onClick={downloadEncodedImage}
                  className="w-full flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Download Stego Image
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Decode Tab */}
        <TabsContent value="decode" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5" />
                Stego Image Selection
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <Input
                  type="file"
                  accept="image/*"
                  onChange={handleStegoImageUpload}
                  className="flex-1"
                />
                <Button
                  variant="outline"
                  onClick={() => {
                    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
                    fileInput?.click();
                  }}
                  className="flex items-center gap-2"
                >
                  <Upload className="w-4 h-4" />
                  Browse
                </Button>
              </div>
              
              {stegoImagePreview && (
                <div className="text-center">
                  <img 
                    src={stegoImagePreview} 
                    alt="Stego" 
                    className="max-w-xs mx-auto rounded-lg border border-border"
                  />
                  <p className="text-sm text-muted-foreground mt-2">
                    {stegoImage?.name} ({(stegoImage?.size / 1024).toFixed(1)} KB)
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="flex gap-4">
            <Button
              onClick={decodeMessage}
              disabled={!stegoImage || isProcessing}
              className="flex-1 flex items-center gap-2"
            >
              {isProcessing ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  Decoding...
                </>
              ) : (
                <>
                  <Unlock className="w-4 h-4" />
                  Decode Message
                </>
              )}
            </Button>
            <Button
              variant="outline"
              onClick={clearData}
              className="flex items-center gap-2"
            >
              <X className="w-4 h-4" />
              Clear
            </Button>
          </div>

          {decodedMessage && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="w-5 h-5 text-blue-500" />
                  Decoded Message
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="bg-muted p-4 rounded-lg">
                  <p className="whitespace-pre-wrap font-mono text-sm">{decodedMessage}</p>
                </div>
                <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                  <Info className="w-4 h-4" />
                  <span>Message length: {decodedMessage.length} characters</span>
                </div>
              </CardContent>
            </Card>
          )}

          {decodedFile && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="w-5 h-5 text-blue-500" />
                  Extracted File
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">{decodedFile.name}</p>
                {decodedFile.mime?.startsWith('image/') && decodedPreviewUrl && (
                  <div className="text-center">
                    <img src={decodedPreviewUrl} alt="Extracted" className="max-w-xs mx-auto rounded-lg border border-border" />
                  </div>
                )}
                <Button
                  onClick={() => {
                    const url = decodedPreviewUrl || URL.createObjectURL(decodedFile.blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = decodedFile.name;
                    a.click();
                    if (!decodedPreviewUrl) URL.revokeObjectURL(url);
                  }}
                  className="flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Download Extracted File
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Information Card */}
      <Card className="bg-muted/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Info className="w-5 h-5" />
            About Steganography
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="text-center">
              <Badge variant="secondary" className="mb-2">LSB Method</Badge>
              <p className="text-sm text-muted-foreground">
                Hides data in the least significant bits of pixel values
              </p>
            </div>
            <div className="text-center">
              <Badge variant="secondary" className="mb-2">Security</Badge>
              <p className="text-sm text-muted-foreground">
                Messages are invisible to the human eye
              </p>
            </div>
            <div className="text-center">
              <Badge variant="secondary" className="mb-2">Capacity</Badge>
              <p className="text-sm text-muted-foreground">
                Limited by image size and bit depth used
              </p>
            </div>
          </div>
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              <strong>Security Note:</strong> This tool is for legitimate forensic analysis and security research only. 
              Always ensure you have proper authorization before analyzing images for hidden content.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    </div>
  );
};

export default SteganographyTools;
