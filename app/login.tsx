// screens/LoginScreen.tsx
import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  User,
} from 'firebase/auth';
import { auth } from '../firebaseConfig';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);   // button spinner
  const [checking, setChecking] = useState(true);  // session-check spinner

  /* ───────────── Check for persisted Firebase session ───────────── */
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user: User | null) => {
      if (user) {
        router.replace('./dashboard');               // user already signed in
      } else {
        setChecking(false);                          // show login form
      }
    });
    return unsub;
  }, []);

  /* ───────────── Handle manual login ───────────── */
  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Missing Fields', 'Please enter both email and password');
      return;
    }

    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      await AsyncStorage.setItem('userUID', cred.user.uid); // optional
      router.replace('./dashboard');
    } catch (err: any) {
      Alert.alert('Login Failed', err.message);
    } finally {
      setLoading(false);
    }
  };

  /* ───────────── Initial loading spinner ───────────── */
  if (checking) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#FF7B7B" />
      </View>
    );
  }

  /* ───────────── Login UI ───────────── */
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
            <Text style={styles.heading}>Sign in</Text>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Email</Text>
              <TextInput
                placeholder="demo@email.com"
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
                placeholder="enter your password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholderTextColor="#B0B0B0"
                style={styles.input}
              />
            </View>

            {/* Remember Me & Forgot Password */}
            <View style={styles.optionsRow}>
              <TouchableOpacity 
                style={styles.checkboxContainer}
                onPress={() => setRememberMe(!rememberMe)}
              >
                <View style={[styles.checkbox, rememberMe && styles.checkboxChecked]}>
                  {rememberMe && <FontAwesome5 name="check" size={12} color="#FF7B7B" />}
                </View>
                <Text style={styles.checkboxLabel}>Remember Me</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={() => router.push('./forgot-password')}>
                <Text style={styles.forgotPassword}>Forgot Password?</Text>
              </TouchableOpacity>
            </View>

            {/* Login button */}
            <TouchableOpacity
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.82}
              style={[styles.button, loading && styles.buttonDisabled]}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Login</Text>
              )}
            </TouchableOpacity>

            {/* Sign up link */}
            <TouchableOpacity 
              style={styles.signupContainer}
              onPress={() => router.push('./signup')}
            >
              <Text style={styles.signupText}>
                Dont have an Account? <Text style={styles.signupLink}>Sign up</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </LinearGradient>
  );
}

/* ─────────────────────────── Updated Styles - Inline Layout ─────────────────────────── */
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
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
    marginTop: 40,
  },
  /* App Header - Icon and Title in Same Row */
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
    marginRight: 12, // Space between icon and title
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
  heading: {
    fontSize: 28,
    fontWeight: '700',
    color: '#333333',
    marginBottom: 24,
    alignSelf: 'center',
    textAlign: 'center',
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
  optionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    marginBottom: 24,
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 18,
    height: 18,
    borderWidth: 1,
    borderColor: '#FF7B7B',
    borderRadius: 3,
    marginRight: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#FFE5E5',
  },
  checkboxLabel: {
    fontSize: 14,
    color: '#666666',
  },
  forgotPassword: {
    fontSize: 14,
    color: '#FF7B7B',
    fontWeight: '500',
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
    opacity: 0.6 
  },
  buttonText: { 
    color: '#fff', 
    fontWeight: '600', 
    fontSize: 18,
  },
  signupContainer: {
    alignSelf: 'center',
  },
  signupText: {
    fontSize: 14,
    color: '#666666',
    textAlign: 'center',
  },
  signupLink: {
    color: '#FF7B7B',
    fontWeight: '600',
  },
});
