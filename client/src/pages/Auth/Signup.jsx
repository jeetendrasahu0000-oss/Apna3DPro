import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';

import { api, saveAuthSession } from '../../api/client';

import logo from '../../../public/logo.png';
import styles from './Signup.module.css';

export default function Signup() {
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');

  const [otpSent, setOtpSent] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (resendTimer <= 0) return;

    const timer = setTimeout(() => {
      setResendTimer((current) => current - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [resendTimer]);

  const sendOTP = async () => {
    setError('');
    setMessage('');

    if (!name.trim()) {
      setError('Enter your full name.');
      return;
    }

    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }

    if (resendTimer > 0 && otpSent) return;

    setLoading(true);

    try {
      const result = await api('/auth/send-otp', {
        method: 'POST',
        body: { name: name.trim(), phone, purpose: 'signup' },
      });

      setOtpSent(true);
      setOtp('');
      setResendTimer(result.resendAfter || 60);
      setMessage(result.message || 'OTP sent to your mobile number.');
    } catch (err) {
      setError(err.message || 'Could not send the OTP. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const verifyOTP = async (event) => {
    event.preventDefault();

    setError('');
    setMessage('');

    if (!name.trim()) {
      setError('Enter your full name.');
      return;
    }

    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }

    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit OTP.');
      return;
    }

    setLoading(true);

    try {
      const result = await api('/auth/verify-otp', {
        method: 'POST',
        body: { name: name.trim(), phone, otp, purpose: 'signup' },
      });

      if (!result?.token) {
        throw new Error(
          result?.message ||
            'Signup worked but no login token came back. Check the OTP verification on the backend.'
        );
      }

      saveAuthSession(result);
      navigate('/account', { replace: true });
    } catch (err) {
      setError(err.message || 'The OTP did not match. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignup = async (credentialResponse) => {
    setError('');
    setMessage('');

    if (!credentialResponse?.credential) {
      setError('Google did not return a sign-in token. Try again.');
      return;
    }

    setLoading(true);

    try {
      const result = await api('/auth/google', {
        method: 'POST',
        body: { credential: credentialResponse.credential },
      });

      if (!result?.token) {
        throw new Error(
          result?.message ||
            'Google signup worked but no login token came back.'
        );
      }

      saveAuthSession(result);
      navigate('/account', { replace: true });
    } catch (err) {
      setError(err.message || 'Google signup failed. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const changeNumber = () => {
    setOtpSent(false);
    setOtp('');
    setResendTimer(0);
    setMessage('');
    setError('');
  };

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        {/* BRAND PANEL */}
        <aside className={styles.brandPanel}>
          <div className={styles.rod} aria-hidden="true">
            <span />
            <span />
            <span />
          </div>

          <Link to="/" className={styles.logoLink}>
            <img src={logo} alt="Apna Mens Wear" className={styles.logo} />
          </Link>

          <div className={styles.brandContent}>
            <h2>
              Your style,
              <br />
              your account.
            </h2>
            <p>
              Create an account to save your orders, track delivery and check
              out faster every time.
            </p>
          </div>

          <p className={styles.brandFooter}>Apna Mens Wear</p>
        </aside>

        {/* FORM PANEL */}
        <div className={styles.formPanel}>
          <Link to="/" className={styles.mobileLogoLink}>
            <img src={logo} alt="Apna Mens Wear" />
          </Link>

          <header className={styles.formHeader}>
            <h1>Create your account</h1>
            <p>
              {otpSent
                ? `We sent a code to +91 ${phone}.`
                : 'Add your name and mobile number. We will send an OTP to confirm it.'}
            </p>
          </header>

          {error && (
            <div className={styles.error} role="alert">
              <span className={styles.messageIcon}>!</span>
              {error}
            </div>
          )}

          {message && (
            <div className={styles.success} role="status">
              <span className={styles.messageIcon}>✓</span>
              {message}
            </div>
          )}

          <form onSubmit={verifyOTP} noValidate>
            <label className={styles.label} htmlFor="signup-name">
              Full name
            </label>

            <input
              id="signup-name"
              className={styles.input}
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Your full name"
              maxLength={80}
              autoComplete="name"
              required
              disabled={otpSent || loading}
            />

            <label className={styles.label} htmlFor="signup-phone">
              Mobile number
            </label>

            <div className={styles.phoneInput}>
              <span className={styles.countryCode}>+91</span>

              <input
                id="signup-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value.replace(/\D/g, '').slice(0, 10));
                  setOtpSent(false);
                  setOtp('');
                  setResendTimer(0);
                  setError('');
                  setMessage('');
                }}
                placeholder="10-digit mobile number"
                required
                disabled={otpSent || loading}
              />
            </div>

            {otpSent && (
              <div className={styles.otpSection}>
                <label className={styles.label} htmlFor="signup-otp">
                  6-digit OTP
                </label>

                <input
                  id="signup-otp"
                  className={styles.otpInput}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otp}
                  onChange={(event) =>
                    setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  placeholder="000000"
                  required
                  autoFocus
                  disabled={loading}
                />

                <div className={styles.resendRow}>
                  {resendTimer > 0 ? (
                    <span className={styles.timer}>
                      Resend OTP in {resendTimer}s
                    </span>
                  ) : (
                    <button
                      type="button"
                      className={styles.textButton}
                      onClick={sendOTP}
                      disabled={loading}
                    >
                      Resend OTP
                    </button>
                  )}

                  <button
                    type="button"
                    className={styles.textButton}
                    onClick={changeNumber}
                    disabled={loading}
                  >
                    Change number
                  </button>
                </div>
              </div>
            )}

            {!otpSent ? (
              <button
                type="button"
                className={styles.primaryButton}
                onClick={sendOTP}
                disabled={loading}
              >
                {loading ? 'Sending OTP...' : 'Send OTP'}
              </button>
            ) : (
              <button
                type="submit"
                className={styles.primaryButton}
                disabled={loading || otp.length !== 6}
              >
                {loading ? 'Creating account...' : 'Verify and create account'}
              </button>
            )}
          </form>

          <div className={styles.divider}>
            <span />
            <p>or</p>
            <span />
          </div>

          <div className={styles.googleButton}>
            <GoogleLogin
              onSuccess={handleGoogleSignup}
              onError={() => setError('Google signup failed. Try again.')}
              useOneTap={false}
              text="signup_with"
              theme="outline"
              size="large"
              shape="rectangular"
              width="100%"
            />
          </div>

          <p className={styles.login}>
            Already have an account? <Link to="/login">Login</Link>
          </p>

          <Link to="/" className={styles.backHome}>
            Back to home
          </Link>
        </div>
      </section>
    </main>
  );
}