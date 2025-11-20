// screens/DashboardScreen.tsx
import { FontAwesome5 } from '@expo/vector-icons';
import axios from 'axios';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { signOut } from 'firebase/auth';
import { addDoc, collection, deleteDoc, doc, getDocs, query, where } from 'firebase/firestore';
import OpenAI from 'openai';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { auth, db } from '../firebaseConfig';
import { InvoiceData } from './types';

const OCR_SPACE_API_KEY = 'K85674010588957';
const DEEPSEEK_API_KEY = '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';

const openai = new OpenAI({
  baseURL: 'https://openrouter.ai/api/v1',
  apiKey: DEEPSEEK_API_KEY,
});

interface ExtractedBillData {
  vendor: string;
  date: string;
  totalAmount: string;
  confidence: string;
  reasoning: string;
}

export default function DashboardScreen() {
  const [invoices, setInvoices] = useState<InvoiceData[]>([]);
  const [userEmail, setUserEmail] = useState('');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [extractedData, setExtractedData] = useState<ExtractedBillData | null>(null);
  const [rawText, setRawText] = useState('');
  const [isProcessingOCR, setIsProcessingOCR] = useState(false);
  const [isProcessingAI, setIsProcessingAI] = useState(false);
  const [showRawText, setShowRawText] = useState(false);
  const [showReasoning, setShowReasoning] = useState(false);
  const [totalAmount, setTotalAmount] = useState(0);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Calculate total amount from all invoices
  const calculateTotalAmount = (invoicesList: InvoiceData[]) => {
    const total = invoicesList.reduce((sum, invoice) => {
      if (invoice.amount) {
        const numericAmount = parseFloat(invoice.amount.replace(/[^0-9.]/g, ''));
        return sum + (isNaN(numericAmount) ? 0 : numericAmount);
      }
      return sum;
    }, 0);
    setTotalAmount(total);
  };

  const loadInvoices = useCallback(async (userId: string) => {
    try {
      const q = query(collection(db, 'invoices'), where('userId', '==', userId));
      const querySnapshot = await getDocs(q);
      
      const invoicesList: InvoiceData[] = [];
      querySnapshot.forEach((docSnapshot) => {
        const data = docSnapshot.data() as InvoiceData;
        invoicesList.push({ id: docSnapshot.id, ...data });
      });
      
      invoicesList.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      setInvoices(invoicesList);
      calculateTotalAmount(invoicesList);
    } catch (error: any) {
      Alert.alert('Error Loading Invoices', error.message);
    }
  }, []);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) {
      router.replace('/login');
      return;
    }

    setUserEmail(user.email || '');
    loadInvoices(user.uid);
  }, [loadInvoices]);

  // Excel Export Function
  const exportToExcel = async () => {
    if (invoices.length === 0) {
      Alert.alert('No Data', 'No bill data to export!');
      return;
    }

    setIsExporting(true);
    
    try {
      // Create CSV content
      const headers = ['Vendor/Company Name', 'Date', 'Amount', 'Confidence', 'Timestamp'];
      const csvData = invoices.map(invoice => [
        invoice.vendor || 'Unknown',
        invoice.date || 'No date',
        invoice.amount || 'N/A',
        invoice.confidence || 'N/A',
        invoice.timestamp ? new Date(invoice.timestamp).toLocaleDateString() : 'N/A'
      ]);

      // Create CSV string
      const csvContent = [
        headers.join(','),
        ...csvData.map(row => row.map(field => 
          // Escape fields that contain commas or quotes
          typeof field === 'string' && (field.includes(',') || field.includes('"')) 
            ? `"${field.replace(/"/g, '""')}"` 
            : field
        ).join(','))
      ].join('\n');

      // Create CSV content and show in alert
      // In a real app, you would implement proper file sharing
      Alert.alert(
        '📊 Export Complete',
        'CSV content ready:\n\n' + csvContent.substring(0, 200) + '...',
        [
          { text: 'OK', style: 'default' }
        ]
      );

    } catch (error: any) {
      Alert.alert('Export Error', 'Failed to export data: ' + error.message);
    } finally {
      setIsExporting(false);
    }
  };

  // Delete invoice function
  const deleteInvoice = async (invoiceId: string, vendorName: string) => {
    Alert.alert(
      '🗑️ Delete Bill',
      `Are you sure you want to delete the bill from "${vendorName}"?`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setIsDeleting(invoiceId);
            try {
              await deleteDoc(doc(db, 'invoices', invoiceId));
              
              if (auth.currentUser) {
                await loadInvoices(auth.currentUser.uid);
              }
              
              Alert.alert('✅ Success', 'Bill deleted successfully!');
            } catch (error: any) {
              Alert.alert('❌ Error', 'Failed to delete bill: ' + error.message);
            } finally {
              setIsDeleting(null);
            }
          },
        },
      ]
    );
  };

  // Enhanced OCR text extraction using the new method
  async function extractTextFromImage(uri: string): Promise<string> {
    try {
      setIsProcessingOCR(true);
      setRawText('');
      setExtractedData(null);

      const formData = new FormData();
      formData.append('apikey', OCR_SPACE_API_KEY);
      formData.append(
        'file',
        { uri, name: 'image.jpg', type: 'image/jpeg' } as any
      );
      formData.append('language', 'eng');
      formData.append('isOverlayRequired', 'false');
      formData.append('detectOrientation', 'true');
      formData.append('scale', 'true');
      formData.append('isTable', 'true');
      formData.append('OCREngine', '2');

      const response = await axios.post(
        'https://api.ocr.space/parse/image',
        formData,
        { 
          headers: { 
            'Content-Type': 'multipart/form-data' 
          },
          timeout: 30000
        }
      );

      if (response.data.IsErroredOnProcessing) {
        throw new Error(response.data.ErrorMessage || 'OCR processing failed');
      }

      const parsedText = response.data.ParsedResults?.[0]?.ParsedText || '';
      
      if (!parsedText) {
        throw new Error('No text found in image');
      }

      return parsedText;
    } catch (error: any) {
      console.error('OCR Error:', error);
      if (error.code === 'ECONNABORTED') {
        throw new Error('OCR request timed out. Please try again.');
      }
      throw new Error(error.message || 'Failed to extract text from image');
    } finally {
      setIsProcessingOCR(false);
    }
  }

  // Enhanced AI analysis using OpenAI SDK
  async function analyzeWithDeepSeek(text: string): Promise<ExtractedBillData> {
    try {
      setIsProcessingAI(true);
      setExtractedData(null);

      const chunks = splitTextIntoChunks(text, 1000);
      let finalOutput = "";
      let confidence = 'low';

      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];
        
        const completion = await openai.chat.completions.create({
          model: 'openai/gpt-4o',
          messages: [
            {
              role: 'system',
              content: 'You are an expert invoice analyzer. Extract ONLY Vendor/Company Name, Date, and Total amount from bill/receipt text. Be precise and accurate.',
            },
            {
              role: 'user',
              content: `OCR Text (part ${i + 1} of ${chunks.length}):\n${chunk}\n\nReturn structured output like:\nVendor/Company Name: [exact business name]\nDate: [in MM/DD/YYYY format if possible]\nTotal: [final amount with currency symbol]\nConfidence: high/medium/low\nReasoning: [brief explanation]\n\nOnly these fields should be displayed.`,
            },
          ],
          max_tokens: 1000,
          temperature: 0.1,
        });

        const output = completion.choices?.[0]?.message?.content || '';
        finalOutput += output + '\n';
      }

      // Extract structured data using regex patterns
      const vendorMatch = finalOutput.match(/Vendor\/Company Name:\s*(.*)/i);
      const dateMatch = finalOutput.match(/Date:\s*(.*)/i);
      const totalMatch = finalOutput.match(/Total:\s*(.*)/i);
      const confidenceMatch = finalOutput.match(/Confidence:\s*(high|medium|low)/i);
      const reasoningMatch = finalOutput.match(/Reasoning:\s*(.*)/i);

      const vendor = vendorMatch ? vendorMatch[1].trim() : 'Not found';
      const date = dateMatch ? dateMatch[1].trim() : 'Not found';
      const totalAmount = totalMatch ? totalMatch[1].trim() : 'Not found';
      confidence = confidenceMatch ? confidenceMatch[1].toLowerCase() : 'low';
      const reasoning = reasoningMatch ? reasoningMatch[1].trim() : 'AI analysis completed';

      if (vendor === 'Not found' && date === 'Not found' && totalAmount === 'Not found') {
        confidence = 'low';
      } else if ((vendor !== 'Not found' && date !== 'Not found') || totalAmount !== 'Not found') {
        confidence = confidence === 'low' ? 'medium' : confidence;
      }

      return {
        vendor,
        date,
        totalAmount,
        confidence,
        reasoning
      };

    } catch (error: any) {
      console.error('DeepSeek AI Error:', error);
      
      const fallbackData = basicExtraction(text);
      return {
        ...fallbackData,
        confidence: 'low',
        reasoning: `AI extraction failed (${error.message}), used fallback method`
      };
    } finally {
      setIsProcessingAI(false);
    }
  }

  // Text chunking function
  function splitTextIntoChunks(text: string, maxLength = 1000): string[] {
    const lines = text.split(/\r?\n/);
    const chunks: string[] = [];
    let currentChunk = '';

    for (let line of lines) {
      if ((currentChunk + '\n' + line).length > maxLength) {
        if (currentChunk) chunks.push(currentChunk);
        currentChunk = line;
      } else {
        currentChunk += currentChunk ? '\n' + line : line;
      }
    }
    if (currentChunk) chunks.push(currentChunk);
    return chunks.length ? chunks : [text];
  }

  // Fallback basic extraction method
  const basicExtraction = (text: string): Omit<ExtractedBillData, 'confidence' | 'reasoning'> => {
    const lines = text.split('\n').filter(line => line.trim());
    
    const amountPattern = /(?:total|amount|sum)[:\s]*\$?([0-9]+\.?[0-9]*)/i;
    const datePattern = /(\d{1,2}\/\d{1,2}\/\d{2,4})|(\d{1,2}-\d{1,2}-\d{2,4})/;
    
    let vendor = lines.length > 0 ? lines[0].trim() : 'Not found';
    let date = 'Not found';
    let totalAmount = 'Not found';

    const dateMatch = text.match(datePattern);
    if (dateMatch) {
      date = dateMatch[0];
    }

    const amountMatch = text.match(amountPattern);
    if (amountMatch) {
      totalAmount = `$${amountMatch[1]}`;
    }

    return { vendor, date, totalAmount };
  };

  // Save extracted data to Firebase
  const saveBillData = async () => {
    if (!extractedData || !auth.currentUser) return;

    try {
      const invoiceData: Partial<InvoiceData> = {
        userId: auth.currentUser.uid,
        vendor: extractedData.vendor,
        amount: extractedData.totalAmount,
        date: extractedData.date,
        timestamp: Date.now(),
        imageUrl: selectedImage || undefined,
        rawText: rawText,
        confidence: extractedData.confidence,
        aiReasoning: extractedData.reasoning
      };

      await addDoc(collection(db, 'invoices'), invoiceData);
      Alert.alert('✅ Success', 'Bill data saved successfully!');
      
      loadInvoices(auth.currentUser.uid);
      
      setSelectedImage(null);
      setExtractedData(null);
      setRawText('');
      
    } catch (error: any) {
      Alert.alert('❌ Error', 'Failed to save bill data: ' + error.message);
    }
  };

  const processImageWithAI = async (imageUri: string) => {
    try {
      const extractedText = await extractTextFromImage(imageUri);
      setRawText(extractedText);
      
      if (!extractedText.trim()) {
        Alert.alert('❌ No Text Found', 'Could not extract any text from the image. Try a clearer photo.');
        return;
      }

      const billData = await analyzeWithDeepSeek(extractedText);
      setExtractedData(billData);
      
      const confidenceEmoji = billData.confidence === 'high' ? '🎯' : 
                             billData.confidence === 'medium' ? '✅' : '⚠️';
      
      Alert.alert(
        `${confidenceEmoji} Extraction Complete`,
        `AI extracted bill data with ${billData.confidence} confidence.\n\n` +
        `Vendor: ${billData.vendor}\n` +
        `Date: ${billData.date}\n` +
        `Amount: ${billData.totalAmount}`,
        [
          { text: 'Review & Edit', style: 'default' },
          { text: 'Save Now', onPress: () => saveBillData(), style: 'default' }
        ]
      );
      
    } catch (error: any) {
      Alert.alert('❌ Processing Error', error.message || 'Failed to process the image');
      setExtractedData(null);
    }
  };

  const pickImageAndExtract = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (!permissionResult.granted) {
        Alert.alert('Permission Required', 'Camera roll permissions are required!');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.7,
      });

      if (!result.canceled && result.assets[0]) {
        const imageUri = result.assets[0].uri;
        setSelectedImage(imageUri);
        await processImageWithAI(imageUri);
      }
    } catch (error: any) {
      Alert.alert('Error', error.message);
    }
  };

  const takePhotoAndExtract = async () => {
    try {
      const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
      
      if (!permissionResult.granted) {
        Alert.alert('Permission Required', 'Camera permissions are required!');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        quality: 0.7,
      });

      if (!result.canceled && result.assets[0]) {
        const imageUri = result.assets[0].uri;
        setSelectedImage(imageUri);
        await processImageWithAI(imageUri);
      }
    } catch (error: any) {
      Alert.alert('Error', error.message);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      router.replace('/login');
    } catch (error: any) {
      Alert.alert('Logout Error', error.message);
    }
  };

  const renderInvoice = ({ item }: { item: InvoiceData }) => (
    <View style={styles.invoiceCard}>
      <TouchableOpacity 
        style={styles.invoiceContent}
        onPress={() => router.push({ pathname: '/process', params: { invoiceId: item.id } })}
      >
        <View style={styles.invoiceHeader}>
          <Text style={styles.vendor} numberOfLines={1}>{item.vendor || 'Unknown Vendor'}</Text>
          <Text style={styles.amount}>{item.amount || 'N/A'}</Text>
        </View>
        <Text style={styles.date}>{item.date || 'No date'}</Text>
        {item.confidence && (
          <View style={styles.confidenceContainer}>
            <Text style={[
              styles.confidence,
              item.confidence === 'high' && styles.highConfidence,
              item.confidence === 'medium' && styles.mediumConfidence,
              item.confidence === 'low' && styles.lowConfidence
            ]}>
              {item.confidence} confidence
            </Text>
          </View>
        )}
      </TouchableOpacity>
      
      <TouchableOpacity 
        style={styles.deleteButton}
        onPress={() => deleteInvoice(item.id!, item.vendor || 'Unknown')}
        disabled={isDeleting === item.id}
      >
        {isDeleting === item.id ? (
          <ActivityIndicator size="small" color="#f44336" />
        ) : (
          <FontAwesome5 name="trash" size={16} color="#f44336" />
        )}
      </TouchableOpacity>
    </View>
  );

  const isProcessing = isProcessingOCR || isProcessingAI;

  return (
    <ScrollView style={styles.container}>
      {/* Updated Header with Snap2Bill branding */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.titleContainer}>
            <FontAwesome5 name="camera-retro" size={24} color="#FF7B7B" style={styles.titleIcon} />
            <Text style={styles.title}>Snap2Bill</Text>
          </View>
          <Text style={styles.subtitle}>📸 AI-Powered Bill Scanner • {userEmail}</Text>
        </View>
        <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
          <FontAwesome5 name="sign-out-alt" size={20} color="#FF7B7B" />
        </TouchableOpacity>
      </View>

      {/* Total Amount Summary with Export */}
      <View style={styles.summarySection}>
        <View style={styles.summaryCard}>
          <View style={styles.summaryHeader}>
            <FontAwesome5 name="chart-line" size={20} color="#4CAF50" />
            <Text style={styles.summaryTitle}>Total Expenses</Text>
          </View>
          <Text style={styles.totalAmountText}>${totalAmount.toFixed(2)}</Text>
          <Text style={styles.summarySubtext}>From {invoices.length} bills</Text>
          
          {/* Export Button */}
          {invoices.length > 0 && (
            <TouchableOpacity 
              style={[styles.exportButton, isExporting && styles.disabledButton]}
              onPress={exportToExcel}
              disabled={isExporting}
            >
              {isExporting ? (
                <ActivityIndicator size="small" color="white" />
              ) : (
                <FontAwesome5 name="download" size={16} color="white" />
              )}
              <Text style={styles.exportButtonText}>
                {isExporting ? 'Exporting...' : '📊 Export as Excel'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* AI OCR Section - Removed subtitle */}
      <View style={styles.ocrSection}>
        <View style={styles.sectionHeader}>
          <FontAwesome5 name="magic" size={18} color="#4CAF50" />
          <Text style={styles.sectionTitle}>Smart Bill Extraction</Text>
        </View>
        
        <View style={styles.buttonRow}>
          <TouchableOpacity 
            style={[styles.ocrButton, isProcessing && styles.disabledButton]}
            onPress={pickImageAndExtract}
            disabled={isProcessing}
          >
            <FontAwesome5 name="image" size={16} color="white" />
            <Text style={styles.ocrButtonText}>📱 Pick Image</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.ocrButton, isProcessing && styles.disabledButton]}
            onPress={takePhotoAndExtract}
            disabled={isProcessing}
          >
            <FontAwesome5 name="camera" size={16} color="white" />
            <Text style={styles.ocrButtonText}>📸 Snap Bill</Text>
          </TouchableOpacity>
        </View>

        {(isProcessingOCR || isProcessingAI) && (
          <View style={styles.processingContainer}>
            <ActivityIndicator size="large" color="#FF7B7B" />
            <Text style={styles.processingText}>
              {isProcessingOCR ? '🔍 Scanning text...' : '🧠 AI analyzing data...'}
            </Text>
            {isProcessingAI && (
              <Text style={styles.processingSubtext}>
                AI is processing...
              </Text>
            )}
          </View>
        )}

        {selectedImage && (
          <View style={styles.imageContainer}>
            <Image source={{ uri: selectedImage }} style={styles.previewImage} />
          </View>
        )}

        {extractedData && (
          <View style={styles.extractedContainer}>
            <View style={styles.extractedHeader}>
              <Text style={styles.extractedTitle}>🎯 AI-Extracted Data</Text>
              <View style={[
                styles.confidenceBadge,
                extractedData.confidence === 'high' && styles.highConfidenceBadge,
                extractedData.confidence === 'medium' && styles.mediumConfidenceBadge,
                extractedData.confidence === 'low' && styles.lowConfidenceBadge
              ]}>
                <Text style={styles.confidenceBadgeText}>
                  {extractedData.confidence.toUpperCase()}
                </Text>
              </View>
            </View>
            
            <View style={styles.dataRow}>
              <FontAwesome5 name="store" size={16} color="#666" />
              <Text style={styles.dataLabel}>Vendor:</Text>
              <Text style={styles.dataValue}>{extractedData.vendor}</Text>
            </View>
            
            <View style={styles.dataRow}>
              <FontAwesome5 name="calendar" size={16} color="#666" />
              <Text style={styles.dataLabel}>Date:</Text>
              <Text style={styles.dataValue}>{extractedData.date}</Text>
            </View>
            
            <View style={styles.dataRow}>
              <FontAwesome5 name="dollar-sign" size={16} color="#666" />
              <Text style={styles.dataLabel}>Total:</Text>
              <Text style={[styles.dataValue, styles.totalAmountValue]}>{extractedData.totalAmount}</Text>
            </View>

            <View style={styles.actionButtons}>
              <TouchableOpacity 
                style={styles.saveButton}
                onPress={saveBillData}
              >
                <FontAwesome5 name="save" size={14} color="white" />
                <Text style={styles.saveButtonText}>💾 Save Bill</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.reasoningButton}
                onPress={() => setShowReasoning(!showReasoning)}
              >
                <FontAwesome5 name="brain" size={14} color="#4CAF50" />
                <Text style={styles.reasoningButtonText}>
                  {showReasoning ? 'Hide' : 'Show'} AI Logic
                </Text>
              </TouchableOpacity>
            </View>

            {showReasoning && extractedData.reasoning && (
              <View style={styles.reasoningContainer}>
                <Text style={styles.reasoningTitle}>🧠 AI Reasoning:</Text>
                <Text style={styles.reasoningText}>{extractedData.reasoning}</Text>
              </View>
            )}

            <TouchableOpacity 
              style={styles.rawTextToggle}
              onPress={() => setShowRawText(!showRawText)}
            >
              <FontAwesome5 name="file-alt" size={12} color="#999" />
              <Text style={styles.rawTextToggleText}>
                {showRawText ? 'Hide' : 'Show'} Raw OCR Text
              </Text>
            </TouchableOpacity>

            {showRawText && rawText && (
              <View style={styles.rawTextContainer}>
                <Text style={styles.rawTextTitle}>Raw OCR Output:</Text>
                <Text style={styles.rawText}>{rawText}</Text>
              </View>
            )}
          </View>
        )}
      </View>

      {/* Invoices List */}
      <View style={styles.invoicesSection}>
        <View style={styles.invoicesHeader}>
          <Text style={styles.sectionTitle}>Recent Bills</Text>
          {invoices.length > 0 && (
            <Text style={styles.billCount}>{invoices.length} bills</Text>
          )}
        </View>
        
        {invoices.length > 0 ? (
          <FlatList
            data={invoices}
            renderItem={renderInvoice}
            keyExtractor={item => item.id!}
            scrollEnabled={false}
            showsVerticalScrollIndicator={false}
          />
        ) : (
          <View style={styles.emptyState}>
            <FontAwesome5 name="receipt" size={40} color="#ccc" />
            <Text style={styles.emptyText}>📸 No bills yet</Text>
            <Text style={styles.emptySubtext}>Snap your first bill to get started!</Text>
          </View>
        )}
      </View>

      <TouchableOpacity 
        style={styles.addButton}
        onPress={takePhotoAndExtract}
      >
        <FontAwesome5 name="camera" size={24} color="white" />
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 60,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  headerLeft: {
    flex: 1,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  titleIcon: {
    marginRight: 8,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#FF7B7B',
  },
  subtitle: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  logoutButton: {
    padding: 10,
  },
  summarySection: {
    padding: 15,
  },
  summaryCard: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    alignItems: 'center',
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginLeft: 10,
  },
  totalAmountText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#4CAF50',
    marginVertical: 10,
  },
  summarySubtext: {
    fontSize: 14,
    color: '#666',
    marginBottom: 15,
  },
  exportButton: {
    backgroundColor: '#4CAF50',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 2,
  },
  exportButtonText: {
    color: 'white',
    marginLeft: 8,
    fontWeight: '600',
    fontSize: 14,
  },
  ocrSection: {
    backgroundColor: 'white',
    padding: 15,
    marginHorizontal: 15,
    marginBottom: 15,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginLeft: 8,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 15,
  },
  ocrButton: {
    backgroundColor: '#FF7B7B',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
    minWidth: 130,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 2,
  },
  disabledButton: {
    backgroundColor: '#ccc',
    opacity: 0.7,
  },
  ocrButtonText: {
    color: 'white',
    marginLeft: 8,
    fontWeight: '600',
  },
  processingContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  processingText: {
    marginTop: 10,
    color: '#666',
    fontSize: 16,
    fontWeight: '600',
  },
  processingSubtext: {
    marginTop: 5,
    color: '#4CAF50',
    fontSize: 14,
    fontStyle: 'italic',
  },
  imageContainer: {
    marginBottom: 15,
  },
  previewImage: {
    width: '100%',
    height: 200,
    borderRadius: 8,
    resizeMode: 'contain',
  },
  extractedContainer: {
    backgroundColor: '#f8f9fa',
    padding: 15,
    borderRadius: 8,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  extractedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  extractedTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  confidenceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  highConfidenceBadge: {
    backgroundColor: '#4CAF50',
  },
  mediumConfidenceBadge: {
    backgroundColor: '#FF9800',
  },
  lowConfidenceBadge: {
    backgroundColor: '#f44336',
  },
  confidenceBadgeText: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
  },
  dataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    paddingHorizontal: 5,
  },
  dataLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginLeft: 10,
    width: 60,
  },
  dataValue: {
    fontSize: 14,
    color: '#333',
    flex: 1,
    marginLeft: 10,
  },
  totalAmountValue: {
    fontWeight: 'bold',
    fontSize: 16,
    color: '#FF7B7B',
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 15,
    marginBottom: 10,
  },
  saveButton: {
    backgroundColor: '#4CAF50',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 6,
    flex: 0.45,
    justifyContent: 'center',
  },
  saveButtonText: {
    color: 'white',
    marginLeft: 6,
    fontWeight: '600',
    fontSize: 14,
  },
  reasoningButton: {
    backgroundColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#4CAF50',
    flex: 0.45,
    justifyContent: 'center',
  },
  reasoningButtonText: {
    color: '#4CAF50',
    marginLeft: 6,
    fontSize: 14,
    fontWeight: '600',
  },
  reasoningContainer: {
    marginTop: 15,
    padding: 12,
    backgroundColor: '#e8f5e8',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  reasoningTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    color: '#2e7d32',
  },
  reasoningText: {
    fontSize: 13,
    color: '#2e7d32',
    lineHeight: 18,
    fontStyle: 'italic',
  },
  rawTextToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    marginTop: 10,
  },
  rawTextToggleText: {
    color: '#999',
    marginLeft: 6,
    fontSize: 12,
  },
  rawTextContainer: {
    marginTop: 10,
    padding: 10,
    backgroundColor: '#f5f5f5',
    borderRadius: 6,
  },
  rawTextTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
    color: '#666',
  },
  rawText: {
    fontSize: 11,
    color: '#666',
    lineHeight: 16,
    fontFamily: 'monospace',
  },
  invoicesSection: {
    backgroundColor: 'white',
    marginHorizontal: 15,
    padding: 15,
    borderRadius: 12,
    marginBottom: 80,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  invoicesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  billCount: {
    fontSize: 14,
    color: '#4CAF50',
    fontWeight: '600',
  },
  invoiceCard: {
    flexDirection: 'row',
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#eee',
    overflow: 'hidden',
  },
  invoiceContent: {
    flex: 1,
    padding: 15,
  },
  invoiceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  vendor: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    flex: 1,
    marginRight: 10,
  },
  amount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FF7B7B',
  },
  date: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
  confidenceContainer: {
    alignItems: 'flex-start',
  },
  confidence: {
    fontSize: 11,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    overflow: 'hidden',
  },
  highConfidence: {
    backgroundColor: '#4CAF50',
    color: 'white',
  },
  mediumConfidence: {
    backgroundColor: '#FF9800',
    color: 'white',
  },
  lowConfidence: {
    backgroundColor: '#f44336',
    color: 'white',
  },
  deleteButton: {
    width: 50,
    backgroundColor: '#ffebee',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyState: {
    alignItems: 'center',
    padding: 30,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
    marginTop: 10,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 5,
    textAlign: 'center',
  },
  addButton: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    backgroundColor: '#FF7B7B',
    width: 65,
    height: 65,
    borderRadius: 32.5,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#FF7B7B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
});
