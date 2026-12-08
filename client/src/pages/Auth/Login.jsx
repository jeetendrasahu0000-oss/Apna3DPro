import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';

import { api, saveAuthSession } from '../../api/client.js';

import logo from '../../../public/logo.png';
import styles from './Login.module.css';

export default function Login() {
  const navigate = useNavigate();

  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [resendTimer, setResendTimer] = useState(0);

  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const clearTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const startResendTimer = () => {
    clearTimer();
    setResendTimer(60);

    timerRef.current = setInterval(() => {
      setResendTimer((current) => {
        if (current <= 1) {
          clearInterval(timerRef.current);
          timerRef.current = null;
          return 0;
        }
        return current - 1;
      });
    }, 1000);
  };

  const sendPhoneOTP = async () => {
    setError('');
    setMessage('');

    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }

    setLoading(true);

    try {
      const result = await api('/auth/send-otp', {
        method: 'POST',
        body: { phone, purpose: 'customer_login' },
      });

      setOtpSent(true);
      setMessage(result.message || 'OTP sent to your mobile number.');
      startResendTimer();
    } catch (err) {
      setError(err.message || 'Could not send the OTP. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const verifyPhoneOTP = async (event) => {
    event.preventDefault();

    setError('');
    setMessage('');

    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit OTP.');
      return;
    }

    setLoading(true);

    try {
      const result = await api('/auth/verify-otp', {
        method: 'POST',
        body: { phone, otp, purpose: 'customer_login' },
      });

      saveAuthSession(result);
      setMessage('Logged in. Taking you to your account.');
      navigate('/account', { replace: true });
    } catch (err) {
      setError(err.message || 'The OTP did not match. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async (credentialResponse) => {
    setError('');
    setMessage('');

    const credential = credentialResponse?.credential;

    if (!credential) {
      setError('Google did not return a sign-in token. Try again.');
      return;
    }

    setLoading(true);

    try {
      const result = await api('/auth/google', {
        method: 'POST',
        body: { credential },
      });

      saveAuthSession(result);
      setMessage('Logged in with Google. Taking you to your account.');
      navigate('/account', { replace: true });
    } catch (err) {
      setError(err.message || 'Google login failed. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const changePhoneNumber = () => {
    clearTimer();
    setOtpSent(false);
    setOtp('');
    setMessage('');
    setError('');
    setResendTimer(0);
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
              Dress better.
              <br />
              Feel better.
            </h2>
            <p>
              Shirts, trousers and everyday essentials, cut for the way you
              actually live.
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
            <h1>Login to your account</h1>
            <p>
              {otpSent
                ? `We sent a code to +91 ${phone}.`
                : 'Enter your mobile number and we will send you an OTP.'}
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

          <form onSubmit={verifyPhoneOTP} noValidate>
            <label className={styles.label} htmlFor="phone">
              Mobile number
            </label>

            <div className={styles.phoneInput}>
              <span className={styles.countryCode}>+91</span>

              <input
                id="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value.replace(/\D/g, '').slice(0, 10));
                  setOtpSent(false);
                  setOtp('');
                  setError('');
                  setMessage('');
                  clearTimer();
                  setResendTimer(0);
                }}
                placeholder="10-digit mobile number"
                required
                disabled={otpSent || loading}
              />
            </div>

            {otpSent && (
              <div className={styles.otpSection}>
                <label className={styles.label} htmlFor="otp">
                  6-digit OTP
                </label>

                <input
                  id="otp"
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
                />

                <div className={styles.resendRow}>
                  <span>Didn't get the code?</span>

                  {resendTimer > 0 ? (
                    <span className={styles.timer}>
                      Resend in {resendTimer}s
                    </span>
                  ) : (
                    <button
                      type="button"
                      className={styles.textButton}
                      onClick={sendPhoneOTP}
                      disabled={loading}
                    >
                      Resend OTP
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  className={styles.textButton}
                  onClick={changePhoneNumber}
                  disabled={loading}
                >
                  Change mobile number
                </button>
              </div>
            )}

            {!otpSent ? (
              <button
                type="button"
                className={styles.primaryButton}
                onClick={sendPhoneOTP}
                disabled={loading}
              >
                {loading ? 'Sending OTP...' : 'Send OTP'}
              </button>
            ) : (
              <button
                type="submit"
                className={styles.primaryButton}
                disabled={loading}
              >
                {loading ? 'Verifying...' : 'Verify and login'}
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
              onSuccess={handleGoogleLogin}
              onError={() => setError('Google login failed. Try again.')}
              useOneTap={false}
              auto_select={false}
              text="continue_with"
              shape="rectangular"
              theme="outline"
              size="large"
              width="100%"
            />
          </div>

          <p className={styles.signup}>
            New here? <Link to="/signup">Create an account</Link>
          </p>
        </div>
      </section>
    </main>
  );
}