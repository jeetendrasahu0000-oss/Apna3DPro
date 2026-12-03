import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { api, saveAuthSession } from '../../api/client';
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
      setError('Please enter your full name.');
      return;
    }

    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }

    if (resendTimer > 0 && otpSent) return;

    setLoading(true);

    try {
      const result = await api('/auth/send-otp', {
        method: 'POST',
        body: {
          name: name.trim(),
          phone,
          purpose: 'signup',
        },
      });

      setOtpSent(true);
      setOtp('');
      setResendTimer(result.resendAfter || 60);

      setMessage(
        result.message || 'OTP sent successfully to your mobile number.'
      );
    } catch (err) {
      setError(err.message || 'Unable to send OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const verifyOTP = async (event) => {
    event.preventDefault();

    setError('');
    setMessage('');

    if (!name.trim()) {
      setError('Please enter your full name.');
      return;
    }

    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError('Please enter a valid mobile number.');
      return;
    }

    if (!/^\d{6}$/.test(otp)) {
      setError('Please enter a valid 6-digit OTP.');
      return;
    }

    setLoading(true);

    try {
      const result = await api('/auth/verify-otp', {
        method: 'POST',
        body: {
          name: name.trim(),
          phone,
          otp,
          purpose: 'signup',
        },
      });

      if (!result?.token) {
        throw new Error(
          result?.message ||
          'Signup response mein login token nahi mila. Backend OTP verification check karein.'
        );
      }

      saveAuthSession(result);

      navigate('/account', { replace: true });
    } catch (err) {
      setError(err.message || 'OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignup = async (credentialResponse) => {
    setError('');
    setMessage('');

    if (!credentialResponse?.credential) {
      setError('Google authentication credential nahi mila.');
      return;
    }

    setLoading(true);

    try {
      const result = await api('/auth/google', {
        method: 'POST',
        body: {
          credential: credentialResponse.credential,
        },
      });

      if (!result?.token) {
        throw new Error(
          result?.message ||
          'Google signup response mein login token nahi mila.'
        );
      }

      saveAuthSession(result);

      navigate('/account', { replace: true });
    } catch (err) {
      setError(err.message || 'Google signup failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleError = () => {
    setError('Google signup failed. Please try again.');
  };

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <Link to="/" className={styles.brand}>
          APNA <span>MENS WEAR</span>
        </Link>

        <h1>Create Account</h1>

        <p className={styles.subtitle}>
          Join us and discover your style.
        </p>

        {error && (
          <div className={styles.error} role="alert">
            {error}
          </div>
        )}

        {message && (
          <div className={styles.success} role="status">
            {message}
          </div>
        )}

        <form onSubmit={verifyOTP}>
          <label htmlFor="signup-name">Full Name</label>

          <input
            id="signup-name"
            className={styles.input}
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Enter your full name"
            maxLength={80}
            autoComplete="name"
            required
            disabled={otpSent || loading}
          />

          <label htmlFor="signup-phone">Mobile Number</label>

          <div className={styles.phoneInput}>
            <span>+91</span>

            <input
              id="signup-phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              value={phone}
              onChange={(event) => {
                const value = event.target.value
                  .replace(/\D/g, '')
                  .slice(0, 10);

                setPhone(value);
                setOtpSent(false);
                setOtp('');
                setResendTimer(0);
                setError('');
                setMessage('');
              }}
              placeholder="Enter 10-digit mobile number"
              required
              disabled={otpSent || loading}
            />
          </div>

          {otpSent && (
            <>
              <label htmlFor="signup-otp">Enter OTP</label>

              <input
                id="signup-otp"
                className={styles.input}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otp}
                onChange={(event) =>
                  setOtp(
                    event.target.value
                      .replace(/\D/g, '')
                      .slice(0, 6)
                  )
                }
                placeholder="Enter 6-digit OTP"
                required
                disabled={loading}
              />
            </>
          )}

          {!otpSent ? (
            <button
              type="button"
              className={styles.primary}
              onClick={sendOTP}
              disabled={loading}
            >
              {loading ? 'Sending OTP...' : 'Send Signup OTP'}
            </button>
          ) : (
            <>
              <button
                type="submit"
                className={styles.primary}
                disabled={loading || otp.length !== 6}
              >
                {loading ? 'Creating Account...' : 'Verify OTP & Signup'}
              </button>

              <div className={styles.resend}>
                {resendTimer > 0 ? (
                  <span>Resend OTP in {resendTimer}s</span>
                ) : (
                  <button
                    type="button"
                    onClick={sendOTP}
                    disabled={loading}
                  >
                    Resend OTP
                  </button>
                )}

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setOtpSent(false);
                    setOtp('');
                    setResendTimer(0);
                    setMessage('');
                    setError('');
                  }}
                >
                  Change number
                </button>
              </div>
            </>
          )}
        </form>

        <div className={styles.separator}>
          <span>OR SIGN UP WITH</span>
        </div>

        <div className={styles.google}>
          <GoogleLogin
            onSuccess={handleGoogleSignup}
            onError={handleGoogleError}
            useOneTap={false}
            text="signup_with"
            theme="outline"
            size="large"
          />
        </div>

        <p className={styles.login}>
          Already have an account? <Link to="/login">Login</Link>
        </p>

        <Link to="/" className={styles.backHome}>
          Back to Home
        </Link>
      </section>
    </main>
  );
}