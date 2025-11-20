// screens/ForgotPasswordScreen.tsx
import { FontAwesome5 } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useState } from 'react';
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

import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../firebaseConfig';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const handleResetPassword = async () => {
    if (!email) {
      Alert.alert('Error', 'Please enter your email');
      return;
    }

    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email);
      Alert.alert('Success', 'Password reset email sent');
      router.replace('/');
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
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
            <Text style={styles.heading}>Reset Password</Text>

            <Text style={styles.description}>
              Enter your email address and we will send you a link to reset your password.
            </Text>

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

            {/* Button */}
            <TouchableOpacity
              onPress={handleResetPassword}
              disabled={loading}
              activeOpacity={0.82}
              style={[styles.button, loading && styles.buttonDisabled]}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <FontAwesome5 name="paper-plane" size={18} color="#fff" />
                  <Text style={styles.buttonText}>Send Reset Link</Text>
                </>
              )}
            </TouchableOpacity>

            {/* Links - Centered */}
            <View style={styles.linkWrapper}>
              <TouchableOpacity onPress={() => router.replace('./login')}>
                <Text style={styles.link}>
                  Remember your password? <Text style={styles.linkBold}>Login</Text>
                </Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={() => router.push('./signup')}>
                <Text style={styles.altLink}>Need an account? Sign up</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </LinearGradient>
  );
}

/* ---------------------------------------------------- */
/*          StyleSheet - Matching Login Page           */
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
    paddingHorizontal: 24, // Same as login page
    paddingTop: 60, // Same as login page
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    padding: 32, // Same as login page
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
    marginTop: 40, // Same as login page
  },
  /* App Header - Icon and Title in Same Row */
  appHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  logoCircle: {
    width: 80, // Same as login page
    height: 80, // Same as login page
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
    fontSize: 32, // Same as login page
    fontWeight: '800',
    color: '#333333',
  },
  tagline: {
    fontSize: 16, // Same as login page
    color: '#666666',
    textAlign: 'center',
    fontWeight: '500',
    marginBottom: 32, // Same as login page
  },
  form: { 
    width: '100%',
    alignItems: 'flex-start',
  },
  heading: {
    fontSize: 28, // Same as login page
    fontWeight: '700',
    color: '#333333',
    marginBottom: 16,
    alignSelf: 'center',
    textAlign: 'center',
  },
  description: {
    color: '#666666',
    textAlign: 'center',
    marginBottom: 24,
    fontSize: 14, // Matching login page text sizes
    lineHeight: 20,
    alignSelf: 'center',
    width: '100%',
  },
  inputContainer: {
    width: '100%',
    marginBottom: 24, // More space before button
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
    borderColor: '#E5E5E5', // Same as login page
    borderRadius: 8, // Same as login page
    paddingHorizontal: 16, // Same as login page
    paddingVertical: 12, // Same as login page
    backgroundColor: '#FAFAFA',
    color: '#333333',
    fontSize: 16, // Same as login page
  },
  button: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    backgroundColor: '#FF7B7B',
    paddingVertical: 16, // Same as login page
    borderRadius: 25, // Same as login page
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
    fontSize: 18, // Same as login page
    marginLeft: 8,
  },
  linkWrapper: {
    alignItems: 'center',
    alignSelf: 'center', // Centers the wrapper itself
    gap: 12,
    width: '100%', // Take full width for proper centering
  },
  link: {
    color: '#FF7B7B',
    fontSize: 14, // Same as login page
    fontWeight: '500',
    textAlign: 'center',
  },
  linkBold: { 
    fontWeight: '700' 
  },
  altLink: {
    color: '#FF7B7B',
    fontSize: 14, // Same as login page
    fontWeight: '500',
    textAlign: 'center',
  },
});
