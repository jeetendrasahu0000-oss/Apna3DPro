import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { CircleAlert, CircleCheck, LoaderCircle } from 'lucide-react';

import { api, saveAuthSession } from '../../api/client.js';

import logo from '../../../public/logo.png';
import styles from './Login.module.css';

const PHONE_PATTERN = /^[6-9]\d{9}$/;
const OTP_LENGTH = 6;
const RESEND_SECONDS = 60;
const GOOGLE_MAX_WIDTH = 400; // Google button ki max width

const digitsOnly = (value, max) => value.replace(/\D/g, '').slice(0, max);

export default function Login() {
  const navigate = useNavigate();

  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'error' | 'success', text }
  const [resendTimer, setResendTimer] = useState(0);
  const [googleWidth, setGoogleWidth] = useState(320);

  const otpRef = useRef(null);
  const googleRef = useRef(null);

  const showError = (text) => setFeedback({ type: 'error', text });
  const showSuccess = (text) => setFeedback({ type: 'success', text });

  // Resend countdown
  useEffect(() => {
    if (resendTimer <= 0) return undefined;

    const id = setTimeout(() => setResendTimer((t) => t - 1), 1000);
    return () => clearTimeout(id);
  }, [resendTimer]);

  // OTP bhejne ke baad OTP field par focus
  useEffect(() => {
    if (otpSent) otpRef.current?.focus();
  }, [otpSent]);

  // Google button container ki width ke hisaab se
  useEffect(() => {
    const node = googleRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return undefined;

    const observer = new ResizeObserver(([entry]) => {
      const width = Math.floor(entry.contentRect.width);
      if (width > 0) setGoogleWidth(Math.min(width, GOOGLE_MAX_WIDTH));
    });

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const finishLogin = (result, text) => {
    saveAuthSession(result);
    showSuccess(text);
    navigate('/account', { replace: true });
  };

  const sendOtp = async () => {
    if (!PHONE_PATTERN.test(phone)) {
      showError('Enter a valid 10-digit mobile number.');
      return;
    }

    setLoading(true);
    setFeedback(null);

    try {
      const result = await api('/auth/send-otp', {
        method: 'POST',
        body: { phone, purpose: 'customer_login' },
      });

      setOtpSent(true);
      setResendTimer(RESEND_SECONDS);
      showSuccess(result.message || 'OTP sent to your mobile number.');
    } catch (err) {
      showError(err.message || 'Could not send the OTP. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async () => {
    if (otp.length !== OTP_LENGTH) {
      showError(`Enter the ${OTP_LENGTH}-digit OTP.`);
      return;
    }

    setLoading(true);
    setFeedback(null);

    try {
      const result = await api('/auth/verify-otp', {
        method: 'POST',
        body: { phone, otp, purpose: 'customer_login' },
      });

      finishLogin(result, 'Logged in. Taking you to your account.');
    } catch (err) {
      showError(err.message || 'The OTP did not match. Try again.');
      setLoading(false);
    }
  };

  // Enter dabane par bhi sahi step chalega
  const handleSubmit = (event) => {
    event.preventDefault();
    if (loading) return;

    if (otpSent) verifyOtp();
    else sendOtp();
  };

  const handleGoogleLogin = async (credentialResponse) => {
    const credential = credentialResponse?.credential;

    if (!credential) {
      showError('Google did not return a sign-in token. Try again.');
      return;
    }

    setLoading(true);
    setFeedback(null);

    try {
      const result = await api('/auth/google', {
        method: 'POST',
        body: { credential },
      });

      finishLogin(result, 'Logged in with Google. Taking you to your account.');
    } catch (err) {
      showError(err.message || 'Google login failed. Try again.');
      setLoading(false);
    }
  };

  const changePhoneNumber = () => {
    setOtpSent(false);
    setOtp('');
    setResendTimer(0);
    setFeedback(null);
  };

  const hasError = feedback?.type === 'error';
  const submitLabel = otpSent
    ? loading ? 'Verifying…' : 'Verify and login'
    : loading ? 'Sending OTP…' : 'Send OTP';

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

          {/* Live region hamesha DOM mein rehta hai taaki screen readers announce karein */}
          <div aria-live="polite">
            {feedback && (
              <div
                className={styles.alert}
                data-type={feedback.type}
                role={hasError ? 'alert' : 'status'}
              >
                {hasError ? (
                  <CircleAlert size={18} aria-hidden="true" />
                ) : (
                  <CircleCheck size={18} aria-hidden="true" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className={styles.labelRow}>
              <label className={styles.label} htmlFor="phone">
                Mobile number
              </label>

              {otpSent && (
                <button
                  type="button"
                  className={styles.textButton}
                  onClick={changePhoneNumber}
                  disabled={loading}
                >
                  Change
                </button>
              )}
            </div>

            <div className={styles.phoneInput}>
              <span className={styles.countryCode}>+91</span>

              <input
                id="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                value={phone}
                onChange={(event) => {
                  setPhone(digitsOnly(event.target.value, 10));
                  if (feedback) setFeedback(null);
                }}
                placeholder="10-digit mobile number"
                aria-invalid={hasError && !otpSent}
                disabled={otpSent || loading}
                autoFocus
              />
            </div>

            {otpSent && (
              <div className={styles.otpSection}>
                <label className={styles.label} htmlFor="otp">
                  {OTP_LENGTH}-digit OTP
                </label>

                <input
                  ref={otpRef}
                  id="otp"
                  className={styles.otpInput}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={OTP_LENGTH}
                  value={otp}
                  onChange={(event) => {
                    setOtp(digitsOnly(event.target.value, OTP_LENGTH));
                    if (feedback) setFeedback(null);
                  }}
                  placeholder="000000"
                  aria-invalid={hasError}
                  disabled={loading}
                />

                <div className={styles.resendRow}>
                  <span>Didn&rsquo;t get the code?</span>

                  {resendTimer > 0 ? (
                    <span className={styles.timer}>
                      Resend in {resendTimer}s
                    </span>
                  ) : (
                    <button
                      type="button"
                      className={styles.textButton}
                      onClick={sendOtp}
                      disabled={loading}
                    >
                      Resend OTP
                    </button>
                  )}
                </div>
              </div>
            )}

            <button
              type="submit"
              className={styles.primaryButton}
              disabled={loading}
            >
              {loading && (
                <LoaderCircle
                  size={18}
                  className={styles.spinner}
                  aria-hidden="true"
                />
              )}
              {submitLabel}
            </button>
          </form>

          <div className={styles.divider}>
            <span />
            <p>or</p>
            <span />
          </div>

          <div
            ref={googleRef}
            className={styles.googleButton}
            data-busy={loading}
          >
            <GoogleLogin
              onSuccess={handleGoogleLogin}
              onError={() => showError('Google login failed. Try again.')}
              useOneTap={false}
              auto_select={false}
              text="continue_with"
              shape="rectangular"
              theme="outline"
              size="large"
              width={googleWidth}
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