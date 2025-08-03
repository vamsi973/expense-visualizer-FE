import { Injectable } from '@angular/core';
import { Observable, from, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { createWorker } from 'tesseract.js';

export interface OCRResult {
  text: string;
  confidence: number;
  amount?: number;
  date?: Date;
  vendor?: string;
  items?: Array<{
    name: string;
    price: number;
  }>;
}

export interface ReceiptData {
  totalAmount: number;
  date: Date;
  vendor: string;
  items?: Array<{
    name: string;
    price: number;
  }>;
  tax?: number;
  subtotal?: number;
}

@Injectable({
  providedIn: 'root'
})
export class OCRService {
  private worker: any = null;

  constructor() {
    this.initializeWorker();
  }

  private async initializeWorker(): Promise<void> {
    try {
      this.worker = await createWorker('eng');
      console.log('Tesseract worker initialized');
    } catch (error) {
      console.error('Error initializing Tesseract worker:', error);
    }
  }

  // Camera and Image Capture
  async captureImage(): Promise<string> {
    try {
      const image = await Camera.getPhoto({
        quality: 90,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Camera
      });

      return image.dataUrl || '';
    } catch (error) {
      console.error('Error capturing image:', error);
      throw error;
    }
  }

  async selectImageFromGallery(): Promise<string> {
    try {
      const image = await Camera.getPhoto({
        quality: 90,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Photos
      });

      return image.dataUrl || '';
    } catch (error) {
      console.error('Error selecting image from gallery:', error);
      throw error;
    }
  }

  // OCR Processing
  async processImage(imageDataUrl: string): Promise<OCRResult> {
    if (!this.worker) {
      throw new Error('Tesseract worker not initialized');
    }

    try {
      const { data } = await this.worker.recognize(imageDataUrl);
      
      const result: OCRResult = {
        text: data.text,
        confidence: data.confidence
      };

      // Extract structured data from OCR text
      const extractedData = this.extractReceiptData(data.text);
      Object.assign(result, extractedData);

      return result;
    } catch (error) {
      console.error('Error processing image with OCR:', error);
      throw error;
    }
  }

  // Data Extraction
  private extractReceiptData(text: string): Partial<ReceiptData> {
    const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);
    
    const result: Partial<ReceiptData> = {};

    // Extract total amount
    result.totalAmount = this.extractTotalAmount(lines);
    
    // Extract date
    result.date = this.extractDate(lines);
    
    // Extract vendor name
    result.vendor = this.extractVendor(lines);
    
    // Extract items
    result.items = this.extractItems(lines);

    return result;
  }

  private extractTotalAmount(lines: string[]): number {
    const totalPatterns = [
      /total[\s:]*\$?(\d+\.?\d*)/i,
      /amount[\s:]*\$?(\d+\.?\d*)/i,
      /due[\s:]*\$?(\d+\.?\d*)/i,
      /\$(\d+\.?\d*)\s*$/i
    ];

    for (const line of lines.reverse()) { // Start from bottom where total usually is
      for (const pattern of totalPatterns) {
        const match = line.match(pattern);
        if (match) {
          return parseFloat(match[1]);
        }
      }
    }

    return 0;
  }

  private extractDate(lines: string[]): Date {
    const datePatterns = [
      /(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/,
      /(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/,
      /(\w+)\s+(\d{1,2}),?\s+(\d{4})/,
      /(\d{1,2})\s+(\w+)\s+(\d{4})/
    ];

    for (const line of lines) {
      for (const pattern of datePatterns) {
        const match = line.match(pattern);
        if (match) {
          try {
            return new Date(line);
          } catch (error) {
            console.error('Error parsing date:', error);
          }
        }
      }
    }

    return new Date(); // Default to current date
  }

  private extractVendor(lines: string[]): string {
    // Usually the first few lines contain vendor information
    for (let i = 0; i < Math.min(5, lines.length); i++) {
      const line = lines[i];
      // Skip lines that are likely not vendor names
      if (line.length > 3 && line.length < 50 && 
          !line.match(/^\d/) && 
          !line.match(/total|amount|date|time/i) &&
          !line.match(/^\$?\d+\.?\d*$/)) {
        return line;
      }
    }

    return 'Unknown Vendor';
  }

  private extractItems(lines: string[]): Array<{name: string, price: number}> {
    const items: Array<{name: string, price: number}> = [];
    const itemPattern = /(.+?)\s+\$?(\d+\.?\d*)$/;

    for (const line of lines) {
      const match = line.match(itemPattern);
      if (match && match[1].trim().length > 2) {
        items.push({
          name: match[1].trim(),
          price: parseFloat(match[2])
        });
      }
    }

    return items;
  }

  // Utility methods
  async preprocessImage(imageDataUrl: string): Promise<string> {
    // This would typically involve image preprocessing like:
    // - Converting to grayscale
    // - Applying contrast enhancement
    // - Noise reduction
    // - Deskewing
    
    // For now, return the original image
    // TODO: Implement image preprocessing
    return imageDataUrl;
  }

  async validateReceiptData(data: ReceiptData): Promise<boolean> {
    // Basic validation
    if (!data.totalAmount || data.totalAmount <= 0) {
      return false;
    }

    if (!data.date || isNaN(data.date.getTime())) {
      return false;
    }

    if (!data.vendor || data.vendor.trim().length === 0) {
      return false;
    }

    return true;
  }

  // Batch processing
  async processMultipleImages(imageDataUrls: string[]): Promise<OCRResult[]> {
    const results: OCRResult[] = [];
    
    for (const imageDataUrl of imageDataUrls) {
      try {
        const result = await this.processImage(imageDataUrl);
        results.push(result);
      } catch (error) {
        console.error('Error processing image:', error);
        results.push({
          text: '',
          confidence: 0
        });
      }
    }

    return results;
  }

  // Cleanup
  async terminateWorker(): Promise<void> {
    if (this.worker) {
      await this.worker.terminate();
      this.worker = null;
    }
  }

  // Error handling
  private handleOCRError(error: any): Observable<OCRResult> {
    console.error('OCR processing error:', error);
    return of({
      text: '',
      confidence: 0
    });
  }

  // Performance optimization
  async setOCRParameters(params: {
    lang?: string;
    tessedit_char_whitelist?: string;
    tessedit_pageseg_mode?: string;
  }): Promise<void> {
    if (!this.worker) {
      return;
    }

    try {
      if (params.lang) {
        await this.worker.loadLanguage(params.lang);
        await this.worker.initialize(params.lang);
      }

      if (params.tessedit_char_whitelist) {
        await this.worker.setParameters({
          tessedit_char_whitelist: params.tessedit_char_whitelist
        });
      }

      if (params.tessedit_pageseg_mode) {
        await this.worker.setParameters({
          tessedit_pageseg_mode: params.tessedit_pageseg_mode
        });
      }
    } catch (error) {
      console.error('Error setting OCR parameters:', error);
    }
  }
} 