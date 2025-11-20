// screens/SignupScreen.tsx
import { FontAwesome5 } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { auth, db } from '../firebaseConfig'; // Changed from firestore to db

/* ────────────────────────────────────────── */
/*              Cloudinary config             */
/* ────────────────────────────────────────── */
const CLOUDINARY_UPLOAD_PRESET = 'profile_avatar';
const CLOUDINARY_CLOUD_NAME = 'dow95fpbj';
const CLOUDINARY_API_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;

const SignupScreen = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [avatarUri, setAvatarUri] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  /* ─────────────── Image picker for avatar ─────────────── */
  const pickAvatar = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'Please allow access to the media library.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaType.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      setAvatarUri(result.assets[0].uri);
    }
  };

  /* ───────────── Upload avatar to Cloudinary ───────────── */
  const uploadAvatarToCloudinary = async (uri: string): Promise<string> => {
    const formData = new FormData();
    
    // Create a blob from the URI
    const response = await fetch(uri);
    const blob = await response.blob();
    
    // Append the file correctly for React Native
    formData.append('file', blob as any);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
    formData.append('folder', 'profile_avatars');

    const uploadResponse = await fetch(CLOUDINARY_API_URL, {
      method: 'POST',
      body: formData,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    if (!uploadResponse.ok) {
      const errorText = await uploadResponse.text();
      throw new Error('Avatar upload failed: ' + errorText);
    }

    const data = await uploadResponse.json();
    return data.secure_url;
  };

  /* ───────────── Handle signup with avatar ───────────── */
  const handleSignup = async () => {
    if (!email || !password || !fullName) {
      Alert.alert('Missing Fields', 'Please fill all fields');
      return;
    }

    setLoading(true);
    try {
      let imageURL = `https://via.placeholder.com/150/FF7B7B/ffffff?text=${fullName.charAt(0).toUpperCase()}`;

      if (avatarUri) {
        setUploading(true);
        imageURL = await uploadAvatarToCloudinary(avatarUri);
        setUploading(false);
      }

      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const uid = userCredential.user.uid;

      await setDoc(doc(db, 'users', uid), {
        uid,
        email,
        fullName,
        imageURL,
        receipts: [],
        bills: [],
        createdAt: new Date().toISOString(),
      });

      Alert.alert('Success', 'Account created successfully!');
      router.replace('/dashboard');
    } catch (error: any) {
      Alert.alert('Signup Failed', error.message || 'Something went wrong');
    } finally {
      setLoading(false);
      setUploading(false);
    }
  };

  return (
    <LinearGradient colors={['#FF9A9A', '#FF7B7B']} style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#FF9A9A" />
      
      {/* Background Pattern */}
      <View style={styles.backgroundPattern}>
        <Text style={[styles.patternText, { top: '10%', left: '15%' }]}>📄</Text>
        <Text style={[styles.patternText, { top: '15%', right: '20%' }]}>💰</Text>
        <Text style={[styles.patternText, { top: '25%', left: '10%' }]}>📊</Text>
        <Text style={[styles.patternText, { bottom: '20%', right: '15%' }]}>🧾</Text>
      </View>

      <View style={styles.inner}>
        <View style={styles.card}>
          {/* App Header - Icon and Title in Same Line */}
          <View style={styles.appHeader}>
            <View style={styles.logoCircle}>
              <FontAwesome5 name="receipt" size={32} color="#ffffff" />
            </View>
            <Text style={styles.appTitle}>Snap2Bill</Text>
          </View>

          {/* Tagline */}
          <Text style={styles.tagline}>Smart Bill & Receipt Scanner</Text>

          {/* Form */}
          <View style={styles.form}>
            {/* Header with Avatar - In Single Line */}
            <View style={styles.headerRow}>
              <Text style={styles.heading}>Create Account</Text>
              <TouchableOpacity onPress={pickAvatar} style={styles.avatarContainer}>
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={styles.avatar} />
                ) : (
                  <View style={styles.avatarPlaceholder}>
                    <FontAwesome5 name="camera" size={14} color="#FF7B7B" />
                  </View>
                )}
                {uploading && (
                  <View style={styles.uploadingOverlay}>
                    <ActivityIndicator color="#FF7B7B" size="small" />
                  </View>
                )}
              </TouchableOpacity>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Full Name</Text>
              <TextInput
                placeholder="Enter your full name"
                value={fullName}
                onChangeText={setFullName}
                autoCapitalize="words"
                placeholderTextColor="#B0B0B0"
                style={styles.input}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Email</Text>
              <TextInput
                placeholder="Enter your email"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholderTextColor="#B0B0B0"
                style={styles.input}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Password</Text>
              <TextInput
                placeholder="Create a password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholderTextColor="#B0B0B0"
                style={styles.input}
              />
            </View>

            {/* Sign-up button */}
            <TouchableOpacity
              onPress={handleSignup}
              disabled={loading || uploading}
              activeOpacity={0.82}
              style={[styles.button, (loading || uploading) && styles.buttonDisabled]}
            >
              {loading || uploading ? (
                <View style={styles.buttonContent}>
                  <ActivityIndicator color="#fff" size="small" />
                  <Text style={styles.buttonText}>
                    {uploading ? 'Uploading...' : 'Creating...'}
                  </Text>
                </View>
              ) : (
                <Text style={styles.buttonText}>Create Account</Text>
              )}
            </TouchableOpacity>

            {/* Link to login */}
            <TouchableOpacity 
              style={styles.loginContainer}
              onPress={() => router.push('/login')}
            >
              <Text style={styles.loginText}>
                Already have an account? <Text style={styles.loginLink}>Sign In</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </LinearGradient>
  );
};

export default SignupScreen;

/* ---------------------------------------------------- */
/*      StyleSheet - Same Container Size as Login      */
/* ---------------------------------------------------- */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
  },
  backgroundPattern: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.1,
  },
  patternText: {
    position: 'absolute',
    fontSize: 24,
  },
  inner: { 
    flex: 1, 
    justifyContent: 'center', 
    paddingHorizontal: 24,
    paddingTop: 60,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 30,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
    marginTop: 40,
  },
  appHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  logoCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FF7B7B',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    shadowColor: '#FF7B7B',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  appTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: '#333333',
  },
  tagline: {
    fontSize: 16,
    color: '#666666',
    textAlign: 'center',
    fontWeight: '500',
    marginBottom: 32,
  },
  form: {
    width: '100%',
    alignItems: 'flex-start',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    marginBottom: 24,
  },
  heading: {
    fontSize: 28,
    fontWeight: '700',
    color: '#333333',
    flex: 1,
  },
  avatarContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    overflow: 'hidden',
    backgroundColor: '#F3F4F6',
    borderWidth: 2,
    borderColor: '#FF7B7B',
    position: 'relative',
    marginLeft: 16,
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  avatarPlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFE5E5',
  },
  uploadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  inputContainer: {
    width: '100%',
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333333',
    marginBottom: 8,
  },
  input: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FAFAFA',
    color: '#333333',
    fontSize: 16,
  },
  button: {
    width: '100%',
    backgroundColor: '#FF7B7B',
    paddingVertical: 16,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#FF7B7B',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
    marginBottom: 24,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 18,
    marginLeft: 8,
  },
  loginContainer: {
    alignSelf: 'center',
  },
  loginText: {
    fontSize: 14,
    color: '#666666',
    textAlign: 'center',
  },
  loginLink: {
    color: '#FF7B7B',
    fontWeight: '600',
  },
});