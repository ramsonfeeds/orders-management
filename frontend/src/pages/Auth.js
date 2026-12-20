import React, { useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  TextField,
  Typography,
  Tabs,
  Tab,
  Alert,
  Checkbox,
  FormControlLabel,
} from '@mui/material';
import api from '../services/api';

function Auth({ onAuthenticated }) {
  const [tab, setTab] = useState(0);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [remember, setRemember] = useState(true);
  const [resetMessage, setResetMessage] = useState('');

  const isSignup = tab === 1;

  const submit = async () => {
    setError('');
    if (!form.email || !form.password || (isSignup && !form.name)) {
      setError('Please fill all required fields');
      return;
    }

    setLoading(true);
    try {
      const response = isSignup
        ? await api.signup({ name: form.name, email: form.email, password: form.password })
        : await api.login({ email: form.email, password: form.password, remember });

      if (response.data.pending) {
        setResetMessage(response.data.message || 'Signup request submitted for approval.');
        setTab(0);
        setForm({ name: '', email: form.email, password: '' });
        return;
      }

      localStorage.removeItem('auth_token');
      sessionStorage.removeItem('auth_token');
      (remember ? localStorage : sessionStorage).setItem('auth_token', response.data.token);
      onAuthenticated(response.data.user);
    } catch (err) {
      setError(err.response?.data?.error || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(120deg, #f3f6fb 0%, #e8f5e9 100%)',
        p: 2,
      }}
    >
      <Card sx={{ width: '100%', maxWidth: 420 }}>
        <CardContent>
          <Typography variant="h5" gutterBottom>
            Orders Management
          </Typography>
          <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
            <Tab label="Login" />
            <Tab label="Signup" />
          </Tabs>

          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          {resetMessage && <Alert severity="success" sx={{ mb: 2 }}>{resetMessage}</Alert>}

          {isSignup && (
            <TextField
              label="Name"
              fullWidth
              sx={{ mb: 2 }}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          )}

          <TextField
            label="Email"
            type="email"
            fullWidth
            sx={{ mb: 2 }}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />

          <TextField
            label="Password"
            type="password"
            fullWidth
            sx={{ mb: 2 }}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />

          {!isSignup && <FormControlLabel control={<Checkbox checked={remember} onChange={(event) => setRemember(event.target.checked)} />} label="Keep me signed in for 30 days" sx={{ mb: 1 }} />}
          <Button fullWidth variant="contained" onClick={submit} disabled={loading}>
            {isSignup ? 'Create Account' : 'Login'}
          </Button>
          {!isSignup && <Typography variant="body2" color="text.secondary" sx={{ mt: 2, textAlign: 'center' }}>For password help, contact the administrator.</Typography>}
        </CardContent>
      </Card>

    </Box>
  );
}

export default Auth;
