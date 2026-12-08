import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  CircularProgress,
  Button,
  Grid,
  InputAdornment,
  Paper,
  Snackbar,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import {
  ContentCopy as CopyIcon,
  Image as ImageIcon,
  Refresh as RefreshIcon,
  Search as SearchIcon,
} from '@mui/icons-material';
import api from '../services/api';
import engLogo from '../assets/englogo.png';
import { exportElementAsImage } from '../utils/exportImage';

const formatNumber = (value) => new Intl.NumberFormat('en-IN').format(Number(value) || 0);

const exportCardSx = {
  backgroundColor: '#ffffff',
  borderRadius: '12px',
  overflow: 'hidden',
  border: '2px solid #111111',
  width: '100%',
  maxWidth: 680,
  mx: 'auto',
  boxShadow: '0 24px 50px rgba(0,0,0,0.12)',
};

function Rate() {
  const [baseRows, setBaseRows] = useState([]);
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  useEffect(() => {
    fetchDefaults();
  }, []);

  const fetchDefaults = async () => {
    setLoading(true);
    try {
      const response = await api.getRateDefaults();
      setBaseRows(response.data || []);
      setRows(response.data || []);
    } catch (err) {
      setSnackbar({ open: true, message: 'Failed to load rates', severity: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const filteredRows = useMemo(() => {
    if (!search.trim()) return rows;
    const term = search.trim().toLowerCase();
    return rows.filter((row) =>
      [row.product_name, row.name_tamil, row.name_english]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(term))
    );
  }, [rows, search]);
  const rowIndexById = useMemo(() => new Map(rows.map((row, index) => [row.product_id, index])), [rows]);

  const outputRows = useMemo(
    () =>
      rows
        .filter((row) => Number(row.quantity) > 0)
        .map((row) => ({
          ...row,
          amount: Number(row.quantity || 0) * Number(row.rate || 0),
        })),
    [rows]
  );

  const totalBags = outputRows.reduce((sum, row) => sum + Number(row.quantity || 0), 0);
  const grandTotal = outputRows.reduce((sum, row) => sum + Number(row.amount || 0), 0);

  const updateRow = (index, field, value) => {
    setRows((prev) =>
      prev.map((row, rowIndex) => {
        if (rowIndex !== index) return row;
        if (field === 'quantity' || field === 'rate') {
          return { ...row, [field]: Number(value) || 0 };
        }
        return { ...row, [field]: value };
      })
    );
  };

  const resetToDefault = () => {
    setRows(baseRows);
    setSearch('');
  };

  const copyOutput = async () => {
    const lines = outputRows.map(
      (row) => `${row.product_name} | ${row.quantity} bags | ${formatNumber(row.rate)} | ${formatNumber(row.amount)}`
    );
    lines.push(`Total | ${totalBags} bags | | ${formatNumber(grandTotal)}`);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setSnackbar({ open: true, message: 'Rate summary copied', severity: 'success' });
    } catch (err) {
      setSnackbar({ open: true, message: 'Copy failed', severity: 'error' });
    }
  };

  const exportAsImage = async () => {
    const element = document.getElementById('rate-export-sheet');
    if (!element) return;

    try {
      await exportElementAsImage(
        'rate-export-sheet',
        `rate-sheet-${new Date().toISOString().slice(0, 10)}.png`
      );
      setSnackbar({ open: true, message: 'Rate sheet exported', severity: 'success' });
    } catch (err) {
      setSnackbar({ open: true, message: 'Image export failed', severity: 'error' });
    }
  };

  const asOnText = new Date().toLocaleString('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} gap={1} flexWrap="wrap">
        <Typography variant="h4">Rate</Typography>
        <Box display="flex" gap={1} flexWrap="wrap">
          <Button variant="outlined" startIcon={<RefreshIcon />} onClick={resetToDefault}>
            Reset
          </Button>
          <Button variant="outlined" startIcon={<CopyIcon />} onClick={copyOutput}>
            Copy Output
          </Button>
          <Button variant="contained" startIcon={<ImageIcon />} onClick={exportAsImage}>
            Export Image
          </Button>
        </Box>
      </Box>

      <Paper sx={{ p: { xs: 1.5, sm: 2 }, mb: 2, borderRadius: 2 }}>
        <TextField
          fullWidth
          size="small"
          placeholder="Search product"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon />
              </InputAdornment>
            ),
          }}
        />
      </Paper>

      <Grid container spacing={{ xs: 2, lg: 3 }} alignItems="flex-start">
        <Grid item xs={12} lg={6}>
          <Typography variant="h6" gutterBottom>Main Table</Typography>
          <TableContainer component={Paper} sx={{ maxHeight: { xs: '52vh', lg: '72vh' }, borderRadius: 2, overflowX: 'auto' }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell>Product</TableCell>
                  <TableCell align="right">Qty</TableCell>
                  <TableCell align="right">Rate</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {loading && (
                  <TableRow>
                    <TableCell colSpan={3} align="center">
                      <Box sx={{ py: 4 }}>
                        <CircularProgress size={28} />
                      </Box>
                    </TableCell>
                  </TableRow>
                )}
                {!loading && filteredRows.map((row) => {
                  const actualIndex = rowIndexById.get(row.product_id);
                  return (
                    <TableRow key={row.product_id}>
                      <TableCell>
                        <TextField
                          variant="standard"
                          value={row.product_name}
                          onChange={(e) => updateRow(actualIndex, 'product_name', e.target.value)}
                          fullWidth
                        />
                      </TableCell>
                      <TableCell align="right">
                        <TextField
                          variant="standard"
                          type="number"
                          value={row.quantity}
                          onChange={(e) => updateRow(actualIndex, 'quantity', e.target.value)}
                          inputProps={{ min: 0 }}
                          sx={{ width: { xs: 64, sm: 80 } }}
                        />
                      </TableCell>
                      <TableCell align="right">
                        <TextField
                          variant="standard"
                          type="number"
                          value={row.rate}
                          onChange={(e) => updateRow(actualIndex, 'rate', e.target.value)}
                          inputProps={{ min: 0, step: '0.01' }}
                          sx={{ width: { xs: 74, sm: 90 } }}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Grid>

        <Grid item xs={12} lg={6}>
          <Typography variant="h6" gutterBottom>Export Preview</Typography>
          <Box sx={{ pb: 2, width: '100%' }}>
          <Box id="rate-export-sheet" sx={exportCardSx}>
            <Box sx={{ px: 3, pb: 1, textAlign: 'center' }}>
              <Box
                component="img"
                src={engLogo}
                alt="Ramson Feeds"
                sx={{ width: 80, height: 100}}
              />
            </Box>

            <TableContainer sx={{ px: 1, overflow: 'visible' }}>
              <Table
                sx={{
                  '& th, & td': {
                    border: '2px solid #111111',
                    fontSize: 16,
                    padding: '10px'
                  },
                  '& th': {
                    backgroundColor: '#2c8fe3',
                    color: '#111111',
                    fontWeight: 700,
                    whiteSpace: 'normal',
                  },
                  width: '99%',
                  tableLayout: 'fixed',
                  overflowWrap: 'anywhere',
                }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell>Product</TableCell>
                    <TableCell>Bags</TableCell>
                    <TableCell>Rate (₹)</TableCell>
                    <TableCell>Amount (₹)</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {outputRows.map((row, index) => (
                    <TableRow key={`${row.product_id}-${index}`}>
                      <TableCell>{row.product_name}</TableCell>
                      <TableCell>{row.quantity}</TableCell>
                      <TableCell>{formatNumber(row.rate)}</TableCell>
                      <TableCell>{formatNumber(row.amount)}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>Total</TableCell>
                    <TableCell sx={{ fontWeight: 700, backgroundColor: '#fff200' }}>{formatNumber(totalBags)} bags</TableCell>
                    <TableCell />
                    <TableCell sx={{ fontWeight: 700, backgroundColor: '#fff200' }}>{formatNumber(grandTotal)}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </TableContainer>

            <Box
              sx={{
                mt: 2,
                mx: 0.4,
                mb: 1.5,
                backgroundColor: '#67e0a4',
                color: '#102027',
                textAlign: 'center',
                py: 1,
                fontWeight: 500,
                fontSize: 14,
              }}
            >
              As on {asOnText}
            </Box>
          </Box>
          </Box>
        </Grid>
      </Grid>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={2500}
        onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
      >
        <Alert severity={snackbar.severity}>{snackbar.message}</Alert>
      </Snackbar>
    </Box>
  );
}

export default Rate;
