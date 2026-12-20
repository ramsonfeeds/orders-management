// frontend/src/App.js
import React from 'react';
import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { Box, CircularProgress } from '@mui/material';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Orders from './pages/Orders';
import Parties from './pages/Parties';
import Products from './pages/Products';
import FactoryStock from './pages/FactoryStock';
import BagStock from './pages/BagStock';
import Production from './pages/Production';
import Rate from './pages/Rate';
import Wage from './pages/Wage';
import Auth from './pages/Auth';
import Users from './pages/Users';
import api from './services/api';

const theme = createTheme({
  palette: {
    primary: {
      main: '#1976d2',
    },
    secondary: {
      main: '#dc004e',
    },
  },
  typography: {
    h4: {
      fontSize: '1.75rem',
      '@media (max-width:600px)': {
        fontSize: '1.35rem',
      },
      '@media (min-width:1920px)': {
        fontSize: '2rem',
      },
    },
    h6: {
      '@media (max-width:600px)': {
        fontSize: '1rem',
      },
    },
  },
  components: {
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 8,
        },
      },
    },
    MuiTextField: {
      defaultProps: {
        variant: 'outlined',
      },
    },
  },
});

function App() {
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const token = sessionStorage.getItem('auth_token') || localStorage.getItem('auth_token');
    if (!token) {
      setAuthChecked(true);
      return;
    }

    api.me()
      .then((response) => setUser(response.data.user))
      .catch(() => {
        localStorage.removeItem('auth_token');
        sessionStorage.removeItem('auth_token');
        setUser(null);
      })
      .finally(() => setAuthChecked(true));
  }, []);

  if (!authChecked) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!user) {
    return (
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Auth onAuthenticated={(authenticatedUser) => {
          window.history.replaceState(null, '', '/');
          setUser(authenticatedUser);
        }} />
      </ThemeProvider>
    );
  }

  const handleLogout = () => {
    localStorage.removeItem('auth_token');
    sessionStorage.removeItem('auth_token');
    setUser(null);
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Layout user={user} onLogout={handleLogout}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/orders" element={<Orders readOnly={user.role === 'user'} />} />
            {user.role === 'superadmin' && <Route path="/parties" element={<Parties />} />}
            {user.role === 'superadmin' && <Route path="/products" element={<Products />} />}
            <Route path="/factory-stock" element={<FactoryStock />} />
            <Route path="/bag-stock" element={<BagStock />} />
            {user.role !== 'user' && <Route path="/production" element={<Production />} />}
            {user.role !== 'user' && <Route path="/rate" element={<Rate />} />}
            {user.role !== 'user' && <Route path="/wage" element={<Wage />} />}
            {user?.role === 'superadmin' && <Route path="/users" element={<Users />} />}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </Router>
    </ThemeProvider>
  );
}

export default App;
