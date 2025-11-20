import { router, useLocalSearchParams } from 'expo-router';
import { addDoc, collection, doc, getDoc, updateDoc } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { auth, db } from '../firebaseConfig';
import { InvoiceData } from './types';

// Mock Google Cloud Vision API call (replace with actual implementation)
const detectText = async (imageUri: string): Promise<string> => {
  // In a real implementation, you would:
  // 1. Upload the image to your server
  // 2. Call Google Cloud Vision API from your server
  // 3. Return the extracted text
  
  // For now, we'll simulate this with a timeout
  return new Promise((resolve) => {
    setTimeout(() => {
      // Simulated invoice text
      resolve(`INVOICE
      Vendor: Example Corp
      Date: 09/21/2023
      Amount: $123.45
      
      Thank you for your business!`);
    }, 2000);
  });
};

export default function ProcessScreen() {
  const { imageUri, invoiceId } = useLocalSearchParams();
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [extractedData, setExtractedData] = useState<Partial<InvoiceData>>({
    vendor: '',
    amount: '',
    date: '',
    rawText: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    if (invoiceId) {
      loadInvoice(invoiceId as string);
    } else if (imageUri) {
      processImage();
    } else {
      setError('No image provided');
      setLoading(false);
    }
  }, [imageUri, invoiceId]);

  const loadInvoice = async (id: string) => {
    try {
      const docRef = doc(db, 'invoices', id);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        setExtractedData(docSnap.data() as InvoiceData);
      } else {
        setError('Invoice not found');
      }
    } catch (err) {
      setError('Failed to load invoice');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const processImage = async () => {
    if (!imageUri) return;
    
    try {
      setProcessing(true);
      // Use Google Cloud Vision instead of Tesseract.js
      const text = await detectText(imageUri as string);
      const parsedData = parseInvoiceData(text);
      
      setExtractedData({
        ...parsedData,
        rawText: text,
        imageUri: imageUri as string,
      });
    } catch (err) {
      setError('Failed to process image');
      console.error(err);
    } finally {
      setLoading(false);
      setProcessing(false);
    }
  };

  const parseInvoiceData = (text: string): Partial<InvoiceData> => {
    // Enhanced parsing logic
    const lines = text.split('\n');
    let vendor = '';
    let amount = '';
    let date = '';

    // Common patterns
    const amountPatterns = [
      /(total|amount|balance|due)\s*[\$:]\s*(\d+[.,]\d{2})/i,
      /[\$]?\s*(\d+[.,]\d{2})/,
    ];
    
    const datePatterns = [
      /\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}/,
      /(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2},?\s+\d{4}/i,
    ];

    // Vendor is often in the first few lines
    for (let i = 0; i < Math.min(5, lines.length); i++) {
      const line = lines[i].trim();
      if (line.length > 3 && /[a-zA-Z]/.test(line) && !line.match(/(invoice|receipt|date|total)/i)) {
        vendor = line;
        break;
      }
    }

    // Look for amount
    for (const line of lines) {
      for (const pattern of amountPatterns) {
        const match = line.match(pattern);
        if (match && !amount) {
          amount = match[0];
          break;
        }
      }
      if (amount) break;
    }

    // Look for date
    for (const line of lines) {
      for (const pattern of datePatterns) {
        const match = line.match(pattern);
        if (match && !date) {
          date = match[0];
          break;
        }
      }
      if (date) break;
    }

    return { vendor, amount, date };
  };

  const saveToFirebase = async () => {
    if (!extractedData.vendor || !extractedData.amount) {
      Alert.alert('Error', 'Vendor and amount are required');
      return;
    }

    try {
      setSaving(true);
      const user = auth.currentUser;
      if (!user) {
        Alert.alert('Error', 'You must be logged in to save invoices');
        return;
      }

      const invoiceData: Omit<InvoiceData, 'id'> = {
        vendor: extractedData.vendor,
        amount: extractedData.amount,
        date: extractedData.date || '',
        rawText: extractedData.rawText || '',
        imageUri: extractedData.imageUri || '',
        userId: user.uid,
        timestamp: Date.now(),
      };

      if (invoiceId) {
        // Update existing invoice
        const docRef = doc(db, 'invoices', invoiceId as string);
        await updateDoc(docRef, invoiceData);
        Alert.alert('Success', 'Invoice updated successfully');
      } else {
        // Create new invoice
        await addDoc(collection(db, 'invoices'), invoiceData);
        Alert.alert('Success', 'Invoice saved successfully');
      }
      
      router.back();
    } catch (err: any) {
      Alert.alert('Error', 'Failed to save invoice: ' + err.message);
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const exportToCSV = () => {
    // Simple CSV export implementation
    const csvContent = `Vendor,Amount,Date\n"${extractedData.vendor}","${extractedData.amount}","${extractedData.date}"`;
    
    // In a real app, you would use a library like react-native-share
    Alert.alert('CSV Export', `Would export:\n${csvContent}`);
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#FF7B7B" />
        <Text style={styles.loadingText}>
          {processing ? 'Processing invoice...' : 'Loading...'}
        </Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.button} onPress={() => router.back()}>
          <Text style={styles.buttonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <Image 
        source={{ uri: extractedData.imageUri as string }} 
        style={styles.previewImage} 
        resizeMode="contain"
      />
      
      <View style={styles.resultsContainer}>
        <Text style={styles.heading}>Extracted Information</Text>
        
        <View style={styles.field}>
          <Text style={styles.label}>Vendor:</Text>
          {isEditing ? (
            <TextInput
              style={styles.input}
              value={extractedData.vendor}
              onChangeText={(text) => setExtractedData({...extractedData, vendor: text})}
              placeholder="Enter vendor name"
            />
          ) : (
            <Text style={styles.value}>{extractedData.vendor || 'Not detected'}</Text>
          )}
        </View>
        
        <View style={styles.field}>
          <Text style={styles.label}>Amount:</Text>
          {isEditing ? (
            <TextInput
              style={styles.input}
              value={extractedData.amount}
              onChangeText={(text) => setExtractedData({...extractedData, amount: text})}
              placeholder="Enter amount"
              keyboardType="decimal-pad"
            />
          ) : (
            <Text style={styles.value}>{extractedData.amount || 'Not detected'}</Text>
          )}
        </View>
        
        <View style={styles.field}>
          <Text style={styles.label}>Date:</Text>
          {isEditing ? (
            <TextInput
              style={styles.input}
              value={extractedData.date}
              onChangeText={(text) => setExtractedData({...extractedData, date: text})}
              placeholder="Enter date"
            />
          ) : (
            <Text style={styles.value}>{extractedData.date || 'Not detected'}</Text>
          )}
        </View>

        <TouchableOpacity 
          style={styles.editButton}
          onPress={() => setIsEditing(!isEditing)}
        >
          <Text style={styles.editButtonText}>
            {isEditing ? 'Save Changes' : 'Edit Fields'}
          </Text>
        </TouchableOpacity>

        <View style={styles.actionButtons}>
          <TouchableOpacity 
            style={[styles.button, styles.saveButton]} 
            onPress={saveToFirebase}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text style={styles.buttonText}>
                {invoiceId ? 'Update' : 'Save to Database'}
              </Text>
            )}
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.button, styles.exportButton]} 
            onPress={exportToCSV}
          >
            <Text style={styles.buttonText}>Export as CSV</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  loadingText: {
    marginTop: 20,
    fontSize: 16,
    color: '#666',
  },
  errorText: {
    fontSize: 18,
    color: 'red',
    marginBottom: 20,
    textAlign: 'center',
  },
  previewImage: {
    width: '100%',
    height: 300,
    backgroundColor: '#f0f0f0',
  },
  resultsContainer: {
    padding: 20,
  },
  heading: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
    color: '#333',
  },
  field: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#555',
    marginBottom: 8,
  },
  value: {
    fontSize: 18,
    color: '#333',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    paddingBottom: 10,
  },
  input: {
    fontSize: 18,
    color: '#333',
    borderBottomWidth: 1,
    borderBottomColor: '#FF7B7B',
    paddingBottom: 10,
  },
  editButton: {
    alignSelf: 'flex-end',
    marginBottom: 20,
    padding: 10,
  },
  editButtonText: {
    color: '#FF7B7B',
    fontSize: 16,
    fontWeight: '600',
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  button: {
    flex: 1,
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveButton: {
    backgroundColor: '#FF7B7B',
  },
  exportButton: {
    backgroundColor: '#28a745',
  },
  buttonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 16,
  },
});