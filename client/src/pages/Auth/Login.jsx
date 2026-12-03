import { useEffect, useRef, useState } from 'react';

import { Link, useNavigate } from 'react-router-dom';

import { GoogleLogin } from '@react-oauth/google';

import {
  api,
  saveAuthSession,
} from '../../api/client.js';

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

  // Cleanup resend timer
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  // Start resend countdown
  const startResendTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }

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

  // =====================================
  // SEND PHONE OTP
  // =====================================

  const sendPhoneOTP = async () => {
    setError('');
    setMessage('');

    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }

    setLoading(true);

    try {
      const result = await api('/auth/send-otp', {
        method: 'POST',

        body: {
          phone,
          purpose: 'customer_login',
        },
      });

      setOtpSent(true);

      setMessage(
        result.message || 'OTP sent successfully.'
      );

      startResendTimer();

    } catch (err) {
      setError(err.message || 'Unable to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  // =====================================
  // VERIFY PHONE OTP
  // =====================================

  const verifyPhoneOTP = async (event) => {
    event.preventDefault();

    setError('');
    setMessage('');

    if (!/^\d{6}$/.test(otp)) {
      setError('Enter a valid 6-digit OTP.');
      return;
    }

    setLoading(true);

    try {
      const result = await api('/auth/verify-otp', {
        method: 'POST',

        body: {
          phone,
          otp,
          purpose: 'customer_login',
        },
      });

      // Save JWT and user details
      saveAuthSession(result);

      setMessage('Login successful.');

      navigate('/account', {
        replace: true,
      });

    } catch (err) {
      setError(err.message || 'OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  // =====================================
  // GOOGLE LOGIN
  // =====================================

  const handleGoogleLogin = async (credentialResponse) => {
    setError('');
    setMessage('');

    const credential = credentialResponse?.credential;

    if (!credential) {
      setError('Google credential nahi mila. Please try again.');
      return;
    }

    setLoading(true);

    try {
      const result = await api('/auth/google', {
        method: 'POST',

        body: {
          credential,
        },
      });

      // IMPORTANT: Save JWT before opening account page
      saveAuthSession(result);

      setMessage('Google login successful.');

      navigate('/account', {
        replace: true,
      });

    } catch (err) {
      setError(
        err.message || 'Google login failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  // =====================================
  // CHANGE PHONE NUMBER
  // =====================================

  const changePhoneNumber = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    setOtpSent(false);
    setOtp('');
    setMessage('');
    setError('');
    setResendTimer(0);
  };

  return (
    <main className={styles.page}>

      <section className={styles.card}>

        <Link to="/" className={styles.brand}>
          APNA <span>MENS WEAR</span>
        </Link>

        <h1>Welcome Back</h1>

        <p className={styles.subtitle}>
          Login to continue shopping with us.
        </p>

        {error && (
          <div className={styles.error}>
            {error}
          </div>
        )}

        {message && (
          <div className={styles.success}>
            {message}
          </div>
        )}

        {/* PHONE OTP LOGIN */}

        <form onSubmit={verifyPhoneOTP}>

          <label>
            Mobile Number
          </label>

          <div className={styles.phoneInput}>

            <span>+91</span>

            <input
              type="tel"
              inputMode="numeric"
              value={phone}
              onChange={(event) => {
                setPhone(
                  event.target.value
                    .replace(/\D/g, '')
                    .slice(0, 10)
                );

                setOtpSent(false);
                setOtp('');
                setError('');
                setMessage('');
              }}
              placeholder="Enter mobile number"
              required
              disabled={otpSent || loading}
            />

          </div>

          {otpSent && (
            <>
              <label>
                Enter OTP
              </label>

              <input
                className={styles.input}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otp}
                onChange={(event) => {
                  setOtp(
                    event.target.value
                      .replace(/\D/g, '')
                      .slice(0, 6)
                  );
                }}
                placeholder="6-digit OTP"
                required
              />
            </>
          )}

          {!otpSent ? (

            <button
              type="button"
              className={styles.primary}
              onClick={sendPhoneOTP}
              disabled={loading}
            >
              {loading ? 'Sending...' : 'Send OTP'}
            </button>

          ) : (

            <>
              <button
                type="submit"
                className={styles.primary}
                disabled={loading}
              >
                {loading ? 'Verifying...' : 'Verify & Login'}
              </button>

              <div className={styles.resend}>

                {resendTimer > 0 ? (

                  <span>
                    Resend OTP in {resendTimer}s
                  </span>

                ) : (

                  <button
                    type="button"
                    onClick={sendPhoneOTP}
                    disabled={loading}
                  >
                    Resend OTP
                  </button>

                )}

                <button
                  type="button"
                  onClick={changePhoneNumber}
                  disabled={loading}
                >
                  Change number
                </button>

              </div>
            </>
          )}

        </form>

        {/* SEPARATOR */}

        <div className={styles.separator}>
          <span>OR CONTINUE WITH</span>
        </div>

        {/* GOOGLE LOGIN */}

        <div className={styles.google}>

          <GoogleLogin
            onSuccess={handleGoogleLogin}

            onError={() => {
              setError(
                'Google login failed. Please try again.'
              );
            }}

            useOneTap={false}

            auto_select={false}

            text="continue_with"

            shape="rectangular"

            theme="outline"

            size="large"

          />

        </div>

        <p className={styles.signup}>
          Don't have an account?{' '}
          <Link to="/signup">
            Create Account
          </Link>
        </p>

      </section>

    </main>
  );
}