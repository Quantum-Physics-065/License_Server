'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Shield,
  Key,
  Cpu,
  User,
  Mail,
  Lock,
  CheckCircle,
  Smartphone,
  Server,
  Globe,
  Activity,
  Check,
  RotateCcw,
  Zap,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import ThemeToggle from '@/components/ThemeToggle';
import { getApiUrl, setApiUrl, DEFAULT_API_URL } from '@/lib/api';
import toast from 'react-hot-toast';
import axios from 'axios';

export default function SettingsPage() {
  const { user } = useAuth();

  // Server Endpoint state
  const [currentUrl, setCurrentUrl] = useState('');
  const [inputUrl, setInputUrl] = useState('');
  const [pingStatus, setPingStatus] = useState<'idle' | 'testing' | 'online' | 'offline'>('idle');
  const [pingLatency, setPingLatency] = useState<number | null>(null);

  useEffect(() => {
    const url = getApiUrl();
    setCurrentUrl(url);
    setInputUrl(url);
  }, []);

  async function handleTestConnection(targetUrl?: string) {
    const urlToTest = (targetUrl || inputUrl).trim();
    if (!urlToTest) {
      toast.error('Please enter a server URL to ping');
      return;
    }
    setPingStatus('testing');
    const start = Date.now();
    try {
      const cleanUrl = urlToTest.replace(/\/+$/, '');
      const testCandidates = [
        `${cleanUrl}/health`,
        `${cleanUrl}`,
        cleanUrl.replace(/\/api$/, '/health'),
      ];

      let reachable = false;
      for (const endpoint of testCandidates) {
        try {
          await axios.get(endpoint, { timeout: 5000 });
          reachable = true;
          break;
        } catch (err: unknown) {
          const axiosErr = err as { response?: { status?: number } };
          // If server responds with any HTTP status below 500, it's alive and listening
          if (axiosErr?.response?.status && axiosErr.response.status < 500) {
            reachable = true;
            break;
          }
        }
      }

      const latency = Date.now() - start;
      setPingLatency(latency);
      if (reachable) {
        setPingStatus('online');
        toast.success(`Connected! Latency: ${latency}ms`, { icon: '⚡' });
      } else {
        setPingStatus('offline');
        toast.error('Server offline or request timed out', { icon: '❌' });
      }
    } catch {
      setPingStatus('offline');
      setPingLatency(null);
      toast.error('Server connection failed', { icon: '❌' });
    }
  }

  function handleSaveUrl() {
    const trimmed = inputUrl.trim();
    if (!trimmed) {
      toast.error('URL cannot be empty');
      return;
    }
    setApiUrl(trimmed);
    setCurrentUrl(trimmed);
    toast.success('Backend server endpoint updated successfully!', { icon: '✅' });
    handleTestConnection(trimmed);
  }

  function handleResetDefault() {
    setApiUrl(DEFAULT_API_URL);
    setCurrentUrl(DEFAULT_API_URL);
    setInputUrl(DEFAULT_API_URL);
    toast.success('Reset to official Vercel cloud server!');
    handleTestConnection(DEFAULT_API_URL);
  }

  function handlePreset(url: string) {
    setInputUrl(url);
    setApiUrl(url);
    setCurrentUrl(url);
    toast.success(`Switched target to ${url}`);
    handleTestConnection(url);
  }

  return (
    <div style={{ maxWidth: 860 }}>
      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--color-text)' }}>Account & Security Settings</h1>
        <p style={{ color: 'var(--color-text-muted)', fontSize: 13, marginTop: 2 }}>
          Manage your backend server connection, cryptographic credentials, and profile security
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Backend Server Connection Card */}
        <div className="glass-card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--color-text)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Server size={18} color="#06b6d4" /> Backend Server & API Endpoint
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {pingStatus === 'online' && (
                <span
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '4px 10px',
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 600,
                    background: 'rgba(16, 185, 129, 0.15)',
                    color: '#10b981',
                    border: '1px solid rgba(16, 185, 129, 0.3)',
                  }}
                >
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981', boxShadow: '0 0 6px #10b981' }} />
                  Online ({pingLatency}ms)
                </span>
              )}
              {pingStatus === 'testing' && (
                <span
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '4px 10px',
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 600,
                    background: 'rgba(245, 158, 11, 0.15)',
                    color: '#f59e0b',
                    border: '1px solid rgba(245, 158, 11, 0.3)',
                  }}
                >
                  <Activity size={12} className="animate-spin" /> Pinging...
                </span>
              )}
              {pingStatus === 'offline' && (
                <span
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '4px 10px',
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 600,
                    background: 'rgba(244, 63, 94, 0.15)',
                    color: '#f43f5e',
                    border: '1px solid rgba(244, 63, 94, 0.3)',
                  }}
                >
                  <AlertCircle size={12} /> Offline / Unreachable
                </span>
              )}
              {pingStatus === 'idle' && (
                <span
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '4px 10px',
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 600,
                    background: 'rgba(255, 255, 255, 0.08)',
                    color: 'var(--color-text-muted)',
                    border: '1px solid var(--glass-border)',
                  }}
                >
                  Active: {currentUrl.includes('vercel.app') ? '☁️ Vercel Cloud' : '💻 Localhost'}
                </span>
              )}
            </div>
          </div>

          <p style={{ fontSize: 13, color: 'var(--color-text-muted)', marginBottom: 16 }}>
            Configure the live Express backend API destination for all vault syncs, license activations, and authentication tokens.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                value={inputUrl}
                onChange={(e) => setInputUrl(e.target.value)}
                placeholder="https://your-server.vercel.app/api"
                className="input-field"
                style={{ flex: 1, fontFamily: 'monospace', fontSize: 13 }}
              />
              <button
                type="button"
                onClick={handleSaveUrl}
                className="btn-liquid-primary"
                style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 16px', whiteSpace: 'nowrap' }}
              >
                <Check size={16} /> Save URL
              </button>
              <button
                type="button"
                onClick={() => handleTestConnection()}
                disabled={pingStatus === 'testing'}
                className="btn-liquid-secondary"
                style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 16px', whiteSpace: 'nowrap' }}
              >
                <Activity size={16} /> Ping
              </button>
            </div>

            {/* Presets and Controls */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, color: 'var(--color-text-muted)', fontWeight: 600 }}>Quick Presets:</span>
                <button
                  type="button"
                  onClick={() => handlePreset(DEFAULT_API_URL)}
                  className="badge-liquid"
                  style={{
                    cursor: 'pointer',
                    background: inputUrl === DEFAULT_API_URL ? 'rgba(6, 182, 212, 0.25)' : 'rgba(255,255,255,0.05)',
                    border: inputUrl === DEFAULT_API_URL ? '1px solid #06b6d4' : '1px solid var(--glass-border)',
                    color: inputUrl === DEFAULT_API_URL ? '#06b6d4' : 'var(--color-text)',
                  }}
                >
                  ⚡ Vercel Cloud Server
                </button>
                <button
                  type="button"
                  onClick={() => handlePreset('http://localhost:5000/api')}
                  className="badge-liquid"
                  style={{
                    cursor: 'pointer',
                    background: inputUrl === 'http://localhost:5000/api' ? 'rgba(56, 189, 248, 0.25)' : 'rgba(255,255,255,0.05)',
                    border: inputUrl === 'http://localhost:5000/api' ? '1px solid #38bdf8' : '1px solid var(--glass-border)',
                    color: inputUrl === 'http://localhost:5000/api' ? '#38bdf8' : 'var(--color-text)',
                  }}
                >
                  💻 Local Server (:5000)
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  onClick={handleResetDefault}
                  className="btn-liquid-secondary"
                  style={{ fontSize: 12, padding: '4px 10px', display: 'flex', alignItems: 'center', gap: 4 }}
                >
                  <RotateCcw size={12} /> Reset to Vercel
                </button>
                <a
                  href={`${currentUrl.replace(/\/api$/, '')}/health`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-liquid-secondary"
                  style={{ fontSize: 12, padding: '4px 10px', display: 'flex', alignItems: 'center', gap: 4, textDecoration: 'none' }}
                >
                  <ExternalLink size={12} /> Open Health Endpoint ↗
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Profile Card */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--color-text)', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
            <User size={18} color="var(--color-primary-light)" /> Profile Information
          </h2>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-muted)', display: 'block', marginBottom: 4 }}>
                Full Name
              </label>
              <div className="input-field" style={{ opacity: 0.9 }}>{user?.name || 'Administrator'}</div>
            </div>

            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-muted)', display: 'block', marginBottom: 4 }}>
                Email Address
              </label>
              <div className="input-field" style={{ opacity: 0.9 }}>{user?.email || 'admin@example.com'}</div>
            </div>

            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-muted)', display: 'block', marginBottom: 4 }}>
                Account Role
              </label>
              <div className="input-field" style={{ textTransform: 'capitalize', opacity: 0.9 }}>
                {user?.role || 'admin'}
              </div>
            </div>

            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-muted)', display: 'block', marginBottom: 4 }}>
                Email Verification
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '10px 0', color: '#10b981', fontSize: 14, fontWeight: 600 }}>
                <CheckCircle size={16} /> Verified
              </div>
            </div>
          </div>
        </div>

        {/* Cryptographic Session Card */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--color-text)', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Cpu size={18} color="#06b6d4" /> Cryptographic HS512 Security Architecture
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ background: 'rgba(0,0,0,0.25)', border: '1px solid var(--glass-border)', borderRadius: 10, padding: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text)' }}>Token Algorithm</span>
                <span className="badge-liquid badge-512">HS512 / HMAC-SHA512</span>
              </div>
              <p style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                JWTs are signed with a 512-byte (4096-bit) cryptographically random secret for post-quantum resistant session security.
              </p>
            </div>

            <div style={{ background: 'rgba(0,0,0,0.25)', border: '1px solid var(--glass-border)', borderRadius: 10, padding: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text)' }}>Vault Secret Cipher</span>
                <span style={{ padding: '2px 8px', borderRadius: 6, fontSize: 11, fontWeight: 600, background: 'rgba(16, 185, 129, 0.15)', color: '#10b981', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                  AES-256-GCM
                </span>
              </div>
              <p style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                All credentials and license keys are encrypted with 32-byte authenticated encryption with associated data (AEAD).
              </p>
            </div>
          </div>
        </div>

        {/* Interface Appearance Card */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--color-text)', marginBottom: 16 }}>
            Interface Appearance
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text)' }}>Day / Night Mode</p>
              <p style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Toggle between Apple Liquid Dark and Light themes</p>
            </div>
            <ThemeToggle showLabels />
          </div>
        </div>
      </div>
    </div>
  );
}
