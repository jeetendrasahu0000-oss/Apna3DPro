import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import styles from './AdminLogin.module.css';

export default function AdminLogin() {
  const navigate = useNavigate();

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

  // SEND ADMIN OTP
  const sendOTP = async () => {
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
          purpose: 'admin_login',
        },
      });

      if (!result.success) {
        throw new Error(result.message || 'Unable to send OTP.');
      }

      setOtpSent(true);
      setOtp('');
      setResendTimer(30);

      setMessage(
        result.message || 'Admin login OTP sent successfully.'
      );
    } catch (err) {
      setError(err.message || 'OTP send nahi ho saka.');
    } finally {
      setLoading(false);
    }
  };

  // VERIFY ADMIN OTP
  const verifyOTP = async (event) => {
    event.preventDefault();

    setError('');
    setMessage('');

    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError('Valid mobile number enter karein.');
      return;
    }

    if (!/^\d{6}$/.test(otp)) {
      setError('Please enter a valid 6-digit OTP.');
      return;
    }

    setLoading(true);

    try {
      const result = await api('/auth/admin/login', {
        method: 'POST',
        body: {
          phone,
          otp,
        },
      });

      if (!result.success || !result.token) {
        throw new Error(
          result.message || 'Admin authentication failed.'
        );
      }

      if (result.user?.role !== 'admin') {
        throw new Error('Admin account authorization failed.');
      }

      // SAVE JWT TOKEN
      localStorage.setItem('token', result.token);

      // SAVE ADMIN DETAILS
      localStorage.setItem(
        'user',
        JSON.stringify(result.user)
      );

      setMessage('Admin login successful!');

      navigate('/admin', {
        replace: true,
      });

    } catch (err) {
      setError(err.message || 'Admin login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className={styles.page}>
      <section className={styles.card}>

        <Link to="/" className={styles.brand}>
          APNA
          <span>MENS WEAR</span>
        </Link>

        <div className={styles.adminIcon}>
          A
        </div>

        <span className={styles.badge}>
          ADMIN CONTROL PANEL
        </span>

        <h1>Admin Login</h1>

        <p className={styles.subtitle}>
          Secure administrator access with mobile OTP.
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

          <label htmlFor="adminPhone">
            Admin Mobile Number
          </label>

          <div className={styles.phoneInput}>
            <span>+91</span>

            <input
              id="adminPhone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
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
              placeholder="Enter authorized mobile number"
              required
              disabled={otpSent || loading}
            />
          </div>

          {otpSent && (
            <>
              <label htmlFor="adminOtp">
                Enter 6-Digit OTP
              </label>

              <input
                id="adminOtp"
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
                placeholder="Enter OTP"
                required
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
              {loading ? 'Sending OTP...' : 'Send Admin OTP'}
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
                    onClick={sendOTP}
                    disabled={loading}
                  >
                    Resend OTP
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setOtpSent(false);
                    setOtp('');
                    setMessage('');
                    setError('');
                    setResendTimer(0);
                  }}
                  disabled={loading}
                >
                  Change Number
                </button>

              </div>
            </>
          )}

        </form>

        <div className={styles.security}>
          <span>🔒</span>

          <p>
            Only authorized administrator numbers can
            access this dashboard.
          </p>
        </div>

        <Link to="/login" className={styles.backLink}>
          Customer Login
        </Link>

      </section>
    </main>
  );
}