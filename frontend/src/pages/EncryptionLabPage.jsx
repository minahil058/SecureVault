import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FlaskConical,
  KeyRound,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import Button from '../components/Button';
import DashboardLayout from '../components/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { extractApiErrorMessage } from '../services/apiClient';
import { decryptLabText, encryptLabText } from '../services/encryptionLabService';

const MAX_PLAINTEXT_BYTES = 64 * 1024;

function EncryptionLabPage() {
  const [plaintext, setPlaintext] = useState('');
  const [format, setFormat] = useState('hex');

  const [ciphertext, setCiphertext] = useState('');
  const [iv, setIv] = useState('');
  const [authTag, setAuthTag] = useState('');
  const [recoveredPlaintext, setRecoveredPlaintext] = useState('');

  const [encrypting, setEncrypting] = useState(false);
  const [decrypting, setDecrypting] = useState(false);
  const [statusMessage, setStatusMessage] = useState({ type: '', text: '' });

  const plaintextByteCount = useMemo(
    () => new TextEncoder().encode(plaintext).length,
    [plaintext]
  );

  const isOverLimit = plaintextByteCount > MAX_PLAINTEXT_BYTES;

  const handleEncrypt = async (event) => {
    event.preventDefault();
    setStatusMessage({ type: '', text: '' });

    if (!plaintext) {
      setStatusMessage({
        type: 'danger',
        text: 'Please enter Original Plaintext before encrypting.',
      });
      return;
    }

    if (isOverLimit) {
      setStatusMessage({
        type: 'danger',
        text: 'Original Plaintext exceeds the 64 KB demonstration limit.',
      });
      return;
    }

    setEncrypting(true);
    setCiphertext('');
    setIv('');
    setAuthTag('');
    setRecoveredPlaintext('');

    try {
      const response = await encryptLabText({
        plaintext,
        outputFormat: format,
      });

      const payload = response?.data;
      setCiphertext(payload?.ciphertext || '');
      setIv(payload?.iv || '');
      setAuthTag(payload?.authTag || '');
      setStatusMessage({
        type: 'success',
        text: `Encrypted ${payload?.plaintextBytes ?? plaintextByteCount} bytes with AES-256-GCM using a fresh 12-byte IV (${format.toUpperCase()} output).`,
      });
    } catch (error) {
      const message = await extractApiErrorMessage(error, 'Encryption request failed.');
      setStatusMessage({ type: 'danger', text: message });
    } finally {
      setEncrypting(false);
    }
  };

  const handleDecrypt = async () => {
    setStatusMessage({ type: '', text: '' });

    if (!ciphertext.trim() || !iv.trim() || !authTag.trim()) {
      setStatusMessage({
        type: 'danger',
        text: 'Ciphertext, IV, and Authentication Tag are all required for decryption.',
      });
      return;
    }

    setDecrypting(true);
    setRecoveredPlaintext('');

    try {
      const response = await decryptLabText({
        ciphertext: ciphertext.trim(),
        iv: iv.trim(),
        authTag: authTag.trim(),
        inputFormat: format,
      });

      const decrypted = response?.data?.plaintext ?? '';
      setRecoveredPlaintext(decrypted);
      setStatusMessage({
        type: 'success',
        text: 'AES-256-GCM authentication tag verified and original plaintext recovered.',
      });
    } catch (error) {
      const message = await extractApiErrorMessage(
        error,
        'Authentication failed: tampered or invalid ciphertext, IV, or auth tag.'
      );
      setStatusMessage({ type: 'danger', text: message });
    } finally {
      setDecrypting(false);
    }
  };

  const handleSimulateTamper = () => {
    if (!ciphertext) return;

    if (format === 'hex') {
      const flipped = ciphertext[0].toLowerCase() === 'a' ? 'b' : 'a';
      setCiphertext(`${flipped}${ciphertext.slice(1)}`);
    } else {
      const firstChar = ciphertext[0];
      const replacement = firstChar === 'A' ? 'B' : 'A';
      setCiphertext(`${replacement}${ciphertext.slice(1)}`);
    }

    setRecoveredPlaintext('');
    setStatusMessage({
      type: 'warning',
      text: 'Modified 1 character in the ciphertext. Click "Decrypt" to observe AES-256-GCM authentication failure.',
    });
  };

  const handleReset = () => {
    setPlaintext('');
    setCiphertext('');
    setIv('');
    setAuthTag('');
    setRecoveredPlaintext('');
    setStatusMessage({ type: '', text: '' });
  };

  return (
    <DashboardLayout>
      <div className="sv-page-stack">
        <div className="sv-page-header">
          <div>
            <h1 className="sv-page-title">Encryption Lab</h1>
            <p className="sv-page-subtitle">
              Live AES-256-GCM authenticated encryption &amp; tamper-detection demonstration.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <Button
              variant={format === 'hex' ? 'primary' : 'outline'}
              size="sm"
              disabled={encrypting || decrypting}
              onClick={() => {
                setFormat('hex');
                handleReset();
              }}
            >
              Hex Output
            </Button>
            <Button
              variant={format === 'base64' ? 'primary' : 'outline'}
              size="sm"
              disabled={encrypting || decrypting}
              onClick={() => {
                setFormat('base64');
                handleReset();
              }}
            >
              Base64 Output
            </Button>
            <Button variant="ghost" size="sm" icon={RotateCcw} onClick={handleReset}>
              Clear
            </Button>
          </div>
        </div>

        <div className="sv-notice sv-notice-info">
          <KeyRound size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
          <span>
            <strong>Server-Side Key Protection:</strong> This lab uses SecureVault&apos;s backend{' '}
            <code className="sv-mono">AES-256-GCM</code> implementation and{' '}
            <code className="sv-mono">FILE_ENCRYPTION_KEY</code>. The encryption key never leaves
            the server and nothing is stored in <code className="sv-mono">localStorage</code>.
          </span>
        </div>

        {statusMessage.text && (
          <div
            className={`sv-notice ${
              statusMessage.type === 'success'
                ? 'sv-notice-success'
                : statusMessage.type === 'warning'
                  ? 'sv-notice-warning'
                  : 'sv-notice-danger'
            }`}
            role={statusMessage.type === 'danger' ? 'alert' : 'status'}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
            ) : (
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        <div className="sv-lab-grid">
          {/* Left Panel: Plaintext Input & Encrypt */}
          <form
            className="sv-card"
            onSubmit={handleEncrypt}
            style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <span className="sv-icon-box" aria-hidden="true">
                  <FlaskConical size={18} />
                </span>
                <div>
                  <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#ffffff' }}>
                    1. Plaintext Input
                  </h2>
                  <p style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                    Generates a fresh 12-byte IV on every encrypt call
                  </p>
                </div>
              </div>
              <StatusBadge
                label={`${plaintextByteCount.toLocaleString()} / 65,536 B`}
                tone={isOverLimit ? 'rose' : 'blue'}
              />
            </div>

            <div className="sv-field">
              <label htmlFor="lab-plaintext" className="sv-label">
                Original Plaintext
              </label>
              <textarea
                id="lab-plaintext"
                value={plaintext}
                onChange={(e) => setPlaintext(e.target.value)}
                placeholder="Type any confidential message to encrypt with AES-256-GCM..."
                className="sv-input sv-textarea"
              />
              {isOverLimit && (
                <span style={{ fontSize: '0.76rem', color: '#fb7185' }}>
                  Input exceeds the 64 KB demonstration limit.
                </span>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginTop: 'auto' }}>
              <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                Cipher: <code className="sv-mono" style={{ color: '#e2e8f0' }}>aes-256-gcm</code>
              </span>
              <Button
                type="submit"
                variant="primary"
                size="md"
                icon={Lock}
                disabled={encrypting || decrypting || !plaintext || isOverLimit}
              >
                {encrypting ? 'Encrypting...' : 'Encrypt'}
              </Button>
            </div>
          </form>

          {/* Right Panel: Ciphertext, IV, Auth Tag & Decrypt */}
          <section className="sv-card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <span className="sv-icon-box" aria-hidden="true">
                  <ShieldCheck size={18} />
                </span>
                <div>
                  <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#ffffff' }}>
                    2. Encrypted Output &amp; Parameters
                  </h2>
                  <p style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                    Edit ciphertext or tag to test tamper rejection
                  </p>
                </div>
              </div>
              <StatusBadge label={format.toUpperCase()} tone="emerald" />
            </div>

            <div className="sv-field">
              <label htmlFor="lab-ciphertext" className="sv-label">
                Ciphertext ({format === 'hex' ? 'Hexadecimal' : 'Base64'})
              </label>
              <textarea
                id="lab-ciphertext"
                value={ciphertext}
                onChange={(e) => setCiphertext(e.target.value)}
                placeholder="Encrypted output will appear here..."
                className="sv-input sv-textarea sv-mono"
                style={{ minHeight: '96px', fontSize: '0.8rem' }}
              />
            </div>

            <div className="sv-lab-pair">
              <div className="sv-field">
                <label htmlFor="lab-iv" className="sv-label">
                  IV (12-byte Hex)
                </label>
                <input
                  id="lab-iv"
                  type="text"
                  value={iv}
                  onChange={(e) => setIv(e.target.value)}
                  placeholder="24 hex characters"
                  className="sv-input sv-mono"
                  style={{ fontSize: '0.78rem' }}
                />
              </div>

              <div className="sv-field">
                <label htmlFor="lab-tag" className="sv-label">
                  Authentication Tag (16-byte Hex)
                </label>
                <input
                  id="lab-tag"
                  type="text"
                  value={authTag}
                  onChange={(e) => setAuthTag(e.target.value)}
                  placeholder="32 hex characters"
                  className="sv-input sv-mono"
                  style={{ fontSize: '0.78rem' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.65rem', marginTop: 'auto' }}>
              <Button
                variant="outline"
                size="sm"
                icon={ShieldAlert}
                disabled={!ciphertext || encrypting || decrypting}
                onClick={handleSimulateTamper}
              >
                Simulate 1-Char Tamper
              </Button>
              <Button
                variant="secondary"
                size="md"
                icon={Unlock}
                disabled={decrypting || encrypting || !ciphertext || !iv || !authTag}
                onClick={handleDecrypt}
              >
                {decrypting ? 'Decrypting...' : 'Decrypt'}
              </Button>
            </div>
          </section>
        </div>

        {/* Bottom Panel: Recovered Plaintext */}
        <section className="sv-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#ffffff' }}>
                3. Recovered Plaintext
              </h2>
              <p style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                Displayed only after AES-256-GCM authentication tag verification succeeds
              </p>
            </div>
            {recoveredPlaintext !== '' && (
              <StatusBadge
                label={
                  plaintext && recoveredPlaintext === plaintext
                    ? 'Verified Exact Match'
                    : 'Decrypted Output'
                }
                tone="emerald"
              />
            )}
          </div>

          <div className="sv-lab-output-box" aria-live="polite">
            {recoveredPlaintext || (
              <span style={{ color: '#64748b', fontSize: '0.85rem' }}>
                No decrypted output yet. Encrypt a message and click &quot;Decrypt&quot; to verify
                round-trip recovery.
              </span>
            )}
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}

export default EncryptionLabPage;
